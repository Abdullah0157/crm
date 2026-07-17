import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser { sub: number; email: string; role: UserRole; }

const CLIENT_INCLUDE = {
  pipelineStage: { select: { id: true, name: true, bgColor: true } },
  agent: { select: { id: true, fullName: true, workCode: true } },
  department: { select: { id: true, name: true } },
  team: { select: { id: true, name: true } },
  source: { select: { id: true, name: true, platform: true } },
  payments: { select: { id: true, amount: true, currency: true, isPaid: true } },
};

@Injectable()
export class ClientsService {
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

  async findAll(user: JwtUser, query: { search?: string; departmentId?: number; agentId?: number }) {
    // Clients = leads that are in the "Contracted" stage
    const wonStage = await this.prisma.crmPipelineStage.findFirst({
      where: { name: { contains: 'Contracted', mode: 'insensitive' } },
    });

    const conditions: any[] = [
      { isActive: true },
      wonStage ? { pipelineStageId: wonStage.id } : { pipelineStageId: -1 },
    ];

    if (query.search) {
      conditions.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { clientName: { contains: query.search, mode: 'insensitive' } },
          { companyName: { contains: query.search, mode: 'insensitive' } },
          { clientEmail: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }
    if (query.departmentId) conditions.push({ departmentId: query.departmentId });
    if (query.agentId) conditions.push({ agentId: query.agentId });

    if (user.role === UserRole.Manager) {
      const deptIds = await this.managerDeptIds(user.sub);
      conditions.push({ departmentId: { in: deptIds } });
    } else if (user.role === UserRole.Agent) {
      const teamIds = await this.agentTeamIds(user.sub);
      conditions.push({ teamId: { in: teamIds } });
    }

    return this.prisma.crmLead.findMany({
      where: { AND: conditions },
      include: CLIENT_INCLUDE,
      orderBy: { onboardedDate: 'desc' },
    });
  }
}
