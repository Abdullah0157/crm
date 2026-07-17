import { ForbiddenException, Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

export interface LogPayload {
  userId: number;
  action: string;
  module: string;
  entityId?: number;
  entityLabel?: string;
  meta?: Record<string, unknown>;
}

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async log(payload: LogPayload): Promise<void> {
    await this.prisma.crmAuditLog.create({
      data: {
        userId: payload.userId,
        action: payload.action,
        module: payload.module,
        entityId: payload.entityId ?? null,
        entityLabel: payload.entityLabel ?? null,
        meta: payload.meta ? (payload.meta as any) : undefined,
      },
    });
  }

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

  async findAll(
    user: JwtUser,
    query: {
      userId?: number;
      module?: string;
      action?: string;
      fromDate?: string;
      toDate?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 50, 200);
    const skip = (page - 1) * limit;

    const where: any = {};

    // Date filter
    if (query.fromDate || query.toDate) {
      where.createdOn = {};
      if (query.fromDate) where.createdOn.gte = new Date(query.fromDate);
      if (query.toDate) {
        const to = new Date(query.toDate);
        to.setHours(23, 59, 59, 999);
        where.createdOn.lte = to;
      }
    }

    // Module / action filters
    if (query.module) where.module = query.module;
    if (query.action) where.action = query.action;

    // Role scoping
    if (user.role === UserRole.Agent) {
      throw new ForbiddenException('Agents cannot access audit logs');
    }

    if (user.role === 'SuperAdmin') {
      // SuperAdmin sees all — optionally filter by specific user
      if (query.userId) where.userId = query.userId;
    } else if (user.role === 'Manager') {
      // Manager sees logs from users in their departments + their own
      const deptIds = await this.managerDeptIds(user.sub);
      const teamRows = await this.prisma.crmTeam.findMany({
        where: { departmentId: { in: deptIds } },
        select: { id: true },
      });
      const teamIds = teamRows.map((t) => t.id);
      const memberRows = await this.prisma.crmTeamMember.findMany({
        where: { teamId: { in: teamIds }, isActive: true },
        select: { userId: true },
      });
      const memberIds = [...new Set([user.sub, ...memberRows.map((m) => m.userId)])];
      where.userId = query.userId
        ? memberIds.includes(query.userId) ? query.userId : -1
        : { in: memberIds };
    } else {
      // Agent sees only their own logs
      where.userId = user.sub;
    }

    const [total, logs] = await Promise.all([
      this.prisma.crmAuditLog.count({ where }),
      this.prisma.crmAuditLog.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, workCode: true, role: true } },
        },
        orderBy: { createdOn: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return { total, page, limit, logs };
  }
}
