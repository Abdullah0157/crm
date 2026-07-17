import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { AuditLogsService } from '../audit-logs.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    crmTeamMember: { findMany: jest.fn().mockResolvedValue([{ userId: 7 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmTeam: { findMany: jest.fn().mockResolvedValue([{ id: 5 }]) },
    crmAuditLog: {
      count: jest.fn().mockResolvedValue(3),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 1 }),
    },
  };
}

describe('AuditLogsService', () => {
  let service: AuditLogsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditLogsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AuditLogsService);
  });

  // ── Agent is fully blocked (CLAUDE.md permission rules) ────────────────────

  describe('findAll — Agent blocked', () => {
    it('Agent cannot access audit logs — throws 403', async () => {
      await expect(service.findAll(AGT, {})).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can access audit logs', async () => {
      await expect(service.findAll(SA, {})).resolves.toBeDefined();
    });

    it('Manager can access audit logs', async () => {
      await expect(service.findAll(MGR, {})).resolves.toBeDefined();
    });
  });

  // ── SuperAdmin sees all logs ────────────────────────────────────────────────

  describe('findAll — SuperAdmin scope', () => {
    it('SuperAdmin has no userId restriction by default', async () => {
      await service.findAll(SA, {});
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBeUndefined();
    });

    it('SuperAdmin can filter by a specific userId', async () => {
      await service.findAll(SA, { userId: 5 });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBe(5);
    });

    it('SuperAdmin can filter by module', async () => {
      await service.findAll(SA, { module: 'Lead' });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.module).toBe('Lead');
    });

    it('SuperAdmin can filter by action', async () => {
      await service.findAll(SA, { action: 'CREATE' });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.action).toBe('CREATE');
    });
  });

  // ── Manager scope: sees their dept members + own logs ──────────────────────

  describe('findAll — Manager dept-scoped', () => {
    it('Manager userId filter is an IN clause of dept members + own sub', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toEqual({ in: expect.arrayContaining([MGR.sub, 7]) });
    });

    it('Manager scope includes the manager themselves', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      const ids: number[] = call.where.userId.in;
      expect(ids).toContain(MGR.sub);
    });

    it('Manager queries their department assignments to compute scope', async () => {
      await service.findAll(MGR, {});
      expect(prisma.crmManagerDepartment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: MGR.sub }) }),
      );
    });

    it('Manager filtering by in-scope userId applies that userId directly', async () => {
      await service.findAll(MGR, { userId: 7 });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBe(7);
    });

    it('Manager filtering by out-of-scope userId sets userId to -1 (no results)', async () => {
      await service.findAll(MGR, { userId: 99 });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.userId).toBe(-1);
    });
  });

  // ── Pagination ──────────────────────────────────────────────────────────────

  describe('findAll — pagination', () => {
    it('returns { total, page, limit, logs }', async () => {
      const result = await service.findAll(SA, {});
      expect(result).toMatchObject({ total: 3, page: 1, limit: 50, logs: [] });
    });

    it('defaults to page 1 and limit 50', async () => {
      await service.findAll(SA, {});
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.skip).toBe(0);
      expect(call.take).toBe(50);
    });

    it('paginates correctly with custom page and limit', async () => {
      await service.findAll(SA, { page: 3, limit: 10 });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.skip).toBe(20);
      expect(call.take).toBe(10);
    });

    it('caps limit at 200', async () => {
      await service.findAll(SA, { limit: 999 });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.take).toBe(200);
    });
  });

  // ── Date range filter ───────────────────────────────────────────────────────

  describe('findAll — date range filter', () => {
    it('applies fromDate as gte on createdOn', async () => {
      await service.findAll(SA, { fromDate: '2026-07-01' });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.createdOn?.gte).toBeInstanceOf(Date);
    });

    it('applies toDate as lte (end of day) on createdOn', async () => {
      await service.findAll(SA, { toDate: '2026-07-31' });
      const call = (prisma.crmAuditLog.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.createdOn?.lte).toBeInstanceOf(Date);
    });
  });

  // ── log() — fire-and-forget audit record creation ──────────────────────────

  describe('log', () => {
    it('creates an audit log record in the database', async () => {
      await service.log({ userId: 1, action: 'CREATE', module: 'Lead', entityId: 42, entityLabel: 'Test Lead' });
      expect(prisma.crmAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ userId: 1, action: 'CREATE', module: 'Lead', entityId: 42 }),
        }),
      );
    });

    it('uses null for optional entityId and entityLabel when not provided', async () => {
      await service.log({ userId: 1, action: 'LOGIN', module: 'Auth' });
      const createCall = (prisma.crmAuditLog.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.entityId).toBeNull();
      expect(createCall.data.entityLabel).toBeNull();
    });
  });
});
