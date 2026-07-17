import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto, UpdateInvoiceStatusDto } from './dto/update-invoice.dto';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

const INVOICE_INCLUDE = {
  lead: {
    select: {
      id: true,
      title: true,
      clientName: true,
      companyName: true,
      clientEmail: true,
      pipelineStage: { select: { id: true, name: true, bgColor: true } },
      agent: { select: { id: true, fullName: true, workCode: true } },
      department: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
    },
  },
  createdBy: { select: { id: true, fullName: true } },
  items: { orderBy: { displayOrder: 'asc' as const }, include: { service: { select: { id: true, name: true } } } },
} as const;

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogsService,
  ) {}

  // ── Role-scope helpers ────────────────────────────────────────────────────────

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

  private async assertCanWriteLead(leadId: number, user: JwtUser): Promise<void> {
    if (user.role === UserRole.SuperAdmin) return;

    const lead = await this.prisma.crmLead.findUnique({
      where: { id: leadId },
      select: { departmentId: true, teamId: true },
    });
    if (!lead) throw new NotFoundException('Lead not found');

    if (user.role === UserRole.Manager) {
      const deptIds = await this.managerDeptIds(user.sub);
      if (!deptIds.includes(lead.departmentId ?? -1)) throw new ForbiddenException('Access denied');
      return;
    }

    const teamIds = await this.agentTeamIds(user.sub);
    if (!teamIds.includes(lead.teamId ?? -1)) throw new ForbiddenException('Access denied');
  }

  // ── Auto-generate invoice number ──────────────────────────────────────────────

  private async nextInvoiceNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const last = await this.prisma.crmInvoice.findFirst({
      where: { invoiceNumber: { startsWith: `INV-${year}-` } },
      orderBy: { id: 'desc' },
      select: { invoiceNumber: true },
    });
    let seq = 1;
    if (last) {
      const parts = last.invoiceNumber.split('-');
      seq = parseInt(parts[2] ?? '0', 10) + 1;
    }
    return `INV-${year}-${String(seq).padStart(4, '0')}`;
  }

  // ── Compute totals from items ─────────────────────────────────────────────────

  private computeTotals(
    items: { quantity: number; unitPrice: number }[],
    taxPercent?: number,
    discount?: number,
  ) {
    const subTotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const taxAmount = taxPercent ? (subTotal * taxPercent) / 100 : 0;
    const disc = discount ?? 0;
    const totalAmount = subTotal + taxAmount - disc;
    return { subTotal, taxAmount, totalAmount };
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────────

  async findAll(user: JwtUser, query: { leadId?: number; status?: string; currency?: string; search?: string }) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    const leadFilter = await this.buildLeadFilter(user);

    const conditions: any[] = [
      { isActive: true },
      { lead: leadFilter },
    ];
    if (query.leadId) conditions.push({ leadId: query.leadId });
    if (query.status) conditions.push({ status: query.status });
    if (query.currency) conditions.push({ currency: query.currency });
    if (query.search) {
      conditions.push({
        OR: [
          { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
          { lead: { title: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }

    return this.prisma.crmInvoice.findMany({
      where: { AND: conditions },
      include: INVOICE_INCLUDE,
      orderBy: { createdOn: 'desc' },
    });
  }

  async findOne(id: number, user: JwtUser) {
    const inv = await this.prisma.crmInvoice.findFirst({
      where: { id, isActive: true },
      include: INVOICE_INCLUDE,
    });
    if (!inv) throw new NotFoundException(`Invoice #${id} not found`);
    await this.assertCanWriteLead(inv.leadId, user);
    return inv;
  }

  async create(dto: CreateInvoiceDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    await this.assertCanWriteLead(dto.leadId, user);

    const invoiceNumber = await this.nextInvoiceNumber();
    const { subTotal, taxAmount, totalAmount } = this.computeTotals(
      dto.items,
      dto.taxPercent,
      dto.discount,
    );

    const created = await this.prisma.crmInvoice.create({
      data: {
        invoiceNumber,
        leadId: dto.leadId,
        quotationId: dto.quotationId ?? null,
        status: 'Draft',
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        currency: dto.currency,
        subTotal,
        taxPercent: dto.taxPercent ?? null,
        taxAmount,
        discount: dto.discount ?? 0,
        totalAmount,
        notes: dto.notes ?? null,
        termsConditions: dto.termsConditions ?? null,
        createdById: user.sub,
        items: {
          create: dto.items.map((item, idx) => ({
            description: item.description,
            serviceId: item.serviceId ?? null,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            amount: item.quantity * item.unitPrice,
            displayOrder: item.displayOrder ?? idx,
          })),
        },
      },
      include: INVOICE_INCLUDE,
    });

    this.audit.log({ userId: user.sub, action: 'CREATE', module: 'Invoice', entityId: created.id, entityLabel: invoiceNumber }).catch(() => {});

    return created;
  }

  async update(id: number, dto: UpdateInvoiceDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    const existing = await this.prisma.crmInvoice.findFirst({
      where: { id, isActive: true },
    });
    if (!existing) throw new NotFoundException(`Invoice #${id} not found`);
    if (existing.status !== 'Draft') {
      throw new BadRequestException('Only Draft invoices can be edited');
    }
    await this.assertCanWriteLead(existing.leadId, user);

    const newItems = dto.items;
    let subTotal = Number(existing.subTotal);
    let taxAmount = Number(existing.taxAmount);
    let totalAmount = Number(existing.totalAmount);

    if (newItems) {
      const totals = this.computeTotals(
        newItems,
        dto.taxPercent ?? (existing.taxPercent ? Number(existing.taxPercent) : undefined),
        dto.discount ?? Number(existing.discount),
      );
      subTotal = totals.subTotal;
      taxAmount = totals.taxAmount;
      totalAmount = totals.totalAmount;
    }

    // Replace items if provided
    if (newItems) {
      await this.prisma.crmInvoiceItem.deleteMany({ where: { invoiceId: id } });
    }

    return this.prisma.crmInvoice.update({
      where: { id },
      data: {
        dueDate: dto.dueDate !== undefined ? (dto.dueDate ? new Date(dto.dueDate) : null) : undefined,
        currency: dto.currency,
        taxPercent: dto.taxPercent ?? undefined,
        discount: dto.discount ?? undefined,
        notes: dto.notes,
        termsConditions: dto.termsConditions,
        subTotal,
        taxAmount,
        totalAmount,
        ...(newItems
          ? {
              items: {
                create: newItems.map((item, idx) => ({
                  description: item.description,
                  serviceId: item.serviceId ?? null,
                  quantity: item.quantity,
                  unitPrice: item.unitPrice,
                  amount: item.quantity * item.unitPrice,
                  displayOrder: item.displayOrder ?? idx,
                })),
              },
            }
          : {}),
      },
      include: INVOICE_INCLUDE,
    });
  }

  async updateStatus(id: number, dto: UpdateInvoiceStatusDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot change invoice status');

    const existing = await this.prisma.crmInvoice.findFirst({
      where: { id, isActive: true },
    });
    if (!existing) throw new NotFoundException(`Invoice #${id} not found`);
    await this.assertCanWriteLead(existing.leadId, user);

    const allowed = ['Sent', 'Paid', 'Overdue', 'Cancelled'];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(`Status must be one of: ${allowed.join(', ')}`);
    }

    const updated = await this.prisma.crmInvoice.update({
      where: { id },
      data: { status: dto.status },
      include: INVOICE_INCLUDE,
    });

    this.audit.log({
      userId: user.sub, action: 'STATUS_CHANGE', module: 'Invoice',
      entityId: id, entityLabel: existing.invoiceNumber,
      meta: { from: existing.status, to: dto.status },
    }).catch(() => {});

    return updated;
  }

  async remove(id: number, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot delete invoices');

    const existing = await this.prisma.crmInvoice.findFirst({
      where: { id, isActive: true },
    });
    if (!existing) throw new NotFoundException(`Invoice #${id} not found`);
    if (existing.status !== 'Draft') {
      throw new BadRequestException('Only Draft invoices can be deleted');
    }
    await this.assertCanWriteLead(existing.leadId, user);

    this.audit.log({ userId: user.sub, action: 'DELETE', module: 'Invoice', entityId: id, entityLabel: existing.invoiceNumber }).catch(() => {});

    return this.prisma.crmInvoice.update({
      where: { id },
      data: { isActive: false },
    });
  }

  // ── Send invoice ──────────────────────────────────────────────────────────────

  async send(id: number, user: JwtUser) {
    const inv = await this.prisma.crmInvoice.findFirst({
      where: { id, isActive: true },
      include: INVOICE_INCLUDE,
    });
    if (!inv) throw new NotFoundException(`Invoice #${id} not found`);
    if (inv.status !== 'Draft') throw new BadRequestException('Only Draft invoices can be sent');
    await this.assertCanWriteLead(inv.leadId, user);

    const sent = await this.prisma.crmInvoice.update({
      where: { id },
      data: { status: 'Sent', sentOn: new Date() },
      include: INVOICE_INCLUDE,
    });

    this.audit.log({ userId: user.sub, action: 'SEND', module: 'Invoice', entityId: id, entityLabel: inv.invoiceNumber }).catch(() => {});

    return sent;
  }

  // ── Get quotations for a lead ─────────────────────────────────────────────────

  async getLeadQuotations(leadId: number) {
    return this.prisma.crmQuotation.findMany({
      where: { leadId, isActive: true },
      include: {
        items: { orderBy: { displayOrder: 'asc' } },
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdOn: 'desc' },
    });
  }

  // ── Mark paid ─────────────────────────────────────────────────────────────────

  async markPaid(id: number, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot mark invoices as paid');

    const existing = await this.prisma.crmInvoice.findFirst({
      where: { id, isActive: true },
    });
    if (!existing) throw new NotFoundException(`Invoice #${id} not found`);
    await this.assertCanWriteLead(existing.leadId, user);

    const updated = await this.prisma.crmInvoice.update({
      where: { id },
      data: { status: 'Paid', paidOn: new Date() },
      include: INVOICE_INCLUDE,
    });

    this.audit.log({
      userId: user.sub, action: 'STATUS_CHANGE', module: 'Invoice',
      entityId: id, entityLabel: existing.invoiceNumber,
      meta: { from: existing.status, to: 'Paid' },
    }).catch(() => {});

    return updated;
  }
}
