import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { QuotationsService } from '../quotations.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

const DRAFT_QUOTATION = {
  id: 1,
  leadId: 10,
  status: 'Draft',
  quotationNumber: 'QUO-2026-0001',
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
    crmQuotation: {
      findMany:  jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create:    jest.fn().mockResolvedValue({ id: 1, quotationNumber: 'QUO-2026-0001' }),
      update:    jest.fn().mockResolvedValue({ id: 1 }),
    },
    crmQuotationItem: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
  };
}

const mockAudit = { log: jest.fn().mockReturnValue(Promise.resolve()) };

describe('QuotationsService', () => {
  let service: QuotationsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuotationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get(QuotationsService);
  });

  // ── Requirement 3: Agent FULLY BLOCKED from Finance ───────────────────────────

  describe('findAll — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.findAll(AGT, {})).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can list quotations', async () => {
      await expect(service.findAll(SA, {})).resolves.toEqual([]);
    });

    it('Manager can list quotations', async () => {
      await expect(service.findAll(MGR, {})).resolves.toEqual([]);
    });
  });

  describe('create — Agent blocked (req 3)', () => {
    const dto = {
      leadId: 10,
      currency: 'USD',
      items: [{ description: 'Item 1', quantity: 2, unitPrice: 500, displayOrder: 0 }],
    } as any;

    it('throws ForbiddenException for Agent', async () => {
      await expect(service.create(dto, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can create a quotation', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(null); // nextQuotationNumber
      await expect(service.create(dto, SA)).resolves.toMatchObject({ quotationNumber: 'QUO-2026-0001' });
    });

    it('Manager can create a quotation for their lead', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(null);
      await expect(service.create(dto, MGR)).resolves.toBeDefined();
    });
  });

  describe('update — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(DRAFT_QUOTATION);
      await expect(service.update(1, {}, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can update a Draft quotation', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(DRAFT_QUOTATION);
      prisma.crmQuotation.update = jest.fn().mockResolvedValue({ id: 1 });
      await expect(service.update(1, {}, SA)).resolves.toBeDefined();
    });

    it('cannot update a non-Draft quotation', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue({ ...DRAFT_QUOTATION, status: 'Sent' });
      await expect(service.update(1, {}, SA)).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateStatus — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.updateStatus(1, { status: 'Accepted' }, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can accept a quotation', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(DRAFT_QUOTATION);
      prisma.crmQuotation.update = jest.fn().mockResolvedValue({ id: 1, status: 'Accepted' });
      await expect(service.updateStatus(1, { status: 'Accepted' }, SA)).resolves.toMatchObject({ status: 'Accepted' });
    });

    it('rejects invalid status values', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(DRAFT_QUOTATION);
      await expect(service.updateStatus(1, { status: 'INVALID' }, SA)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove — Agent blocked (req 3)', () => {
    it('throws ForbiddenException for Agent', async () => {
      await expect(service.remove(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can delete a Draft quotation', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(DRAFT_QUOTATION);
      prisma.crmQuotation.update = jest.fn().mockResolvedValue({ id: 1, isActive: false });
      await service.remove(1, SA);
      expect(prisma.crmQuotation.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { isActive: false } }),
      );
    });

    it('cannot delete a non-Draft quotation', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue({ ...DRAFT_QUOTATION, status: 'Sent' });
      await expect(service.remove(1, SA)).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when quotation does not exist', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(null);
      await expect(service.remove(99, SA)).rejects.toThrow(NotFoundException);
    });
  });

  // ── Requirement 2: Manager has FULL access ─────────────────────────────────────

  describe('Manager role-scoped access (req 2)', () => {
    it('findAll scopes to Manager departments', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmQuotation.findMany as jest.Mock).mock.calls[0][0];
      const leadFilter = call.where.AND.find((c: any) => c.lead);
      expect(leadFilter.lead.departmentId).toBeDefined();
    });
  });

  // ── Quotation total computation ────────────────────────────────────────────────

  describe('create — total computation', () => {
    it('calculates subTotal correctly from items', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(null);
      const dto = {
        leadId: 10,
        currency: 'USD',
        items: [
          { description: 'A', quantity: 2, unitPrice: 100, displayOrder: 0 },
          { description: 'B', quantity: 1, unitPrice: 50,  displayOrder: 1 },
        ],
      } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmQuotation.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.subTotal).toBe(250); // 2*100 + 1*50
    });

    it('applies tax percent to subTotal', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(null);
      const dto = {
        leadId: 10,
        currency: 'USD',
        taxPercent: 10,
        items: [{ description: 'A', quantity: 1, unitPrice: 1000, displayOrder: 0 }],
      } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmQuotation.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.taxAmount).toBe(100);   // 10% of 1000
      expect(createCall.data.totalAmount).toBe(1100); // 1000 + 100
    });

    it('applies discount to totalAmount', async () => {
      prisma.crmQuotation.findFirst = jest.fn().mockResolvedValue(null);
      const dto = {
        leadId: 10,
        currency: 'USD',
        discount: 50,
        items: [{ description: 'A', quantity: 1, unitPrice: 500, displayOrder: 0 }],
      } as any;
      await service.create(dto, SA);
      const createCall = (prisma.crmQuotation.create as jest.Mock).mock.calls[0][0];
      expect(createCall.data.totalAmount).toBe(450); // 500 - 50
    });
  });

  // ── findByLead is accessible to all roles ─────────────────────────────────────

  describe('findByLead — all roles can access (req 18)', () => {
    it('returns quotations for a lead without role check', async () => {
      prisma.crmQuotation.findMany = jest.fn().mockResolvedValue([{ id: 1 }]);
      const result = await service.findByLead(10);
      expect(result).toHaveLength(1);
    });
  });
});
