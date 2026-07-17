import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto, UpdateQuotationStatusDto } from './dto/update-quotation.dto';
import * as nodemailer from 'nodemailer';
import PDFDocument from 'pdfkit';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

const QUOTATION_INCLUDE = {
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
  items: { orderBy: { displayOrder: 'asc' as const } },
} as const;

@Injectable()
export class QuotationsService {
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

  // ── Auto-generate quotation number ────────────────────────────────────────────

  private async nextQuotationNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const last = await this.prisma.crmQuotation.findFirst({
      where: { quotationNumber: { startsWith: `QUO-${year}-` } },
      orderBy: { id: 'desc' },
      select: { quotationNumber: true },
    });
    let seq = 1;
    if (last) {
      const parts = last.quotationNumber.split('-');
      seq = parseInt(parts[2] ?? '0', 10) + 1;
    }
    return `QUO-${year}-${String(seq).padStart(4, '0')}`;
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

  async findByLead(leadId: number) {
    return this.prisma.crmQuotation.findMany({
      where: { leadId, isActive: true },
      include: { items: true },
      orderBy: { createdOn: 'desc' },
    });
  }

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
          { quotationNumber: { contains: query.search, mode: 'insensitive' } },
          { lead: { title: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }

    return this.prisma.crmQuotation.findMany({
      where: { AND: conditions },
      include: QUOTATION_INCLUDE,
      orderBy: { createdOn: 'desc' },
    });
  }

  async findOne(id: number, user: JwtUser) {
    const q = await this.prisma.crmQuotation.findFirst({
      where: { id, isActive: true },
      include: QUOTATION_INCLUDE,
    });
    if (!q) throw new NotFoundException(`Quotation #${id} not found`);
    await this.assertCanWriteLead(q.leadId, user);
    return q;
  }

