import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser { sub: number; email: string; role: UserRole; }

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  private async agentTeamIds(userId: number) {
    return this.prisma.crmTeamMember
      .findMany({ where: { userId, isActive: true }, select: { teamId: true } })
      .then((r) => r.map((x) => x.teamId));
  }

  private async managerDeptIds(userId: number) {
    return this.prisma.crmManagerDepartment
      .findMany({ where: { userId, isActive: true }, select: { departmentId: true } })
      .then((r) => r.map((x) => x.departmentId));
  }

  private async buildLeadFilter(user: JwtUser): Promise<Record<string, unknown>> {
    if (user.role === UserRole.SuperAdmin) return { isActive: true };
    if (user.role === UserRole.Manager) {
      const deptIds = await this.managerDeptIds(user.sub);
      return { isActive: true, departmentId: { in: deptIds } };
    }
    const teamIds = await this.agentTeamIds(user.sub);
    return { isActive: true, teamId: { in: teamIds } };
  }

  async getEvents(user: JwtUser, from: string, to: string) {
    const leadFilter = await this.buildLeadFilter(user);
    const dateFrom = new Date(from);
    const dateTo = new Date(to);

    const [meetings, followUps, tasks] = await Promise.all([
      this.prisma.crmMeeting.findMany({
        where: {
          lead: leadFilter,
          meetingDateTime: { gte: dateFrom, lte: dateTo },
        },
        select: {
          id: true,
          title: true,
          meetingDateTime: true,
          meetingType: true,
          outcome: true,
          lead: { select: { id: true, title: true } },
          bookedBy: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.crmFollowUp.findMany({
        where: {
          lead: leadFilter,
          followUpDateTime: { gte: dateFrom, lte: dateTo },
        },
        select: {
          id: true,
          followUpDateTime: true,
          feedback: true,
          nextFollowUpDate: true,
          lead: { select: { id: true, title: true } },
          user: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.crmLeadTask.findMany({
        where: {
          lead: leadFilter,
          dueDate: { gte: dateFrom, lte: dateTo },
          status: { not: 'Done' as any },
        },
        select: {
          id: true,
          taskDetail: true,
          status: true,
          dueDate: true,
          lead: { select: { id: true, title: true } },
          assignedTo: { select: { id: true, fullName: true } },
        },
      }),
    ]);

    return { meetings, followUps, tasks };
  }
}
