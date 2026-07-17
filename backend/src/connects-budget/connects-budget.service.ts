import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateConnectsBudgetDto } from './dto/create-connects-budget.dto';
import { UpdateConnectsBudgetDto } from './dto/update-connects-budget.dto';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

@Injectable()
export class ConnectsBudgetService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(user: JwtUser) {
    let where: Record<string, unknown> = {};

    if (user.role === UserRole.Manager) {
      const deptIds = await this.prisma.crmManagerDepartment
        .findMany({ where: { userId: user.sub, isActive: true }, select: { departmentId: true } })
        .then((rows) => rows.map((r) => r.departmentId));

      const teamIds = await this.prisma.crmTeam
        .findMany({ where: { departmentId: { in: deptIds }, isActive: true }, select: { id: true } })
        .then((rows) => rows.map((r) => r.id));

      where = { OR: [{ teamId: { in: teamIds } }, { departmentId: { in: deptIds } }] };
    } else if (user.role === UserRole.Agent) {
      const teamIds = await this.prisma.crmTeamMember
        .findMany({ where: { userId: user.sub, isActive: true }, select: { teamId: true } })
        .then((rows) => rows.map((r) => r.teamId));
      // Agent sees their own personal budgets + team-level budgets for their teams
      where = { OR: [{ agentId: user.sub }, { teamId: { in: teamIds } }] };
    }

    const budgets = await this.prisma.crmConnectsBudget.findMany({
      where,
      include: {
        team: { select: { id: true, name: true } },
        agent: { select: { id: true, fullName: true } },
        source: { select: { id: true, name: true, platform: true } },
        department: { select: { id: true, name: true } },
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: [{ month: 'desc' }, { createdOn: 'desc' }],
    });

    // Enrich each budget with usage calculated from leads
    const enriched = await Promise.all(
      budgets.map(async (b) => {
        const monthStart = new Date(b.month);
        monthStart.setDate(1);
        monthStart.setHours(0, 0, 0, 0);
        const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);

        const leadsWhere: Record<string, unknown> = {
          sourceId: b.sourceId,
          isActive: true,
          createdOn: { gte: monthStart, lt: monthEnd },
          connectsUsed: { not: null },
        };

        if (b.teamId) leadsWhere.teamId = b.teamId;
        else if (b.agentId) leadsWhere.agentId = b.agentId;

        const leads = await this.prisma.crmLead.findMany({
          where: leadsWhere,
          select: { connectsUsed: true },
        });

        const usedConnects = leads.reduce((sum, l) => sum + (l.connectsUsed ?? 0), 0);
        return { ...b, usedConnects, remaining: b.totalBudget - usedConnects };
      }),
    );

    return enriched;
  }

  async create(dto: CreateConnectsBudgetDto, user: JwtUser) {
    if (!dto.crmTeamId && !dto.agentId) {
      throw new BadRequestException('Either crmTeamId or agentId must be provided');
    }
    if (dto.crmTeamId && dto.agentId) {
      throw new BadRequestException('Provide either crmTeamId or agentId, not both');
    }

    const month = new Date(dto.month);
    month.setDate(1);
    month.setHours(0, 0, 0, 0);

    return this.prisma.crmConnectsBudget.create({
      data: {
        teamId: dto.crmTeamId ?? null,
        agentId: dto.agentId ?? null,
        sourceId: dto.sourceId,
        month,
        totalBudget: dto.totalBudget,
        createdById: user.sub,
      },
      include: {
        team: { select: { id: true, name: true } },
        agent: { select: { id: true, fullName: true } },
        source: { select: { id: true, name: true, platform: true } },
        createdBy: { select: { id: true, fullName: true } },
      },
    });
  }

  async update(id: number, dto: UpdateConnectsBudgetDto, user: JwtUser) {
    const budget = await this.prisma.crmConnectsBudget.findUnique({ where: { id } });
    if (!budget) throw new NotFoundException(`Budget #${id} not found`);

    if (user.role === UserRole.Agent && budget.agentId !== user.sub) {
      throw new ForbiddenException();
    }

    return this.prisma.crmConnectsBudget.update({
      where: { id },
      data: { totalBudget: dto.totalBudget },
      include: {
        team: { select: { id: true, name: true } },
        agent: { select: { id: true, fullName: true } },
        source: { select: { id: true, name: true, platform: true } },
        createdBy: { select: { id: true, fullName: true } },
      },
    });
  }

  async remove(id: number, user: JwtUser) {
    const budget = await this.prisma.crmConnectsBudget.findUnique({ where: { id } });
    if (!budget) throw new NotFoundException(`Budget #${id} not found`);

    if (user.role === UserRole.Agent) throw new ForbiddenException();

    return this.prisma.crmConnectsBudget.delete({ where: { id } });
  }
}
