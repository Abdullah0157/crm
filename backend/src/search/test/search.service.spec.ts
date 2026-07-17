import { Test, TestingModule } from '@nestjs/testing';
import { SearchService } from '../search.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const MGR = { sub: 2, email: 'mgr@test.com', role: UserRole.Manager };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    crmTeamMember: { findMany: jest.fn().mockResolvedValue([{ teamId: 5 }]) },
    crmManagerDepartment: { findMany: jest.fn().mockResolvedValue([{ departmentId: 2 }]) },
    crmLead: { findMany: jest.fn().mockResolvedValue([]) },
    crmQuotation: { findMany: jest.fn().mockResolvedValue([]) },
    crmInvoice: { findMany: jest.fn().mockResolvedValue([]) },
    crmContract: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('SearchService', () => {
  let service: SearchService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SearchService);
  });

  it('returns empty results for short query (< 2 chars)', async () => {
    const result = await service.search(SA, 'a');
    expect(result).toEqual({ leads: [], quotations: [], invoices: [], contracts: [] });
    expect(prisma.crmLead.findMany).not.toHaveBeenCalled();
  });

  it('returns empty results for blank query', async () => {
    const result = await service.search(SA, '');
    expect(result).toEqual({ leads: [], quotations: [], invoices: [], contracts: [] });
  });

  it('SuperAdmin search has no dept/team filter in lead query', async () => {
    await service.search(SA, 'acme');
    const leadCall = (prisma.crmLead.findMany as jest.Mock).mock.calls[0][0];
    expect(leadCall.where.teamId).toBeUndefined();
    expect(leadCall.where.departmentId).toBeUndefined();
  });

  it('Manager search adds departmentId filter to lead query', async () => {
    await service.search(MGR, 'acme');
    const leadCall = (prisma.crmLead.findMany as jest.Mock).mock.calls[0][0];
    expect(leadCall.where.departmentId).toEqual({ in: [2] });
  });

  it('Agent search adds teamId filter to lead query', async () => {
    await service.search(AGT, 'acme');
    const leadCall = (prisma.crmLead.findMany as jest.Mock).mock.calls[0][0];
    expect(leadCall.where.teamId).toEqual({ in: [5] });
  });

  it('Agent in multiple teams sees all teams', async () => {
    prisma.crmTeamMember.findMany.mockResolvedValue([{ teamId: 5 }, { teamId: 7 }]);
    await service.search(AGT, 'acme');
    const leadCall = (prisma.crmLead.findMany as jest.Mock).mock.calls[0][0];
    expect(leadCall.where.teamId).toEqual({ in: [5, 7] });
  });
});
