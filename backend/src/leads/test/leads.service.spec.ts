import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { LeadsService } from '../leads.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

const NEW_LEAD_STAGE = { id: 1, name: 'New Lead', bgColor: '#gray' };
const CONTRACTED_STAGE = { id: 5, name: 'Contracted', bgColor: '#green' };
const LOST_STAGE = { id: 6, name: 'Lost', bgColor: '#red' };

function buildPrisma() {
  return {
    crmTeamMember:        { findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmUser:              { findMany: jest.fn().mockResolvedValue([{ id: 1 }]) },
    crmLead: {
      findMany:   jest.fn().mockResolvedValue([]),
      findFirst:  jest.fn(),
      findUnique: jest.fn(),
      create:     jest.fn().mockResolvedValue({ id: 100, title: 'Test Lead', pipelineStageId: 1 }),
      update:     jest.fn().mockResolvedValue({ id: 100 }),
    },
    crmPipelineStage: {
      findFirst:  jest.fn().mockResolvedValue(NEW_LEAD_STAGE),
      findUnique: jest.fn().mockResolvedValue(NEW_LEAD_STAGE),
    },
    crmLeadService:       { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
    crmLeadStageHistory:  { create: jest.fn().mockResolvedValue({}) },
    crmFollowUp:          { create: jest.fn(), findMany: jest.fn().mockResolvedValue([]), delete: jest.fn() },
    crmLeadTask:          { create: jest.fn(), findMany: jest.fn().mockResolvedValue([]), update: jest.fn(), delete: jest.fn() },
    $transaction:         jest.fn(),
  };
}

const mockNotifications = { create: jest.fn().mockResolvedValue({}) };
const mockAudit = { log: jest.fn().mockReturnValue(Promise.resolve()) };

describe('LeadsService', () => {
  let service: LeadsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    // Default findUnique after create returns with stage included
    prisma.crmLead.findUnique = jest.fn().mockResolvedValue({
      id: 100, title: 'Test Lead', pipelineStageId: 1,
      pipelineStage: NEW_LEAD_STAGE,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeadsService,
        { provide: PrismaService,       useValue: prisma },
        { provide: NotificationsService, useValue: mockNotifications },
        { provide: AuditLogsService,     useValue: mockAudit },
      ],
    }).compile();
    service = module.get(LeadsService);
  });

  // ── Requirement 7: New lead auto-goes to "New Lead" stage ─────────────────────

  describe('create — auto-stage to New Lead (req 7)', () => {
    const baseDto = { title: 'New Prospect', sourceId: 1 } as any;

    it('sets pipelineStageId to the "New Lead" stage id', async () => {
      await service.create(baseDto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.pipelineStageId).toBe(NEW_LEAD_STAGE.id);
    });

    it('looks up "New Lead" stage by name (case-insensitive)', async () => {
      await service.create(baseDto, SA);
      expect(prisma.crmPipelineStage.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { name: { contains: 'New Lead', mode: 'insensitive' } },
        }),
      );
    });

    it('throws if "New Lead" stage is not seeded', async () => {
      prisma.crmPipelineStage.findFirst = jest.fn().mockResolvedValue(null);
      await expect(service.create(baseDto, SA)).rejects.toThrow(
        'Pipeline stage "New Lead" not found',
      );
    });

    it('creates an initial stage history entry', async () => {
      await service.create(baseDto, SA);
      expect(prisma.crmLeadStageHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            toStageId: NEW_LEAD_STAGE.id,
            fromStageId: null,
          }),
        }),
      );
    });
  });

  // ── Requirement 6: billingType HOURLY / FIXED, no budget ──────────────────────

  describe('create — billingType (req 6)', () => {
    it('passes billingType HOURLY through to the database', async () => {
      const dto = { title: 'Lead', billingType: 'HOURLY', hourlyRate: 50 } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.billingType).toBe('HOURLY');
      expect(createCall.data.hourlyRate).toBe(50);
    });

    it('passes billingType FIXED through to the database', async () => {
      const dto = { title: 'Lead', billingType: 'FIXED', fixedPrice: 5000 } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.billingType).toBe('FIXED');
      expect(createCall.data.fixedPrice).toBe(5000);
    });

    it('does NOT include a budget field in create data (req 13)', async () => {
      const dto = { title: 'Lead' } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.budget).toBeUndefined();
      expect(createCall.data.budgetCurrency).toBeUndefined();
    });
  });

  // ── Requirement 9: Priority on leads ──────────────────────────────────────────

  describe('create — priority (req 9)', () => {
    it('stores URGENT priority on the lead', async () => {
      const dto = { title: 'Urgent Deal', priority: 'URGENT' } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.priority).toBe('URGENT');
    });

    it('stores HIGH priority on the lead', async () => {
      const dto = { title: 'High Deal', priority: 'HIGH' } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.priority).toBe('HIGH');
    });

    it('stores MEDIUM priority on the lead', async () => {
      const dto = { title: 'Medium Deal', priority: 'MEDIUM' } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.priority).toBe('MEDIUM');
    });

    it('stores LOW priority on the lead', async () => {
      const dto = { title: 'Low Deal', priority: 'LOW' } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.priority).toBe('LOW');
    });
  });

  // ── Requirement 25: bidProfileId is optional on new lead ──────────────────────

  describe('create — bid profile (req 25)', () => {
    it('stores optional bidProfileId when provided', async () => {
      const dto = { title: 'Lead with bid', bidProfileId: 7 } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.bidProfileId).toBe(7);
    });

    it('creates lead without bidProfileId (optional)', async () => {
      const dto = { title: 'Lead without bid' } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.bidProfileId).toBeUndefined();
    });
  });

  // ── Requirement 17: Lead becomes client when moved to Contracted stage ─────────

  describe('moveStage — lead becomes client at Contracted (req 17)', () => {
    beforeEach(() => {
      prisma.crmLead.findFirst = jest.fn().mockResolvedValue({
        id: 100, title: 'Test Lead', pipelineStageId: 2,
        pipelineStage: { name: 'Interested' },
      });
      prisma.crmPipelineStage.findUnique = jest.fn().mockResolvedValue(CONTRACTED_STAGE);
      prisma.$transaction = jest.fn().mockImplementation(async (ops) => {
        const results = await Promise.all(ops.map((op: any) => op));
        return results;
      });
      prisma.crmLead.update = jest.fn().mockResolvedValue({ id: 100, pipelineStageId: 5, onboardedDate: new Date() });
    });

    it('sets onboardedDate when moved to Contracted stage', async () => {
      await service.moveStage(100, { toStageId: 5 }, SA);
      const txCall = (prisma.$transaction as jest.Mock).mock.calls[0][0];
      // The update call should have onboardedDate set
      expect(prisma.crmLead.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ onboardedDate: expect.any(Date) }),
        }),
      );
    });
  });

  describe('moveStage — no-op when already on same stage', () => {
    it('returns lead unchanged when moving to current stage', async () => {
      const lead = { id: 100, pipelineStageId: 1, title: 'Lead', pipelineStage: NEW_LEAD_STAGE };
      prisma.crmLead.findFirst = jest.fn().mockResolvedValue(lead);
      const result = await service.moveStage(100, { toStageId: 1 }, SA);
      expect(result).toEqual(lead);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('moveStage — sets lostReason for Lost stage', () => {
    it('stores notes as lostReason when moving to Lost', async () => {
      prisma.crmLead.findFirst = jest.fn().mockResolvedValue({
        id: 100, pipelineStageId: 3, title: 'Lead', pipelineStage: { name: 'Follow Up' },
      });
      prisma.crmPipelineStage.findUnique = jest.fn().mockResolvedValue(LOST_STAGE);
      prisma.$transaction = jest.fn().mockImplementation(async (ops) => {
        const results = await Promise.all(ops.map((op: any) => op));
        return results;
      });
      prisma.crmLead.update = jest.fn().mockResolvedValue({ id: 100, lostReason: 'Budget cut' });

      await service.moveStage(100, { toStageId: 6, notes: 'Budget cut' }, SA);
      expect(prisma.crmLead.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ lostReason: 'Budget cut' }),
        }),
      );
    });
  });

  // ── Role-based filtering for findAll ──────────────────────────────────────────

  describe('findAll — role scoping', () => {
    it('SuperAdmin sees all leads (no dept/team filter)', async () => {
      await service.findAll(SA, {});
      const call = (prisma.crmLead.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.departmentId).toBeUndefined();
      expect(call.where.teamId).toBeUndefined();
    });

    it('Manager sees only leads in their departments', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmLead.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ departmentId: { in: [2] } }),
        ]),
      );
    });

    it('Agent sees only leads in their teams', async () => {
      await service.findAll(AGT, {});
      const call = (prisma.crmLead.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ teamId: { in: [5] } }),
        ]),
      );
    });
  });

  // ── Agent creating a lead forces their own agentId ────────────────────────────

  describe('create — Agent forced agentId (role flow)', () => {
    it('Agent always gets their own sub as agentId, ignoring dto.agentId', async () => {
      const dto = { title: 'Agent Lead', agentId: 99 } as any;
      await service.create(dto, AGT);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.agentId).toBe(AGT.sub);
    });

    it('SuperAdmin can set any agentId', async () => {
      const dto = { title: 'SA Lead', agentId: 7 } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmLead.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.agentId).toBe(7);
    });
  });

  // ── findOne — throws NotFoundException for missing lead ───────────────────────

  describe('findOne', () => {
    it('throws NotFoundException if lead does not exist', async () => {
      prisma.crmLead.findFirst = jest.fn().mockResolvedValue(null);
      await expect(service.findOne(999, SA)).rejects.toThrow(NotFoundException);
    });

    it('returns lead when found', async () => {
      const lead = { id: 100, title: 'Lead', isActive: true };
      prisma.crmLead.findFirst = jest.fn().mockResolvedValue(lead);
      await expect(service.findOne(100, SA)).resolves.toMatchObject({ id: 100 });
    });
  });

  // ── Follow-up is available for all roles (req 15) ─────────────────────────────

  describe('createFollowUp — all roles can do it (req 15)', () => {
    const followUpDto = { followUpDateTime: '2026-08-01T10:00:00Z', feedback: 'Called client' } as any;

    it('SuperAdmin can create follow-up', async () => {
      prisma.crmFollowUp.create = jest.fn().mockResolvedValue({ id: 1 });
      await expect(service.createFollowUp(100, followUpDto, SA)).resolves.toBeDefined();
    });

    it('Manager can create follow-up', async () => {
      prisma.crmFollowUp.create = jest.fn().mockResolvedValue({ id: 1 });
      await expect(service.createFollowUp(100, followUpDto, MGR)).resolves.toBeDefined();
    });

    it('Agent can create follow-up', async () => {
      prisma.crmFollowUp.create = jest.fn().mockResolvedValue({ id: 1 });
      await expect(service.createFollowUp(100, followUpDto, AGT)).resolves.toBeDefined();
    });

    it('records userId of who created the follow-up', async () => {
      prisma.crmFollowUp.create = jest.fn().mockResolvedValue({ id: 1 });
      await service.createFollowUp(100, followUpDto, MGR);
      expect(prisma.crmFollowUp.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ userId: MGR.sub, leadId: 100 }),
        }),
      );
    });
  });

  // ── Task creation available to all roles (req 19) ─────────────────────────────

  describe('createTask — all roles can create tasks (req 19)', () => {
    const taskDto = { taskDetail: 'Follow up with client', assignedToId: 3 } as any;

    it('Agent can create a task', async () => {
      prisma.crmLeadTask.create = jest.fn().mockResolvedValue({ id: 1 });
      await expect(service.createTask(100, taskDto, AGT)).resolves.toBeDefined();
    });

    it('Manager can create a task', async () => {
      prisma.crmLeadTask.create = jest.fn().mockResolvedValue({ id: 1 });
      await expect(service.createTask(100, taskDto, MGR)).resolves.toBeDefined();
    });

    it('default status is Pending', async () => {
      prisma.crmLeadTask.create = jest.fn().mockResolvedValue({ id: 1 });
      await service.createTask(100, { taskDetail: 'Do it' } as any, SA);
      const call = (prisma.crmLeadTask.create as jest.Mock).mock.calls[0][0];
      expect(call.data.status).toBe('Pending');
    });
  });
});
