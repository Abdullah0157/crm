import { Test, TestingModule } from '@nestjs/testing';
import { CalendarService } from '../calendar.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    crmTeamMember: { findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmMeeting: { findMany: jest.fn().mockResolvedValue([]) },
    crmFollowUp: { findMany: jest.fn().mockResolvedValue([]) },
    crmLeadTask: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('CalendarService', () => {
  let service: CalendarService;
  let prisma: ReturnType<typeof buildPrisma>;

  const from = '2026-07-01T00:00:00.000Z';
  const to   = '2026-07-31T23:59:59.000Z';

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CalendarService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CalendarService);
  });

  it('returns meetings, followUps, and tasks', async () => {
    const result = await service.getEvents(SA, from, to);
    expect(result).toHaveProperty('meetings');
    expect(result).toHaveProperty('followUps');
    expect(result).toHaveProperty('tasks');
  });

  it('SuperAdmin meeting filter has no dept/team scope', async () => {
    await service.getEvents(SA, from, to);
    const call = (prisma.crmMeeting.findMany as jest.Mock).mock.calls[0][0];
    expect(call.where.lead).toEqual({ isActive: true });
  });

  it('Manager events are scoped to their departments', async () => {
    await service.getEvents(MGR, from, to);
    const call = (prisma.crmMeeting.findMany as jest.Mock).mock.calls[0][0];
    expect(call.where.lead.departmentId).toBeDefined();
  });

  it('Agent events are scoped to their teams', async () => {
    await service.getEvents(AGT, from, to);
    const call = (prisma.crmMeeting.findMany as jest.Mock).mock.calls[0][0];
    expect(call.where.lead.teamId).toBeDefined();
  });

  it('Agent in multiple teams sees all teams in filter', async () => {
    prisma.crmTeamMember.findMany.mockResolvedValue([{ teamId: 5 }, { teamId: 9 }]);
    await service.getEvents(AGT, from, to);
    const call = (prisma.crmMeeting.findMany as jest.Mock).mock.calls[0][0];
    expect(call.where.lead.teamId).toEqual({ in: [5, 9] });
  });
});
