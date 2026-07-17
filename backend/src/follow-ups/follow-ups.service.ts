import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

export interface FollowUpQuery {
  agentId?: number;
  leadId?: number;
  fromDate?: string;
  toDate?: string;
  upcoming?: boolean;
}

@Injectable()
export class FollowUpsService {
  constructor(private readonly prisma: PrismaService) {}

  private async agentTeamIds(userId: number): Promise<number[]> {
    return this.prisma.crmTeamMember
      .findMany({ where: { userId, isActive: true }, select: { teamId: true } })
      .then((rows) => rows.map((r) => r.teamId));
  }

  private async managerDeptIds(userId: number): Promise<number[]> {
    return this.prisma.crmManagerDepartment
      .findMany({ where: { userId, isActive: true }, select: { departmentId: true } })
      .then((rows) => rows.map((r) => r.departmentId));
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

  async findAll(user: JwtUser, query: FollowUpQuery) {
    const leadFilter = await this.buildLeadFilter(user);

    const where: Record<string, unknown> = { lead: leadFilter };

    if (query.leadId) where.leadId = query.leadId;
    if (query.agentId) {
      where.lead = { ...(where.lead as object), agentId: query.agentId };
    }

    const dateFilter: Record<string, unknown> = {};
    if (query.fromDate) dateFilter.gte = new Date(query.fromDate);
    if (query.toDate) dateFilter.lte = new Date(query.toDate);
    if (Object.keys(dateFilter).length) where.followUpDateTime = dateFilter;

    if (query.upcoming) {
      where.followUpDateTime = { gte: new Date() };
    }

    return this.prisma.crmFollowUp.findMany({
      where,
      include: {
        lead: {
          select: {
            id: true,
            title: true,
            pipelineStage: { select: { id: true, name: true, bgColor: true } },
            agent: { select: { id: true, fullName: true, workCode: true } },
            department: { select: { id: true, name: true } },
            team: { select: { id: true, name: true } },
          },
        },
        user: { select: { id: true, fullName: true } },
      },
      orderBy: { followUpDateTime: 'asc' },
    });
  }
}
