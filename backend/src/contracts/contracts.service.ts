import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto, UpdateContractStatusDto } from './dto/update-contract.dto';

interface JwtUser { sub: number; email: string; role: UserRole; }

const CONTRACT_INCLUDE = {
  lead: {
    select: {
      id: true, title: true, clientName: true, companyName: true, clientEmail: true,
      pipelineStage: { select: { id: true, name: true, bgColor: true } },
      agent: { select: { id: true, fullName: true } },
      department: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
    },
  },
  quotation: { select: { id: true, quotationNumber: true, totalAmount: true, currency: true } },
  createdBy: { select: { id: true, fullName: true } },
} as const;

@Injectable()
export class ContractsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogsService,
  ) {}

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

  private async assertCanWriteLead(leadId: number, user: JwtUser) {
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

  private async nextContractNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const last = await this.prisma.crmContract.findFirst({
      where: { contractNumber: { startsWith: `CON-${year}-` } },
      orderBy: { id: 'desc' },
      select: { contractNumber: true },
    });
    let seq = 1;
    if (last) {
      const parts = last.contractNumber.split('-');
      seq = parseInt(parts[2] ?? '0', 10) + 1;
    }
    return `CON-${year}-${String(seq).padStart(4, '0')}`;
  }

  async findAll(user: JwtUser, query: { leadId?: number; status?: string; search?: string }) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    const leadFilter = await this.buildLeadFilter(user);
    const conditions: any[] = [{ isActive: true }, { lead: leadFilter }];
    if (query.leadId) conditions.push({ leadId: query.leadId });
    if (query.status) conditions.push({ status: query.status });
    if (query.search) {
      conditions.push({
        OR: [
          { contractNumber: { contains: query.search, mode: 'insensitive' } },
          { title: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }
    return this.prisma.crmContract.findMany({
      where: { AND: conditions },
      include: CONTRACT_INCLUDE,
      orderBy: { createdOn: 'desc' },
    });
  }

  async findOne(id: number, user: JwtUser) {
    const contract = await this.prisma.crmContract.findFirst({
      where: { id, isActive: true },
      include: CONTRACT_INCLUDE,
    });
    if (!contract) throw new NotFoundException(`Contract #${id} not found`);
    await this.assertCanWriteLead(contract.leadId, user);
    return contract;
  }

  async create(dto: CreateContractDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    await this.assertCanWriteLead(dto.leadId, user);
    const contractNumber = await this.nextContractNumber();

    const created = await this.prisma.crmContract.create({
      data: {
        contractNumber,
        leadId: dto.leadId,
        quotationId: dto.quotationId ?? null,
        title: dto.title,
        value: dto.value ?? null,
        currency: dto.currency ?? 'USD',
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        content: dto.content ?? null,
        notes: dto.notes ?? null,
        createdById: user.sub,
      },
      include: CONTRACT_INCLUDE,
    });

    this.audit.log({ userId: user.sub, action: 'CREATE', module: 'Proposal', entityId: created.id, entityLabel: contractNumber }).catch(() => {});
    return created;
  }

  async update(id: number, dto: UpdateContractDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied');
    const existing = await this.prisma.crmContract.findFirst({ where: { id, isActive: true } });
    if (!existing) throw new NotFoundException(`Contract #${id} not found`);
    if (existing.status !== 'Draft') throw new BadRequestException('Only Draft contracts can be edited');
    await this.assertCanWriteLead(existing.leadId, user);

    return this.prisma.crmContract.update({
      where: { id },
      data: {
        title: dto.title,
        value: dto.value ?? undefined,
        currency: dto.currency,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        content: dto.content,
        notes: dto.notes,
      },
      include: CONTRACT_INCLUDE,
    });
  }

  async updateStatus(id: number, dto: UpdateContractStatusDto, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot change contract status');
    const existing = await this.prisma.crmContract.findFirst({ where: { id, isActive: true } });
    if (!existing) throw new NotFoundException(`Contract #${id} not found`);
    await this.assertCanWriteLead(existing.leadId, user);

    const allowed = ['Sent', 'Signed', 'Cancelled'];
    if (!allowed.includes(dto.status)) throw new BadRequestException(`Status must be one of: ${allowed.join(', ')}`);

    const updated = await this.prisma.crmContract.update({
      where: { id },
      data: {
        status: dto.status,
        sentOn: dto.status === 'Sent' ? new Date() : undefined,
        signedOn: dto.status === 'Signed' ? new Date() : undefined,
      },
      include: CONTRACT_INCLUDE,
    });

    this.audit.log({
      userId: user.sub, action: 'STATUS_CHANGE', module: 'Proposal',
      entityId: id, entityLabel: existing.contractNumber,
      meta: { from: existing.status, to: dto.status },
    }).catch(() => {});

    return updated;
  }

  async remove(id: number, user: JwtUser) {
    if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot delete contracts');
    const existing = await this.prisma.crmContract.findFirst({ where: { id, isActive: true } });
    if (!existing) throw new NotFoundException(`Contract #${id} not found`);
    if (existing.status !== 'Draft') throw new BadRequestException('Only Draft contracts can be deleted');
    await this.assertCanWriteLead(existing.leadId, user);

    this.audit.log({ userId: user.sub, action: 'DELETE', module: 'Proposal', entityId: id, entityLabel: existing.contractNumber }).catch(() => {});
    return this.prisma.crmContract.update({ where: { id }, data: { isActive: false } });
  }
}
