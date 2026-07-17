import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

const PAYMENT_INCLUDE = {
  paymentStructure: true,
  paymentMethod: true,
  createdBy: { select: { id: true, fullName: true } },
} as const;

@Injectable()
export class PaymentsService {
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

  private async buildLeadFilter(user: JwtUser): Promise<Record<string, unknown>> {
    if (user.role === UserRole.SuperAdmin) return { isActive: true };

    if (user.role === UserRole.Manager) {
      const deptIds = await this.managerDeptIds(user.sub);
      return { isActive: true, departmentId: { in: deptIds } };
    }

    // Agent — scope to their teams
    const teamIds = await this.agentTeamIds(user.sub);
    return { isActive: true, teamId: { in: teamIds } };
  }

  // ── Read ──────────────────────────────────────────────────────────────────────

  async findAll(user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    const leadFilter = await this.buildLeadFilter(user);
    return this.prisma.crmPayment.findMany({
      where: { lead: leadFilter },
      include: {
        ...PAYMENT_INCLUDE,
        lead: {
          select: {
            id: true,
            title: true,
            agent: { select: { id: true, fullName: true } },
            department: { select: { id: true, name: true } },
            team: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdOn: 'desc' },
    });
  }

  async findAllForLead(leadId: number, user: JwtUser) {
    // Verify access
    if (user.role !== UserRole.SuperAdmin) {
      const lead = await this.prisma.crmLead.findUnique({
        where: { id: leadId },
        select: { teamId: true, departmentId: true },
      });
      if (!lead) throw new NotFoundException('Lead not found');

      if (user.role === UserRole.Manager) {
        const deptIds = await this.managerDeptIds(user.sub);
        if (!deptIds.includes(lead.departmentId ?? -1))
          throw new ForbiddenException('No access to this lead');
      } else {
        const teamIds = await this.agentTeamIds(user.sub);
        if (!teamIds.includes(lead.teamId ?? -1))
          throw new ForbiddenException('No access to this lead');
      }
    }

    return this.prisma.crmPayment.findMany({
      where: { leadId },
      include: PAYMENT_INCLUDE,
      orderBy: { createdOn: 'desc' },
    });
  }

  // ── Write (SuperAdmin + Manager only) ────────────────────────────────────────

  async create(dto: CreatePaymentDto, user: JwtUser) {
    if (user.role === UserRole.Agent)
      throw new ForbiddenException('Agents cannot add payments');

    const payment = await this.prisma.crmPayment.create({
      data: {
        leadId: dto.leadId,
        paymentStructureId: dto.paymentStructureId,
        paymentMethodId: dto.paymentMethodId,
        amount: dto.amount,
        currency: dto.currency ?? 'USD',
        paymentDate: dto.paymentDate ? new Date(dto.paymentDate) : undefined,
        paymentMonth: dto.paymentMonth ? new Date(dto.paymentMonth) : undefined,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        isPaid: dto.isPaid ?? false,
        memo: dto.memo,
        createdById: user.sub,
      },
      include: PAYMENT_INCLUDE,
    });

    this.audit.log({
      userId: user.sub, action: 'CREATE', module: 'Payment',
      entityId: payment.id,
      entityLabel: `${dto.currency ?? 'USD'} ${dto.amount} for lead #${dto.leadId}`,
    }).catch(() => {});

    return payment;
  }

  async update(id: number, dto: UpdatePaymentDto, user: JwtUser) {
    if (user.role === UserRole.Agent)
      throw new ForbiddenException('Agents cannot edit payments');

    const data: Record<string, unknown> = {};
    if (dto.paymentStructureId !== undefined) data.paymentStructureId = dto.paymentStructureId;
    if (dto.paymentMethodId !== undefined)    data.paymentMethodId    = dto.paymentMethodId;
    if (dto.amount !== undefined)             data.amount             = dto.amount;
    if (dto.currency !== undefined)           data.currency           = dto.currency;
    if (dto.paymentDate !== undefined)        data.paymentDate        = new Date(dto.paymentDate);
    if (dto.paymentMonth !== undefined)       data.paymentMonth       = new Date(dto.paymentMonth);
    if (dto.dueDate !== undefined)            data.dueDate            = new Date(dto.dueDate);
    if (dto.isPaid !== undefined)             data.isPaid             = dto.isPaid;
    if (dto.memo !== undefined)               data.memo               = dto.memo;

    return this.prisma.crmPayment.update({ where: { id }, data, include: PAYMENT_INCLUDE });
  }

  async markPaid(id: number, user: JwtUser) {
    if (user.role === UserRole.Agent)
      throw new ForbiddenException('Agents cannot mark payments as paid');

    return this.prisma.crmPayment.update({
      where: { id },
      data: { isPaid: true, paidOn: new Date() },
      include: PAYMENT_INCLUDE,
    });
  }

  async remove(id: number, user: JwtUser) {
    if (user.role === UserRole.Agent)
      throw new ForbiddenException('Agents cannot delete payments');

    return this.prisma.crmPayment.delete({ where: { id } });
  }
}
