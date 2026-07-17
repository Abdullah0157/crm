import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateCommissionDto } from './dto/create-commission.dto';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

const COMMISSION_INCLUDE = {
  user: { select: { id: true, fullName: true, workCode: true } },
  payment: {
    include: {
      lead: { select: { id: true, title: true } },
    },
  },
  setBy: { select: { id: true, fullName: true } },
} as const;

@Injectable()
export class CommissionsService {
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

  // ── Read ──────────────────────────────────────────────────────────────────────

  async findAll(
    user: JwtUser,
    query: { userId?: number; fromDate?: string; toDate?: string },
  ) {
    const where: any = {};

    if (query.fromDate || query.toDate) {
      where.createdOn = {};
      if (query.fromDate) where.createdOn.gte = new Date(query.fromDate);
      if (query.toDate) {
        const to = new Date(query.toDate);
        to.setHours(23, 59, 59, 999);
        where.createdOn.lte = to;
      }
    }

    if (user.role === UserRole.SuperAdmin) {
      if (query.userId) where.userId = query.userId;
    } else if (user.role === UserRole.Manager) {
      const memberIds = await this.managerScopedUserIds(user.sub);
      where.userId = query.userId && memberIds.includes(query.userId)
        ? query.userId
        : { in: memberIds };
    } else {
      // Agent: only their own
      where.userId = user.sub;
    }

    return this.prisma.crmCommission.findMany({
      where,
      include: COMMISSION_INCLUDE,
      orderBy: { createdOn: 'desc' },
    });
  }

  // ── Write ──────────────────────────────────────────────────────────────────────

  async create(dto: CreateCommissionDto, user: JwtUser) {
    if (user.role === UserRole.Agent)
      throw new ForbiddenException('Agents cannot create commissions');

    if (user.role === UserRole.Manager) {
      const memberIds = await this.managerScopedUserIds(user.sub);
      if (!memberIds.includes(dto.userId))
        throw new ForbiddenException('Cannot create commission for a user outside your departments');
    }

    // Fetch payment to get amount and currency
    const payment = await this.prisma.crmPayment.findUnique({
      where: { id: dto.paymentId },
      select: { id: true, amount: true, currency: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');

    const amount = Number(payment.amount) * (dto.rate / 100);

    const commission = await this.prisma.crmCommission.create({
      data: {
        userId: dto.userId,
        paymentId: dto.paymentId,
        rate: dto.rate,
        amount,
        currency: payment.currency,
        notes: dto.notes,
        setById: user.sub,
      },
      include: COMMISSION_INCLUDE,
    });

    this.audit.log({
      userId: user.sub,
      action: 'CREATE',
      module: 'Commission',
      entityId: commission.id,
      entityLabel: `${dto.rate}% commission for user #${dto.userId} on payment #${dto.paymentId}`,
    }).catch(() => {});

    return commission;
  }

  async remove(id: number, user: JwtUser) {
    if (user.role === UserRole.Agent)
      throw new ForbiddenException('Agents cannot delete commissions');

    const commission = await this.prisma.crmCommission.findUnique({ where: { id } });
    if (!commission) throw new NotFoundException('Commission not found');

    if (user.role === UserRole.Manager) {
      const memberIds = await this.managerScopedUserIds(user.sub);
      if (!memberIds.includes(commission.userId))
        throw new ForbiddenException('Cannot delete a commission outside your departments');
    }

    return this.prisma.crmCommission.delete({ where: { id } });
  }
}
