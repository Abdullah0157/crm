import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { PaymentsService } from '../payments.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    crmTeamMember: { findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmLead: { findUnique: jest.fn().mockResolvedValue({ departmentId: 2, teamId: 5 }) },
    crmPayment: {
      findMany:  jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create:    jest.fn().mockResolvedValue({ id: 10, amount: 500, currency: 'USD' }),
      update:    jest.fn().mockResolvedValue({ id: 10 }),
      delete:    jest.fn().mockResolvedValue({ id: 10 }),
    },
  };
}

const mockAudit = { log: jest.fn().mockReturnValue(Promise.resolve()) };

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get(PaymentsService);
  });

  // ── Requirement 3: Agent is FULLY BLOCKED from all Finance operations ──────────

  describe('findAll — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.findAll(AGT)).rejects.toThrow(ForbiddenException);
    });

    it('does NOT throw for SuperAdmin', async () => {
      await expect(service.findAll(SA)).resolves.toBeDefined();
    });

    it('does NOT throw for Manager', async () => {
      await expect(service.findAll(MGR)).resolves.toBeDefined();
    });
  });

  describe('create — Agent blocked (req 3)', () => {
    const dto = { leadId: 1, paymentStructureId: 1, paymentMethodId: 1, amount: 500 } as any;

    it('throws ForbiddenException for Agent', async () => {
      await expect(service.create(dto, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can create a payment', async () => {
      await expect(service.create(dto, SA)).resolves.toMatchObject({ id: 10 });
      expect(prisma.crmPayment.create).toHaveBeenCalled();
    });

    it('Manager can create a payment', async () => {
      await expect(service.create(dto, MGR)).resolves.toMatchObject({ id: 10 });
    });
  });

  describe('update — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.update(1, {}, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can update a payment', async () => {
      await expect(service.update(1, { amount: 600 } as any, SA)).resolves.toBeDefined();
    });
  });

  describe('markPaid — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.markPaid(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can mark payment as paid', async () => {
      prisma.crmPayment.update = jest.fn().mockResolvedValue({ id: 1, isPaid: true });
      await expect(service.markPaid(1, SA)).resolves.toMatchObject({ isPaid: true });
    });

    it('Manager can mark payment as paid', async () => {
      prisma.crmPayment.update = jest.fn().mockResolvedValue({ id: 1, isPaid: true });
      await expect(service.markPaid(1, MGR)).resolves.toMatchObject({ isPaid: true });
    });
  });

  describe('remove — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.remove(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can delete a payment', async () => {
      await expect(service.remove(1, SA)).resolves.toBeDefined();
      expect(prisma.crmPayment.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('Manager can delete a payment', async () => {
      await expect(service.remove(1, MGR)).resolves.toBeDefined();
    });
  });

  // ── Requirement 2: Manager has FULL access ─────────────────────────────────────

  describe('Manager role-scoped access (req 2)', () => {
    it('findAll scopes to Manager departments', async () => {
      await service.findAll(MGR);
      const call = (prisma.crmPayment.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead.departmentId).toBeDefined();
    });

    it('Manager department IDs come from CrmManagerDepartment', async () => {
      await service.findAll(MGR);
      expect(prisma.crmManagerDepartment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: MGR.sub }) }),
      );
    });
  });

  // ── SuperAdmin sees all, no role filter ───────────────────────────────────────

  describe('SuperAdmin sees all data', () => {
    it('findAll for SuperAdmin returns no dept/team filter on lead', async () => {
      await service.findAll(SA);
      const call = (prisma.crmPayment.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead).toEqual({ isActive: true });
    });
  });
});
