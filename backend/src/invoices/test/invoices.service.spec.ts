import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InvoicesService } from '../invoices.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

const DRAFT_INVOICE = {
  id: 1,
  leadId: 10,
  status: 'Draft',
  invoiceNumber: 'INV-2026-0001',
  subTotal: 1000,
  taxAmount: 0,
  totalAmount: 1000,
  discount: 0,
  taxPercent: null,
};

function buildPrisma() {
  return {
    crmTeamMember:        { findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmLead:              { findUnique: jest.fn().mockResolvedValue({ departmentId: 2, teamId: 5 }) },
    crmInvoice: {
      findMany:  jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create:    jest.fn().mockResolvedValue({ id: 1, invoiceNumber: 'INV-2026-0001' }),
      update:    jest.fn().mockResolvedValue({ id: 1, status: 'Paid' }),
    },
    crmInvoiceItem: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
    crmQuotation: {
      findMany: jest.fn().mockResolvedValue([
        { id: 5, leadId: 10, quotationNumber: 'QUO-2026-0001', totalAmount: 1000, items: [] },
      ]),
    },
    crmEmailLog: { create: jest.fn().mockResolvedValue({ id: 1 }) },
  };
}

const mockAudit = { log: jest.fn().mockReturnValue(Promise.resolve()) };

describe('InvoicesService', () => {
  let service: InvoicesService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get(InvoicesService);
  });

  // ── Requirement 3: Agent FULLY BLOCKED from Finance ───────────────────────────

  describe('findAll — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.findAll(AGT, {})).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can list invoices', async () => {
      await expect(service.findAll(SA, {})).resolves.toEqual([]);
    });

    it('Manager can list invoices', async () => {
      await expect(service.findAll(MGR, {})).resolves.toEqual([]);
    });
  });

  describe('create — Agent blocked (req 3)', () => {
    const dto = {
      leadId: 10,
      currency: 'USD',
      items: [{ description: 'Service', quantity: 1, unitPrice: 1000, displayOrder: 0 }],
    } as any;

    it('throws ForbiddenException for Agent', async () => {
      await expect(service.create(dto, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can create an invoice', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(null); // nextInvoiceNumber
      await expect(service.create(dto, SA)).resolves.toMatchObject({ invoiceNumber: 'INV-2026-0001' });
    });

    it('Manager can create an invoice for their lead', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(null);
      await expect(service.create(dto, MGR)).resolves.toBeDefined();
    });

    it('links quotationId when provided (req 18)', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(null);
      await service.create({ ...dto, quotationId: 5 }, SA);
      const createCall = (prisma.crmInvoice.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.quotationId).toBe(5);
    });

    it('leaves quotationId null when not provided', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(null);
      await service.create(dto, SA);
      const createCall = (prisma.crmInvoice.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.quotationId).toBeNull();
    });
  });

  describe('update — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(DRAFT_INVOICE);
      await expect(service.update(1, {}, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('cannot edit a non-Draft invoice', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue({ ...DRAFT_INVOICE, status: 'Sent' });
      await expect(service.update(1, {}, SA)).rejects.toThrow(BadRequestException);
    });

    it('SuperAdmin can edit a Draft invoice', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(DRAFT_INVOICE);
      prisma.crmInvoice.update = jest.fn().mockResolvedValue({ id: 1 });
      await expect(service.update(1, {}, SA)).resolves.toBeDefined();
    });
  });

  describe('updateStatus — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.updateStatus(1, { status: 'Sent' }, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can mark as Sent', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(DRAFT_INVOICE);
      prisma.crmInvoice.update = jest.fn().mockResolvedValue({ id: 1, status: 'Sent' });
      await expect(service.updateStatus(1, { status: 'Sent' }, SA)).resolves.toMatchObject({ status: 'Sent' });
    });

    it('rejects invalid status', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(DRAFT_INVOICE);
      await expect(service.updateStatus(1, { status: 'BOGUS' }, SA)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.remove(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can soft-delete a Draft invoice', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(DRAFT_INVOICE);
      prisma.crmInvoice.update = jest.fn().mockResolvedValue({ id: 1, isActive: false });
      await service.remove(1, SA);
      expect(prisma.crmInvoice.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { isActive: false } }),
      );
    });

    it('cannot delete a non-Draft invoice', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue({ ...DRAFT_INVOICE, status: 'Paid' });
      await expect(service.remove(1, SA)).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when invoice does not exist', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(null);
      await expect(service.remove(99, SA)).rejects.toThrow(NotFoundException);
    });
  });

  describe('markPaid — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.markPaid(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can mark invoice as paid', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(DRAFT_INVOICE);
      prisma.crmInvoice.update = jest.fn().mockResolvedValue({ id: 1, status: 'Paid' });
      await expect(service.markPaid(1, SA)).resolves.toMatchObject({ status: 'Paid' });
    });

    it('Manager can mark invoice as paid', async () => {
      prisma.crmInvoice.findFirst = jest.fn().mockResolvedValue(DRAFT_INVOICE);
      prisma.crmInvoice.update = jest.fn().mockResolvedValue({ id: 1, status: 'Paid' });
      await expect(service.markPaid(1, MGR)).resolves.toMatchObject({ status: 'Paid' });
    });
  });

  // ── Requirement 18: Invoice creation shows linked quotation ───────────────────

  describe('getLeadQuotations — shows quotations when creating invoice (req 18)', () => {
    it('returns quotations for a lead', async () => {
      const result = await service.getLeadQuotations(10);
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ leadId: 10, quotationNumber: 'QUO-2026-0001' });
    });

    it('calls crmQuotation.findMany filtered by leadId and isActive', async () => {
      await service.getLeadQuotations(10);
      expect(prisma.crmQuotation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ leadId: 10, isActive: true }) }),
      );
    });

    it('returns empty array when no quotations exist for lead', async () => {
      prisma.crmQuotation.findMany = jest.fn().mockResolvedValue([]);
      const result = await service.getLeadQuotations(99);
      expect(result).toEqual([]);
    });
  });

  // ── Requirement 2: Manager has FULL access ─────────────────────────────────────

  describe('Manager role-scoped access (req 2)', () => {
    it('findAll scopes to Manager departments', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmInvoice.findMany as jest.Mock).mock.calls[0][0];
      const leadFilter = call.where.AND.find((c: any) => c.lead);
      expect(leadFilter.lead.departmentId).toBeDefined();
    });
  });
});
