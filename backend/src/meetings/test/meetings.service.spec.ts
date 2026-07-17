import { Test, TestingModule } from '@nestjs/testing';
import { MeetingsService } from '../meetings.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

const FULL_MEETING = {
  id: 1,
  title: 'Demo Call',
  meetingDateTime: new Date('2026-07-20T10:00:00Z'),
  assistorNotes: 'Watch the clock',
  bookedById: 1,
  attendees: [],
  bookedBy: { id: 1, fullName: 'SA User' },
};

function buildPrisma() {
  const prisma: any = {
    crmTeamMember: { findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmMeeting: {
      create: jest.fn().mockResolvedValue({ id: 1 }),
      findUnique: jest.fn().mockResolvedValue(FULL_MEETING),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ ...FULL_MEETING, outcome: 'Positive' }),
    },
    crmMeetingAttendee: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    crmUser: {
      findMany: jest.fn().mockResolvedValue([{ id: 1 }]),
    },
  };
  // $transaction runs the callback with prisma itself as `tx`
  prisma.$transaction = jest.fn().mockImplementation((cb: any) => cb(prisma));
  return prisma;
}

const mockNotifications = { create: jest.fn().mockResolvedValue({}) };

describe('MeetingsService', () => {
  let service: MeetingsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MeetingsService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: mockNotifications },
      ],
    }).compile();
    service = module.get(MeetingsService);
  });

  // ── Requirement 24: assistorNotes saved and updated ─────────────────────────

  describe('create — all roles can create meetings', () => {
    const dto = {
      leadId: 5,
      title: 'Demo Call',
      meetingDateTime: '2026-07-20T10:00:00Z',
      assistorNotes: 'Watch the clock',
    };

    it('SuperAdmin can create a meeting', async () => {
      await expect(service.create(dto as any, SA)).resolves.toBeDefined();
    });

    it('Manager can create a meeting', async () => {
      await expect(service.create(dto as any, MGR)).resolves.toBeDefined();
    });

    it('Agent can create a meeting', async () => {
      await expect(service.create(dto as any, AGT)).resolves.toBeDefined();
    });

    it('assistorNotes is persisted on create (req 24)', async () => {
      await service.create(dto as any, SA);
      const createCall = (prisma.crmMeeting.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.assistorNotes).toBe('Watch the clock');
    });

    it('bookedById is set to the creating user', async () => {
      await service.create(dto as any, MGR);
      const createCall = (prisma.crmMeeting.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.bookedById).toBe(MGR.sub);
    });

    it('creates attendees when attendee list is provided', async () => {
      const dtoWithAttendees = {
        ...dto,
        attendees: [{ name: 'Alice', email: 'alice@test.com' }],
      };
      await service.create(dtoWithAttendees as any, SA);
      expect(prisma.crmMeetingAttendee.createMany).toHaveBeenCalled();
    });

    it('skips attendee creation when list is empty', async () => {
      await service.create({ ...dto, attendees: [] } as any, SA);
      expect(prisma.crmMeetingAttendee.createMany).not.toHaveBeenCalled();
    });

    it('wraps creation in a transaction', async () => {
      await service.create(dto as any, SA);
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('notifies SuperAdmins after meeting is created', async () => {
      prisma.crmUser.findMany = jest.fn().mockResolvedValue([{ id: 10 }, { id: 11 }]);
      await service.create(dto as any, MGR);
      expect(mockNotifications.create).toHaveBeenCalledTimes(2);
    });

    it('no notification is sent when there are no SuperAdmins', async () => {
      prisma.crmUser.findMany = jest.fn().mockResolvedValue([]);
      await service.create(dto as any, SA);
      expect(mockNotifications.create).not.toHaveBeenCalled();
    });
  });

  describe('update — assistorNotes can be updated (req 24)', () => {
    it('updates assistorNotes when provided', async () => {
      prisma.crmMeeting.update = jest.fn().mockResolvedValue({ ...FULL_MEETING, assistorNotes: 'Updated notes' });
      await service.update(1, { assistorNotes: 'Updated notes' } as any, SA);
      const updateCall = (prisma.crmMeeting.update as jest.Mock).mock.calls[0][0];
      expect(updateCall.data.assistorNotes).toBe('Updated notes');
    });

    it('does not include assistorNotes in update when not provided', async () => {
      await service.update(1, { title: 'New Title' } as any, SA);
      const updateCall = (prisma.crmMeeting.update as jest.Mock).mock.calls[0][0];
      expect(updateCall.data.assistorNotes).toBeUndefined();
    });

    it('updates meetingDateTime as a Date object', async () => {
      await service.update(1, { meetingDateTime: '2026-08-01T09:00:00Z' } as any, SA);
      const updateCall = (prisma.crmMeeting.update as jest.Mock).mock.calls[0][0];
      expect(updateCall.data.meetingDateTime).toBeInstanceOf(Date);
    });
  });

  describe('findAll — role-scoped lead filter', () => {
    it('SuperAdmin sees all meetings — no extra lead filter', async () => {
      await service.findAll(SA);
      const call = (prisma.crmMeeting.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead).toEqual({ isActive: true });
    });

    it('Manager sees only meetings for leads in their departments', async () => {
      await service.findAll(MGR);
      const call = (prisma.crmMeeting.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead.departmentId).toBeDefined();
    });

    it('Agent sees only meetings for leads in their teams', async () => {
      await service.findAll(AGT);
      const call = (prisma.crmMeeting.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.lead.teamId).toBeDefined();
    });
  });

  describe('findAllForLead', () => {
    it('returns meetings for a specific lead', async () => {
      prisma.crmMeeting.findMany = jest.fn().mockResolvedValue([FULL_MEETING]);
      const result = await service.findAllForLead(5, SA);
      const call = (prisma.crmMeeting.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.leadId).toBe(5);
      expect(result).toHaveLength(1);
    });
  });

  describe('setOutcome', () => {
    it('saves outcome on the meeting', async () => {
      await service.setOutcome(1, 'Positive', SA);
      const updateCall = (prisma.crmMeeting.update as jest.Mock).mock.calls[0][0];
      expect(updateCall.data.outcome).toBe('Positive');
    });
  });

  describe('remove', () => {
    it('soft-deletes by setting isActive to false', async () => {
      prisma.crmMeeting.update = jest.fn().mockResolvedValue({ id: 1, isActive: false });
      await service.remove(1, SA);
      const updateCall = (prisma.crmMeeting.update as jest.Mock).mock.calls[0][0];
      expect(updateCall.data).toEqual({ isActive: false });
    });
  });
});
