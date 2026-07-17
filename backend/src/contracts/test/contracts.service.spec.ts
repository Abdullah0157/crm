import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ContractsService } from '../contracts.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    crmTeamMember: { findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmLead: { findUnique: jest.fn().mockResolvedValue({ departmentId: 2, teamId: 5 }) },
    crmContract: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
}

const mockAudit = { log: jest.fn().mockReturnValue(Promise.resolve()) };

describe('ContractsService', () => {
  let service: ContractsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContractsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditLogsService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get(ContractsService);
  });

  describe('findAll', () => {
    it('SuperAdmin sees all contracts (no extra lead filter)', async () => {
      await service.findAll(SA, {});
      const call = (prisma.crmContract.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.AND).toEqual(
        expect.arrayContaining([{ lead: { isActive: true } }]),
      );
    });

    it('Manager sees only dept-scoped contracts', async () => {
      await service.findAll(MGR, {});
      const call = (prisma.crmContract.findMany as jest.Mock).mock.calls[0][0];
      const leadFilter = call.where.AND.find((c: any) => c.lead);
      expect(leadFilter.lead.departmentId).toBeDefined();
    });

    it('Agent sees only team-scoped contracts', async () => {
      await service.findAll(AGT, {});
      const call = (prisma.crmContract.findMany as jest.Mock).mock.calls[0][0];
      const leadFilter = call.where.AND.find((c: any) => c.lead);
      expect(leadFilter.lead.teamId).toBeDefined();
    });
  });

  describe('updateStatus', () => {
    it('Agent cannot change contract status', async () => {
      await expect(
        service.updateStatus(1, { status: 'Signed' }, AGT),
      ).rejects.toThrow(ForbiddenException);
    });

    it('SuperAdmin can mark contract as Signed', async () => {
      prisma.crmContract.findFirst = jest.fn().mockResolvedValue({
        id: 1, leadId: 10, status: 'Sent', contractNumber: 'CON-2026-0001',
      });
      prisma.crmContract.update = jest.fn().mockResolvedValue({ id: 1, status: 'Signed' });
      await service.updateStatus(1, { status: 'Signed' }, SA);
      expect(prisma.crmContract.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'Signed' }) }),
      );
    });

    it('rejects invalid status', async () => {
      prisma.crmContract.findFirst = jest.fn().mockResolvedValue({
        id: 1, leadId: 10, status: 'Sent', contractNumber: 'CON-2026-0001',
      });
      await expect(
        service.updateStatus(1, { status: 'Invalid' }, SA),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('Agent cannot delete contracts', async () => {
      await expect(service.remove(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('Cannot delete a Signed contract', async () => {
      prisma.crmContract.findFirst = jest.fn().mockResolvedValue({
        id: 1, leadId: 10, status: 'Signed', contractNumber: 'CON-2026-0001',
      });
      await expect(service.remove(1, SA)).rejects.toThrow(BadRequestException);
    });

    it('SuperAdmin can soft-delete a Draft contract', async () => {
      prisma.crmContract.findFirst = jest.fn().mockResolvedValue({
        id: 1, leadId: 10, status: 'Draft', contractNumber: 'CON-2026-0001',
      });
      prisma.crmContract.update = jest.fn().mockResolvedValue({ id: 1, isActive: false });
      await service.remove(1, SA);
      expect(prisma.crmContract.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { isActive: false } }),
      );
    });
  });
});
