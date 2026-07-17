import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser { sub: number; email: string; role: UserRole; }

@Injectable()
export class TasksService {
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

  async findAll(user: JwtUser, query: { status?: string; assignedToId?: number; fromDate?: string; toDate?: string }) {
    const conditions: any[] = [];

    if (query.status) conditions.push({ status: query.status });
    if (query.assignedToId) conditions.push({ assignedToId: query.assignedToId });
    if (query.fromDate || query.toDate) {
      const due: any = {};
      if (query.fromDate) due.gte = new Date(query.fromDate);
      if (query.toDate) due.lte = new Date(query.toDate);
      conditions.push({ dueDate: due });
    }

    if (user.role === UserRole.SuperAdmin) {
      // no lead scoping
    } else if (user.role === UserRole.Manager) {
      const deptIds = await this.managerDeptIds(user.sub);
      conditions.push({ lead: { departmentId: { in: deptIds } } });
    } else {
      const teamIds = await this.agentTeamIds(user.sub);
      conditions.push({
        OR: [
          { assignedToId: user.sub },
          { lead: { teamId: { in: teamIds } } },
        ],
      });
    }

    return this.prisma.crmLeadTask.findMany({
      where: conditions.length ? { AND: conditions } : {},
      include: {
        lead: { select: { id: true, title: true, pipelineStage: { select: { id: true, name: true, bgColor: true } } } },
        assignedTo: { select: { id: true, fullName: true } },
        assignedBy: { select: { id: true, fullName: true } },
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    });
  }
}
