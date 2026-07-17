import { Test, TestingModule } from '@nestjs/testing';
import { FollowUpsService } from '../follow-ups.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    crmTeamMember: { findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmFollowUp: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
}

describe('FollowUpsService', () => {
  let service: FollowUpsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FollowUpsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FollowUpsService);
  });

  // ── Requirement 15: All roles can access follow-ups (role-scoped) ───────────

  describe('findAll — accessible by all roles (req 15)', () => {
    it('SuperAdmin can call findAll without 403', async () => {
      await expect(service.findAll(SA, {})).resolves.toBeDefined();
    });

    it('Manager can call findAll without 403', async () => {
      await expect(service.findAll(MGR, {})).resolves.toBeDefined();
    });

    it('Agent can call findAll without 403', async () => {
      await expect(service.findAll(AGT, {})).resolves.toBeDefined();
    });
  });

  describe('findAll — role-scoped lead filter', () => {
    it('SuperAdmin lead filter is only isActive: true — no dept or team restriction', async () => {
      await service.findAll(SA, {});
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead).toEqual({ isActive: true });
    });

    it('Manager lead filter includes departmentId scoping', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead.departmentId).toBeDefined();
    });

    it('Manager lead filter scopes to their managed departments', async () => {
      await service.findAll(MGR, {});
      expect(prisma.crmManagerDepartment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: MGR.sub }) }),
      );
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead.departmentId).toEqual({ in: [2] });
    });

    it('Agent lead filter includes teamId scoping', async () => {
      await service.findAll(AGT, {});
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead.teamId).toBeDefined();
    });

    it('Agent lead filter scopes to their team memberships', async () => {
      await service.findAll(AGT, {});
      expect(prisma.crmTeamMember.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: AGT.sub }) }),
      );
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead.teamId).toEqual({ in: [5] });
    });
  });

  describe('findAll — optional query filters', () => {
    it('filters by leadId when provided', async () => {
      await service.findAll(SA, { leadId: 10 });
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.leadId).toBe(10);
    });

    it('filters by agentId via lead.agentId when provided', async () => {
      await service.findAll(SA, { agentId: 7 });
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead.agentId).toBe(7);
    });

    it('applies date range filter when fromDate is provided', async () => {
      await service.findAll(SA, { fromDate: '2026-07-01' });
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.followUpDateTime?.gte).toBeDefined();
    });

    it('upcoming filter sets followUpDateTime >= now', async () => {
      const before = new Date();
      await service.findAll(SA, { upcoming: true });
      const call = (prisma.crmFollowUp.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.followUpDateTime?.gte).toBeInstanceOf(Date);
      expect(call.where.followUpDateTime.gte >= before).toBe(true);
    });
  });
});
