import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateSalesTargetDto } from './dto/create-sales-target.dto';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

@Injectable()
export class SalesTargetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogsService,
  ) {}

  // ── Helpers ──────────────────────────────────────────────────────────────────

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

  /** Returns all userIds that are members of the manager's dept teams */
  private async managerScopedUserIds(userId: number): Promise<number[]> {
    const deptIds = await this.managerDeptIds(userId);
    const teamRows = await this.prisma.crmTeam.findMany({
      where: { departmentId: { in: deptIds } },
      select: { id: true },
    });
    const teamIds = teamRows.map((t) => t.id);
    const memberRows = await this.prisma.crmTeamMember.findMany({
      where: { teamId: { in: teamIds }, isActive: true },
      select: { userId: true },
    });
    return [...new Set(memberRows.map((m) => m.userId))];
  }

  /** Returns all team IDs in the manager's departments */
  private async managerScopedTeamIds(userId: number): Promise<number[]> {
    const deptIds = await this.managerDeptIds(userId);
    const teamRows = await this.prisma.crmTeam.findMany({
      where: { departmentId: { in: deptIds } },
      select: { id: true },
    });
    return teamRows.map((t) => t.id);
  }

  // ── Read ──────────────────────────────────────────────────────────────────────

  async findAll(
    user: JwtUser,
    query: { userId?: number; teamId?: number; month?: string; currency?: string },
  ) {
    const where: any = {};

    if (query.month) where.targetMonth = new Date(query.month);
    if (query.currency) where.currency = query.currency;

    if (user.role === UserRole.SuperAdmin) {
      if (query.userId) where.userId = query.userId;
      if (query.teamId) where.teamId = query.teamId;
    } else if (user.role === UserRole.Manager) {
      const memberIds = await this.managerScopedUserIds(user.sub);
      const teamIds = await this.managerScopedTeamIds(user.sub);
      if (query.userId && memberIds.includes(query.userId)) {
        where.userId = query.userId;
      } else if (query.teamId && teamIds.includes(query.teamId)) {
        where.teamId = query.teamId;
      } else {
        where.OR = [
          { userId: { in: memberIds } },
          { teamId: { in: teamIds } },
        ];
      }
    } else {
      // Agent: see own user targets + team targets for their teams
      const agentTeamIds = await this.agentTeamIds(user.sub);
      where.OR = [
        { userId: user.sub },
        { teamId: { in: agentTeamIds } },
      ];
    }

    const targets = await this.prisma.crmSalesTarget.findMany({
      where,
      include: {
        user: { select: { id: true, fullName: true, workCode: true } },
        team: { select: { id: true, name: true } },
        setBy: { select: { id: true, fullName: true } },
      },
      orderBy: [{ targetMonth: 'desc' }, { createdOn: 'desc' }],
    });

    // Attach achieved amount
    return Promise.all(
      targets.map(async (t) => {
        const monthStart = new Date(t.targetMonth);
        const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);

        let achievedAmount = 0;
        if (t.userId) {
          const result = await this.prisma.crmPayment.aggregate({
            _sum: { amount: true },
            where: {
              isPaid: true,
              currency: t.currency,
              lead: { agentId: t.userId },
              OR: [
                { paymentMonth: { gte: monthStart, lt: monthEnd } },
                { paymentMonth: null, paidOn: { gte: monthStart, lt: monthEnd } },
              ],
            },
          });
          achievedAmount = Number(result._sum.amount ?? 0);
        } else if (t.teamId) {
          // Sum payments for all agents in the team
          const teamMembers = await this.prisma.crmTeamMember.findMany({
            where: { teamId: t.teamId, isActive: true },
            select: { userId: true },
          });
          const teamUserIds = teamMembers.map((m) => m.userId);
          const result = await this.prisma.crmPayment.aggregate({
            _sum: { amount: true },
            where: {
              isPaid: true,
              currency: t.currency,
              lead: { agentId: { in: teamUserIds } },
              OR: [
                { paymentMonth: { gte: monthStart, lt: monthEnd } },
                { paymentMonth: null, paidOn: { gte: monthStart, lt: monthEnd } },
              ],
            },
          });
          achievedAmount = Number(result._sum.amount ?? 0);
        }

        return { ...t, achievedAmount };
      }),
    );
  }

  // ── Write ──────────────────────────────────────────────────────────────────────

  async create(dto: CreateSalesTargetDto, user: JwtUser) {
    if (user.role === UserRole.Agent)
      throw new ForbiddenException('Agents cannot set sales targets');

    // Validate: at least one of userId or teamId must be provided
    if (!dto.userId && !dto.teamId) {
      throw new BadRequestException('Either userId or teamId must be provided');
    }

    if (user.role === UserRole.Manager) {
      if (dto.userId) {
        const memberIds = await this.managerScopedUserIds(user.sub);
        if (!memberIds.includes(dto.userId))
          throw new ForbiddenException('Cannot set target for a user outside your departments');
      }
      if (dto.teamId) {
        const teamIds = await this.managerScopedTeamIds(user.sub);
        if (!teamIds.includes(dto.teamId))
          throw new ForbiddenException('Cannot set target for a team outside your departments');
      }
    }

    const targetMonth = new Date(dto.targetMonth);

    const target = await this.prisma.crmSalesTarget.create({
      data: {
        userId: dto.userId ?? null,
        teamId: dto.teamId ?? null,
        targetMonth,
        targetAmount: dto.targetAmount,
        currency: dto.currency ?? 'USD',
        notes: dto.notes,
        setById: user.sub,
      },
      include: {
        user: { select: { id: true, fullName: true, workCode: true } },
        team: { select: { id: true, name: true } },
        setBy: { select: { id: true, fullName: true } },
      },
    });

    const label = dto.userId
      ? `Target for user #${dto.userId} — ${dto.targetMonth}`
      : `Target for team #${dto.teamId} — ${dto.targetMonth}`;

    this.audit.log({
      userId: user.sub,
      action: 'CREATE',
      module: 'SalesTarget',
      entityId: target.id,
      entityLabel: label,
    }).catch(() => {});

    return target;
  }

  async remove(id: number, user: JwtUser) {
    if (user.role === UserRole.Agent)
      throw new ForbiddenException('Agents cannot delete sales targets');

    const target = await this.prisma.crmSalesTarget.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('Sales target not found');

    if (user.role === UserRole.Manager) {
      if (target.userId) {
        const memberIds = await this.managerScopedUserIds(user.sub);
        if (!memberIds.includes(target.userId))
          throw new ForbiddenException('Cannot delete a target outside your departments');
      } else if (target.teamId) {
        const teamIds = await this.managerScopedTeamIds(user.sub);
        if (!teamIds.includes(target.teamId))
          throw new ForbiddenException('Cannot delete a target outside your departments');
      }
    }

    return this.prisma.crmSalesTarget.delete({ where: { id } });
  }
}
