import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser { sub: number; email: string; role: UserRole; }

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  private async agentTeamIds(userId: number) {
    return this.prisma.crmTeamMember
      .findMany({ where: { userId, isActive: true }, select: { teamId: true } })
      .then((r) => r.map((x) => x.teamId));
  }

  private async managerDeptIds(userId: number) {
    return this.prisma.crmManagerDepartment
      .findMany({ where: { userId, isActive: true }, select: { departmentId: true } })
      .then((r) => r.map((x) => x.departmentId));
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

  async search(user: JwtUser, q: string) {
    if (!q || q.trim().length < 2) return { leads: [], quotations: [], invoices: [], contracts: [] };

    const term = q.trim();
    const leadFilter = await this.buildLeadFilter(user);

    const [leads, quotations, invoices, contracts] = await Promise.all([
      this.prisma.crmLead.findMany({
        where: {
          ...leadFilter,
          OR: [
            { title: { contains: term, mode: 'insensitive' } },
            { clientName: { contains: term, mode: 'insensitive' } },
            { companyName: { contains: term, mode: 'insensitive' } },
            { clientEmail: { contains: term, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true, title: true, clientName: true, companyName: true, clientEmail: true,
          pipelineStage: { select: { name: true, bgColor: true } },
          agent: { select: { fullName: true } },
        },
        take: 10,
      }),
      this.prisma.crmQuotation.findMany({
        where: {
          isActive: true,
          lead: leadFilter,
          OR: [
            { quotationNumber: { contains: term, mode: 'insensitive' } },
            { lead: { title: { contains: term, mode: 'insensitive' } } },
          ],
        },
        select: {
          id: true, quotationNumber: true, status: true, totalAmount: true, currency: true,
          lead: { select: { id: true, title: true } },
        },
        take: 10,
      }),
      this.prisma.crmInvoice.findMany({
        where: {
          isActive: true,
          lead: leadFilter,
          OR: [
            { invoiceNumber: { contains: term, mode: 'insensitive' } },
            { lead: { title: { contains: term, mode: 'insensitive' } } },
          ],
        },
        select: {
          id: true, invoiceNumber: true, status: true, totalAmount: true, currency: true,
          lead: { select: { id: true, title: true } },
        },
        take: 10,
      }),
      this.prisma.crmContract.findMany({
        where: {
          isActive: true,
          lead: leadFilter,
          OR: [
            { contractNumber: { contains: term, mode: 'insensitive' } },
            { title: { contains: term, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true, contractNumber: true, title: true, status: true,
          lead: { select: { id: true, title: true } },
        },
        take: 10,
      }),
    ]);

    return { leads, quotations, invoices, contracts };
  }
}
