import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CommissionsService } from '../commissions.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    crmTeamMember: {
      // When called by agentTeamIds: where.userId is set → return teamId rows
      // When called by managerScopedUserIds: where.teamId is set → return userId rows
      findMany: jest.fn().mockImplementation(({ where }: any) =>
        where?.userId !== undefined
          ? Promise.resolve([{ teamId: 5 }])
          : Promise.resolve([{ userId: 7 }]),
      ),
    },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmTeam: { findMany: jest.fn().mockResolvedValue([{ id: 5 }]) },
    crmPayment: {
      findUnique: jest.fn().mockResolvedValue({ id: 20, amount: 1000, currency: 'USD' }),
    },
    crmCommission: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 30, rate: 10, amount: 100, currency: 'USD' }),
      delete: jest.fn().mockResolvedValue({ id: 30 }),
    },
  };
}

const mockAudit = { log: jest.fn().mockReturnValue(Promise.resolve()) };

describe('CommissionsService', () => {
  let service: CommissionsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommissionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get(CommissionsService);
  });

  // ── Requirement 3: Agent blocked from creating/deleting commissions ──────────

  describe('findAll — role scoping', () => {
    it('Agent sees only their own commissions', async () => {
      await service.findAll(AGT, {});
      const call = (prisma.crmCommission.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBe(AGT.sub);
    });

    it('Agent findAll does NOT throw — read access is allowed', async () => {
      await expect(service.findAll(AGT, {})).resolves.toBeDefined();
    });

    it('Manager sees only commissions for users in their departments', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmCommission.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toEqual({ in: [7] });
    });

    it('Manager findAll queries their department hierarchy', async () => {
      await service.findAll(MGR, {});
      expect(prisma.crmManagerDepartment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: MGR.sub }) }),
      );
    });

    it('Manager with matching userId query filters to that user', async () => {
      await service.findAll(MGR, { userId: 7 });
      const call = (prisma.crmCommission.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBe(7);
    });

    it('Manager with out-of-scope userId query falls back to in-clause', async () => {
      await service.findAll(MGR, { userId: 99 });
      const call = (prisma.crmCommission.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toEqual({ in: [7] });
    });

    it('SuperAdmin sees all commissions without user scoping', async () => {
      await service.findAll(SA, {});
      const call = (prisma.crmCommission.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBeUndefined();
    });

    it('SuperAdmin can filter by specific userId', async () => {
      await service.findAll(SA, { userId: 5 });
      const call = (prisma.crmCommission.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBe(5);
    });
  });

  describe('create — Agent blocked (req 3)', () => {
    const dto = { userId: 7, paymentId: 20, rate: 10 } as any;

    it('Agent cannot create a commission', async () => {
      await expect(service.create(dto, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can create a commission', async () => {
      await expect(service.create(dto, SA)).resolves.toMatchObject({ id: 30 });
      expect(prisma.crmCommission.create).toHaveBeenCalled();
    });

    it('commission amount is calculated as rate% of payment amount', async () => {
      await service.create({ userId: 7, paymentId: 20, rate: 10 } as any, SA);
      const createCall = (prisma.crmCommission.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.amount).toBe(100); // 1000 * 10/100
    });

    it('commission inherits currency from the payment', async () => {
      await service.create(dto, SA);
      const createCall = (prisma.crmCommission.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.currency).toBe('USD');
    });

    it('throws NotFoundException when payment does not exist', async () => {
      prisma.crmPayment.findUnique = jest.fn().mockResolvedValue(null);
      await expect(service.create(dto, SA)).rejects.toThrow(NotFoundException);
    });

    it('Manager can create commission for a user in their dept', async () => {
      await expect(service.create({ userId: 7, paymentId: 20, rate: 15 } as any, MGR)).resolves.toBeDefined();
    });

    it('Manager cannot create commission for a user outside their dept', async () => {
      await expect(
        service.create({ userId: 99, paymentId: 20, rate: 15 } as any, MGR),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove — Agent blocked (req 3)', () => {
    it('Agent cannot delete a commission', async () => {
      prisma.crmCommission.findUnique = jest.fn().mockResolvedValue({ id: 1, userId: 7 });
      await expect(service.remove(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when commission does not exist', async () => {
      prisma.crmCommission.findUnique = jest.fn().mockResolvedValue(null);
      await expect(service.remove(99, SA)).rejects.toThrow(NotFoundException);
    });

    it('SuperAdmin can delete any commission', async () => {
      prisma.crmCommission.findUnique = jest.fn().mockResolvedValue({ id: 1, userId: 7 });
      await expect(service.remove(1, SA)).resolves.toBeDefined();
      expect(prisma.crmCommission.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('Manager can delete a commission for a user in their dept', async () => {
      prisma.crmCommission.findUnique = jest.fn().mockResolvedValue({ id: 1, userId: 7 });
      await expect(service.remove(1, MGR)).resolves.toBeDefined();
    });

    it('Manager cannot delete a commission for a user outside their dept', async () => {
      prisma.crmCommission.findUnique = jest.fn().mockResolvedValue({ id: 1, userId: 99 });
      await expect(service.remove(1, MGR)).rejects.toThrow(ForbiddenException);
    });
  });
});
