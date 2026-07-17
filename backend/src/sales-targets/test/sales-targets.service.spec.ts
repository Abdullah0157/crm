import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SalesTargetsService } from '../sales-targets.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    // agentTeamIds calls with { userId } in where → return teamId rows
    // managerScopedUserIds calls with { teamId } in where → return userId rows
    crmTeamMember: {
      findMany: jest.fn().mockImplementation(({ where }: any) =>
        where?.userId !== undefined
          ? Promise.resolve([{ teamId: 5 }])
          : Promise.resolve([{ userId: 7 }]),
      ),
    },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmTeam: { findMany: jest.fn().mockResolvedValue([{ id: 5 }]) },
    crmSalesTarget: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 10, targetAmount: 5000, currency: 'USD' }),
      delete: jest.fn().mockResolvedValue({ id: 10 }),
    },
    crmPayment: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
    },
  };
}

const mockAudit = { log: jest.fn().mockReturnValue(Promise.resolve()) };

describe('SalesTargetsService', () => {
  let service: SalesTargetsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SalesTargetsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get(SalesTargetsService);
  });

  // ── Requirement 22: Agent can only read their own targets ───────────────────

  describe('findAll — role scoping', () => {
    it('Agent findAll uses OR clause scoped to their userId and team (req 22)', async () => {
      await service.findAll(AGT, {});
      const call = (prisma.crmSalesTarget.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.OR).toEqual(
        expect.arrayContaining([
          { userId: AGT.sub },
          expect.objectContaining({ teamId: expect.anything() }),
        ]),
      );
    });

    it('Agent findAll queries their team memberships', async () => {
      await service.findAll(AGT, {});
      expect(prisma.crmTeamMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: AGT.sub }) }),
      );
    });

    it('Manager findAll uses OR clause with scoped user and team IDs', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmSalesTarget.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.OR).toBeDefined();
    });

    it('Manager findAll queries their department memberships', async () => {
      await service.findAll(MGR, {});
      expect(prisma.crmManagerDepartment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: MGR.sub }) }),
      );
    });

    it('SuperAdmin sees all targets without an OR scope', async () => {
      await service.findAll(SA, {});
      const call = (prisma.crmSalesTarget.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.OR).toBeUndefined();
    });

    it('SuperAdmin can filter by specific userId', async () => {
      await service.findAll(SA, { userId: 5 });
      const call = (prisma.crmSalesTarget.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBe(5);
    });

    it('SuperAdmin can filter by specific teamId (req 20 — team-based)', async () => {
      await service.findAll(SA, { teamId: 3 });
      const call = (prisma.crmSalesTarget.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.teamId).toBe(3);
    });

    it('achievedAmount is computed per target from payments', async () => {
      prisma.crmSalesTarget.findMany = jest.fn().mockResolvedValue([
        { id: 1, userId: 7, teamId: null, targetMonth: new Date('2026-07-01'), currency: 'USD' },
      ]);
      prisma.crmPayment.aggregate = jest.fn().mockResolvedValue({ _sum: { amount: 2500 } });
      const result = await service.findAll(SA, {});
      expect(result[0].achievedAmount).toBe(2500);
    });

    it('achievedAmount is 0 when aggregate returns null sum', async () => {
      prisma.crmSalesTarget.findMany = jest.fn().mockResolvedValue([
        { id: 1, userId: 7, teamId: null, targetMonth: new Date('2026-07-01'), currency: 'USD' },
      ]);
      const result = await service.findAll(SA, {});
      expect(result[0].achievedAmount).toBe(0);
    });

    it('team target: sums payments for all team members', async () => {
      prisma.crmSalesTarget.findMany = jest.fn().mockResolvedValue([
        { id: 2, userId: null, teamId: 5, targetMonth: new Date('2026-07-01'), currency: 'USD' },
      ]);
      prisma.crmPayment.aggregate = jest.fn().mockResolvedValue({ _sum: { amount: 8000 } });
      const result = await service.findAll(SA, {});
      expect(result[0].achievedAmount).toBe(8000);
      expect(prisma.crmPayment.aggregate).toHaveBeenCalled();
    });
  });

  // ── Requirement 20: Team-based targets + Agent blocked on write ─────────────

  describe('create', () => {
    it('Agent cannot create a sales target', async () => {
      await expect(
        service.create({ userId: 3, targetAmount: 5000, currency: 'USD', targetMonth: '2026-07-01' } as any, AGT),
      ).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can create a per-agent target (req 22)', async () => {
      await expect(
        service.create({ userId: 7, targetAmount: 5000, currency: 'USD', targetMonth: '2026-07-01' } as any, SA),
      ).resolves.toMatchObject({ id: 10 });
      expect(prisma.crmSalesTarget.create).toHaveBeenCalled();
    });

    it('SuperAdmin can create a team-based target (req 20)', async () => {
      await expect(
        service.create({ teamId: 5, targetAmount: 10000, currency: 'USD', targetMonth: '2026-07-01' } as any, SA),
      ).resolves.toBeDefined();
      const createCall = (prisma.crmSalesTarget.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.teamId).toBe(5);
    });

    it('throws BadRequestException when neither userId nor teamId is provided', async () => {
      await expect(
        service.create({ targetAmount: 5000, currency: 'USD', targetMonth: '2026-07-01' } as any, SA),
      ).rejects.toThrow(BadRequestException);
    });

    it('Manager can create target for a member in their dept', async () => {
      await expect(
        service.create({ userId: 7, targetAmount: 3000, currency: 'USD', targetMonth: '2026-07-01' } as any, MGR),
      ).resolves.toBeDefined();
    });

    it('Manager cannot create target for a user outside their dept', async () => {
      await expect(
        service.create({ userId: 99, targetAmount: 3000, currency: 'USD', targetMonth: '2026-07-01' } as any, MGR),
      ).rejects.toThrow(ForbiddenException);
    });

    it('Manager can create a team target for a team in their dept (req 20)', async () => {
      await expect(
        service.create({ teamId: 5, targetAmount: 8000, currency: 'USD', targetMonth: '2026-07-01' } as any, MGR),
      ).resolves.toBeDefined();
    });

    it('Manager cannot create team target for a team outside their dept', async () => {
      await expect(
        service.create({ teamId: 99, targetAmount: 8000, currency: 'USD', targetMonth: '2026-07-01' } as any, MGR),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove', () => {
    it('Agent cannot delete a sales target', async () => {
      await expect(service.remove(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when target does not exist', async () => {
      prisma.crmSalesTarget.findUnique = jest.fn().mockResolvedValue(null);
      await expect(service.remove(99, SA)).rejects.toThrow(NotFoundException);
    });

    it('SuperAdmin can delete any target', async () => {
      prisma.crmSalesTarget.findUnique = jest.fn().mockResolvedValue({ id: 1, userId: 7, teamId: null });
      await expect(service.remove(1, SA)).resolves.toBeDefined();
      expect(prisma.crmSalesTarget.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('Manager can delete a target for a user in their dept', async () => {
      prisma.crmSalesTarget.findUnique = jest.fn().mockResolvedValue({ id: 1, userId: 7, teamId: null });
      await expect(service.remove(1, MGR)).resolves.toBeDefined();
    });

    it('Manager cannot delete a target for a user outside their dept', async () => {
      prisma.crmSalesTarget.findUnique = jest.fn().mockResolvedValue({ id: 1, userId: 99, teamId: null });
      await expect(service.remove(1, MGR)).rejects.toThrow(ForbiddenException);
    });

    it('Manager cannot delete a team target for a team outside their dept', async () => {
      prisma.crmSalesTarget.findUnique = jest.fn().mockResolvedValue({ id: 1, userId: null, teamId: 99 });
      await expect(service.remove(1, MGR)).rejects.toThrow(ForbiddenException);
    });
  });
});
