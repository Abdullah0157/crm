import { Injectable } from '@nestjs/common';
import { NotificationType, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

@Injectable()
export class MeetingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateMeetingDto, user: JwtUser) {
    const { attendees, ...meetingData } = dto;

    const meeting = await this.prisma.$transaction(async (tx) => {
      const created = await tx.crmMeeting.create({
        data: {
          leadId: meetingData.leadId,
          title: meetingData.title,
          meetingDateTime: new Date(meetingData.meetingDateTime),
          durationMinutes: meetingData.durationMinutes,
          meetingType: meetingData.meetingType as any,
          meetingLink: meetingData.meetingLink,
          notes: meetingData.notes,
          assistorNotes: meetingData.assistorNotes,
          bookedById: user.sub,
        },
      });

      if (attendees && attendees.length > 0) {
        await tx.crmMeetingAttendee.createMany({
          data: attendees.map((a) => ({
            meetingId: created.id,
            name: a.name,
            email: a.email,
          })),
        });
      }

      return tx.crmMeeting.findUnique({
        where: { id: created.id },
        include: {
          attendees: true,
          bookedBy: { select: { id: true, fullName: true } },
        },
      });
    });

    // Notify all SuperAdmins about the new meeting
    const superAdmins = await this.prisma.crmUser.findMany({
      where: { role: UserRole.SuperAdmin, isActive: true },
      select: { id: true },
    });
    await Promise.all(
      superAdmins.map((admin) =>
        this.notifications.create(
          admin.id,
          'Meeting Booked',
          `Meeting "${dto.title}" scheduled for ${new Date(dto.meetingDateTime).toLocaleDateString()}`,
          NotificationType.MeetingBooked,
          meeting!.id,
          'Meeting',
        ),
      ),
    );

    return meeting;
  }

  async findAll(user: JwtUser) {
    // Role-based filter on the lead
    let leadFilter: Record<string, unknown> = {};

    if (user.role === UserRole.Manager) {
      const managedDepts = await this.prisma.crmManagerDepartment.findMany({
        where: { userId: user.sub, isActive: true },
        select: { departmentId: true },
      });
      const deptIds = managedDepts.map((d) => d.departmentId);
      leadFilter = { departmentId: { in: deptIds } };
    } else if (user.role === UserRole.Agent) {
      const teamIds = await this.prisma.crmTeamMember
        .findMany({ where: { userId: user.sub, isActive: true }, select: { teamId: true } })
        .then((rows) => rows.map((r) => r.teamId));
      leadFilter = { teamId: { in: teamIds } };
    }

    return this.prisma.crmMeeting.findMany({
      where: {
        isActive: true,
        lead: Object.keys(leadFilter).length > 0 ? { isActive: true, ...leadFilter } : { isActive: true },
      },
      include: {
        lead: {
          select: {
            id: true,
            title: true,
            source: { select: { id: true, name: true, platform: true } },
            agent: { select: { id: true, fullName: true } },
          },
        },
        bookedBy: { select: { id: true, fullName: true } },
        attendees: { select: { id: true, name: true, email: true } },
      },
      orderBy: { meetingDateTime: 'asc' },
    });
  }

  async findAllForLead(leadId: number, user: JwtUser) {
    return this.prisma.crmMeeting.findMany({
      where: { leadId, isActive: true },
      include: {
        attendees: true,
        bookedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { meetingDateTime: 'desc' },
    });
  }

  async update(id: number, dto: UpdateMeetingDto, user: JwtUser) {
    const data: Record<string, unknown> = {};

    if (dto.leadId !== undefined) data.leadId = dto.leadId;
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.meetingDateTime !== undefined) data.meetingDateTime = new Date(dto.meetingDateTime);
    if (dto.durationMinutes !== undefined) data.durationMinutes = dto.durationMinutes;
    if (dto.meetingType !== undefined) data.meetingType = dto.meetingType;
    if (dto.meetingLink !== undefined) data.meetingLink = dto.meetingLink;
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.assistorNotes !== undefined) data.assistorNotes = dto.assistorNotes;

    return this.prisma.crmMeeting.update({
      where: { id },
      data,
      include: {
        attendees: true,
        bookedBy: { select: { id: true, fullName: true } },
      },
    });
  }

  async setOutcome(id: number, outcome: string, user: JwtUser) {
    return this.prisma.crmMeeting.update({
      where: { id },
      data: { outcome },
      include: {
        attendees: true,
        bookedBy: { select: { id: true, fullName: true } },
      },
    });
  }

  async remove(id: number, user: JwtUser) {
    return this.prisma.crmMeeting.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