  async create(dto: CreateQuotationDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    await this.assertCanWriteLead(dto.leadId, user);

    const quotationNumber = await this.nextQuotationNumber();
    const { subTotal, taxAmount, totalAmount } = this.computeTotals(
      dto.items,
      dto.taxPercent,
      dto.discount,
    );

    const created = await this.prisma.crmQuotation.create({
      data: {
        quotationNumber,
        leadId: dto.leadId,
        status: 'Draft',
        validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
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
      include: QUOTATION_INCLUDE,
    });

    this.audit.log({ userId: user.sub, action: 'CREATE', module: 'Quotation', entityId: created.id, entityLabel: quotationNumber }).catch(() => {});

    return created;
  }

  async update(id: number, dto: UpdateQuotationDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    const existing = await this.prisma.crmQuotation.findFirst({
      where: { id, isActive: true },
    });
    if (!existing) throw new NotFoundException(`Quotation #${id} not found`);
    if (existing.status !== 'Draft') {
      throw new BadRequestException('Only Draft quotations can be edited');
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
      await this.prisma.crmQuotationItem.deleteMany({ where: { quotationId: id } });
    }

    return this.prisma.crmQuotation.update({
      where: { id },
      data: {
        validUntil: dto.validUntil !== undefined ? (dto.validUntil ? new Date(dto.validUntil) : null) : undefined,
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
      include: QUOTATION_INCLUDE,
    });
  }

  async updateStatus(id: number, dto: UpdateQuotationStatusDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot change quotation status');

    const existing = await this.prisma.crmQuotation.findFirst({
      where: { id, isActive: true },
    });
    if (!existing) throw new NotFoundException(`Quotation #${id} not found`);
    await this.assertCanWriteLead(existing.leadId, user);

    const allowed = ['Accepted', 'Rejected', 'Expired', 'Cancelled'];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(`Status must be one of: ${allowed.join(', ')}`);
    }

    const updated = await this.prisma.crmQuotation.update({
      where: { id },
      data: { status: dto.status },
      include: QUOTATION_INCLUDE,
    });

    this.audit.log({
      userId: user.sub, action: 'STATUS_CHANGE', module: 'Quotation',
      entityId: id, entityLabel: existing.quotationNumber,
      meta: { from: existing.status, to: dto.status },
    }).catch(() => {});

    return updated;
  }

  async remove(id: number, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot delete quotations');

    const existing = await this.prisma.crmQuotation.findFirst({
      where: { id, isActive: true },
    });
    if (!existing) throw new NotFoundException(`Quotation #${id} not found`);
    if (existing.status !== 'Draft') {
      throw new BadRequestException('Only Draft quotations can be deleted');
    }
    await this.assertCanWriteLead(existing.leadId, user);

    return this.prisma.crmQuotation.update({
      where: { id },
      data: { isActive: false },
    });
  }

  // ── PDF generation ────────────────────────────────────────────────────────────

  private generatePdf(q: {
    quotationNumber: string;
    lead: { title: string; clientName: string | null; companyName: string | null; clientEmail: string | null };
    currency: string;
    validUntil: Date | null;
    subTotal: { toString(): string };
    taxPercent: { toString(): string } | null;
    taxAmount: { toString(): string };
    discount: { toString(): string };
    totalAmount: { toString(): string };
    notes: string | null;
    termsConditions: string | null;
    createdOn: Date;
    items: Array<{ description: string; quantity: { toString(): string }; unitPrice: { toString(): string }; amount: { toString(): string } }>;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const currency = q.currency;
      const fmt = (n: string | number) => `${currency} ${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      // Header
      doc.fontSize(20).fillColor('#111').text('EliteTechlogix', 50, 50);
      doc.fontSize(10).fillColor('#555').text('Quotation', 50, 75);
      doc.fontSize(14).fillColor('#111').text(q.quotationNumber, 400, 50, { align: 'right' });
      doc.fontSize(9).fillColor('#555')
        .text(`Date: ${q.createdOn.toLocaleDateString('en-US')}`, 400, 70, { align: 'right' });
      if (q.validUntil) {
        doc.text(`Valid Until: ${q.validUntil.toLocaleDateString('en-US')}`, 400, 82, { align: 'right' });
      }

      doc.moveTo(50, 110).lineTo(545, 110).strokeColor('#e2e8f0').stroke();

      // Bill To
      doc.fontSize(9).fillColor('#888').text('BILL TO', 50, 125);
      doc.fontSize(11).fillColor('#111').text(q.lead.companyName ?? q.lead.clientName ?? q.lead.title, 50, 138);
      if (q.lead.clientName && q.lead.companyName) {
        doc.fontSize(9).fillColor('#555').text(q.lead.clientName, 50, 152);
      }
      if (q.lead.clientEmail) {
        doc.fontSize(9).fillColor('#555').text(q.lead.clientEmail, 50, 163);
      }

      // Items table header
      const tableTop = 200;
      doc.fillColor('#f8fafc').rect(50, tableTop, 495, 20).fill();
      doc.fontSize(9).fillColor('#555')
        .text('Description', 55, tableTop + 5)
        .text('Qty', 330, tableTop + 5, { width: 60, align: 'right' })
        .text('Unit Price', 395, tableTop + 5, { width: 70, align: 'right' })
        .text('Amount', 468, tableTop + 5, { width: 72, align: 'right' });

      let y = tableTop + 26;
      for (const item of q.items) {
        doc.fontSize(9).fillColor('#111')
          .text(item.description, 55, y, { width: 265 })
          .text(item.quantity.toString(), 330, y, { width: 60, align: 'right' })
          .text(fmt(item.unitPrice.toString()), 395, y, { width: 70, align: 'right' })
          .text(fmt(item.amount.toString()), 468, y, { width: 72, align: 'right' });
        y += 20;
        doc.moveTo(50, y - 2).lineTo(545, y - 2).strokeColor('#f1f5f9').stroke();
      }

      // Totals
      y += 10;
      doc.fontSize(9).fillColor('#555')
        .text('Subtotal', 395, y, { width: 70, align: 'right' })
        .text(fmt(q.subTotal.toString()), 468, y, { width: 72, align: 'right' });
      y += 16;

      if (q.taxPercent) {
        doc.text(`Tax (${q.taxPercent}%)`, 395, y, { width: 70, align: 'right' })
          .text(fmt(q.taxAmount.toString()), 468, y, { width: 72, align: 'right' });
        y += 16;
      }

      const disc = Number(q.discount);
      if (disc > 0) {
        doc.text('Discount', 395, y, { width: 70, align: 'right' })
          .fillColor('#dc2626')
          .text(`-${fmt(q.discount.toString())}`, 468, y, { width: 72, align: 'right' });
        doc.fillColor('#555');
        y += 16;
      }

      doc.moveTo(395, y).lineTo(545, y).strokeColor('#cbd5e1').stroke();
      y += 6;
      doc.fontSize(11).fillColor('#111')
        .text('Total', 395, y, { width: 70, align: 'right' })
        .text(fmt(q.totalAmount.toString()), 468, y, { width: 72, align: 'right' });

      // Notes & Terms
      if (q.notes) {
        y += 40;
        doc.fontSize(9).fillColor('#888').text('Notes', 50, y);
        doc.fontSize(9).fillColor('#555').text(q.notes, 50, y + 12, { width: 495 });
      }

      if (q.termsConditions) {
        y += 60;
        doc.fontSize(9).fillColor('#888').text('Terms & Conditions', 50, y);
        doc.fontSize(8).fillColor('#555').text(q.termsConditions, 50, y + 12, { width: 495 });
      }

      doc.end();
    });
  }

  // ── Send quotation ────────────────────────────────────────────────────────────

  async send(id: number, user: JwtUser) {
    const q = await this.prisma.crmQuotation.findFirst({
      where: { id, isActive: true },
      include: {
        ...QUOTATION_INCLUDE,
        items: { orderBy: { displayOrder: 'asc' } },
      },
    });
    if (!q) throw new NotFoundException(`Quotation #${id} not found`);
    if (q.status !== 'Draft') throw new BadRequestException('Only Draft quotations can be sent');
    await this.assertCanWriteLead(q.leadId, user);

    const clientEmail = q.lead.clientEmail;
    if (!clientEmail) throw new BadRequestException('Lead has no client email to send to');

    const pdfBuffer = await this.generatePdf(q as any);

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM ?? 'noreply@elitetechlogix.com',
      to: clientEmail,
      subject: `Quotation ${q.quotationNumber} from EliteTechlogix`,
      text: `Dear ${q.lead.clientName ?? 'Client'},\n\nPlease find attached your quotation ${q.quotationNumber}.\n\nTotal: ${q.currency} ${Number(q.totalAmount).toLocaleString()}\n\nBest regards,\nEliteTechlogix`,
      attachments: [
        {
          filename: `${q.quotationNumber}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ],
    });

    // Log the email
    await this.prisma.crmEmailLog.create({
      data: {
        toEmail: clientEmail,
        toName: q.lead.clientName ?? undefined,
        subject: `Quotation ${q.quotationNumber} from EliteTechlogix`,
        isSent: true,
        sentOn: new Date(),
      },
    });

    const sent = await this.prisma.crmQuotation.update({
      where: { id },
      data: { status: 'Sent', sentOn: new Date() },
      include: QUOTATION_INCLUDE,
    });

    this.audit.log({ userId: user.sub, action: 'SEND', module: 'Quotation', entityId: id, entityLabel: sent.quotationNumber }).catch(() => {});

    return sent;
  }
}
