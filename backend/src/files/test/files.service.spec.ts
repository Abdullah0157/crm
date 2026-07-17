import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FilesService } from '../files.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

const SA   = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR  = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT  = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

const mockLead = { id: 10, teamId: 5, departmentId: 2 };

function buildPrisma() {
  return {
    crmTeamMember: {
      findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]),
    },
    crmManagerDepartment: {
      findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]),
    },
    crmLead: {
      findFirst: jest.fn().mockResolvedValue(mockLead),
    },
    crmLeadAttachment: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
  };
}

describe('FilesService', () => {
  let service: FilesService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FilesService);
  });

  describe('listAttachments', () => {
    it('SuperAdmin can list attachments for any lead', async () => {
      await service.listAttachments(10, SA);
      expect(prisma.crmLeadAttachment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { leadId: 10 } }),
      );
    });

    it('Manager can list attachments for leads in their dept', async () => {
      prisma.crmManagerDepartment.findMany.mockResolvedValue([{ departmentId: 2 }]);
      await service.listAttachments(10, MGR);
      expect(prisma.crmLeadAttachment.findMany).toHaveBeenCalled();
    });

    it('Manager gets 404 for leads outside their dept', async () => {
      prisma.crmManagerDepartment.findMany.mockResolvedValue([{ departmentId: 99 }]);
      await expect(service.listAttachments(10, MGR)).rejects.toThrow(NotFoundException);
    });

    it('Agent can list attachments for leads in their team', async () => {
      prisma.crmTeamMember.findMany.mockResolvedValue([{ teamId: 5 }]);
      await service.listAttachments(10, AGT);
      expect(prisma.crmLeadAttachment.findMany).toHaveBeenCalled();
    });

    it('Agent gets 404 for leads outside their team', async () => {
      prisma.crmTeamMember.findMany.mockResolvedValue([{ teamId: 99 }]);
      await expect(service.listAttachments(10, AGT)).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteAttachment', () => {
    it('Agent cannot delete another user\'s attachment', async () => {
      prisma.crmTeamMember.findMany.mockResolvedValue([{ teamId: 5 }]);
      prisma.crmLeadAttachment.findFirst.mockResolvedValue({
        id: 1, leadId: 10, fileName: 'file.pdf', uploadedById: 99,
      });
      await expect(service.deleteAttachment(10, 1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('Agent can delete their own attachment', async () => {
      prisma.crmTeamMember.findMany.mockResolvedValue([{ teamId: 5 }]);
      prisma.crmLeadAttachment.findFirst.mockResolvedValue({
        id: 1, leadId: 10, fileName: 'file.pdf', uploadedById: AGT.sub,
      });
      prisma.crmLeadAttachment.delete.mockResolvedValue({ id: 1 });
      // mock fs.existsSync to avoid actual filesystem check
      jest.spyOn(require('fs'), 'existsSync').mockReturnValue(false);
      await service.deleteAttachment(10, 1, AGT);
      expect(prisma.crmLeadAttachment.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('SuperAdmin can delete any attachment', async () => {
      prisma.crmLeadAttachment.findFirst.mockResolvedValue({
        id: 2, leadId: 10, fileName: 'file.pdf', uploadedById: 99,
      });
      prisma.crmLeadAttachment.delete.mockResolvedValue({ id: 2 });
      jest.spyOn(require('fs'), 'existsSync').mockReturnValue(false);
      await service.deleteAttachment(10, 2, SA);
      expect(prisma.crmLeadAttachment.delete).toHaveBeenCalledWith({ where: { id: 2 } });
    });
  });
});
