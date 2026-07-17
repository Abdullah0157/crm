import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Role filter helpers ────────────────────────────────────────────────────

  private async buildLeadRoleFilter(user: JwtUser): Promise<Record<string, unknown>> {
    if (user.role === UserRole.Manager) {
      const managedDepts = await this.prisma.crmManagerDepartment.findMany({
        where: { userId: user.sub, isActive: true },
        select: { departmentId: true },
      });
      const deptIds = managedDepts.map((d) => d.departmentId);
      return { departmentId: { in: deptIds } };
    }

    if (user.role === UserRole.Agent) {
      const teamIds = await this.prisma.crmTeamMember
        .findMany({ where: { userId: user.sub, isActive: true }, select: { teamId: true } })
        .then((rows) => rows.map((r) => r.teamId));
      return { teamId: { in: teamIds } };
    }

    return {};
  }

  // ── getSummary ─────────────────────────────────────────────────────────────

  async getSummary(user: JwtUser, dateRange?: { startDate?: string; endDate?: string }) {
    const roleFilter = await this.buildLeadRoleFilter(user);
    const hasRoleFilter = Object.keys(roleFilter).length > 0;

    // Build date filter for leads createdOn
    const dateFilter: Record<string, unknown> = {};
    if (dateRange?.startDate || dateRange?.endDate) {
      const createdOnFilter: Record<string, unknown> = {};
      if (dateRange?.startDate) createdOnFilter.gte = new Date(dateRange.startDate);
      if (dateRange?.endDate) createdOnFilter.lte = new Date(dateRange.endDate);
      dateFilter.createdOn = createdOnFilter;
    }
    const hasDateFilter = Object.keys(dateFilter).length > 0;

    const leadWhere = hasRoleFilter
      ? { AND: [{ isActive: true }, roleFilter, ...(hasDateFilter ? [dateFilter] : [])] }
      : hasDateFilter ? { isActive: true, ...dateFilter } : { isActive: true };

    // Lead counts
    const [totalLeads, wonStages, lostStages] = await Promise.all([
      this.prisma.crmLead.count({ where: leadWhere }),
      this.prisma.crmPipelineStage.findMany({
        where: { name: { contains: 'Won' } },
        select: { id: true },
      }),
      this.prisma.crmPipelineStage.findMany({
        where: { name: { contains: 'Lost' } },
        select: { id: true },
      }),
    ]);

    // Also include "Onboarded" stages as won
    const onboardedStages = await this.prisma.crmPipelineStage.findMany({
      where: { name: { contains: 'Onboarded' } },
      select: { id: true },
    });

    const wonStageIds = [
      ...wonStages.map((s) => s.id),
      ...onboardedStages.map((s) => s.id),
    ];
    const lostStageIds = lostStages.map((s) => s.id);

    const wonLeadWhere = hasRoleFilter
      ? { AND: [{ isActive: true }, { pipelineStageId: { in: wonStageIds } }, roleFilter] }
      : { isActive: true, pipelineStageId: { in: wonStageIds } };

    const lostLeadWhere = hasRoleFilter
      ? { AND: [{ isActive: true }, { pipelineStageId: { in: lostStageIds } }, roleFilter] }
      : { isActive: true, pipelineStageId: { in: lostStageIds } };

    const activeLeadWhere = hasRoleFilter
      ? {
          AND: [
            { isActive: true },
            { pipelineStageId: { notIn: [...wonStageIds, ...lostStageIds] } },
            roleFilter,
          ],
        }
      : {
          isActive: true,
          pipelineStageId: { notIn: [...wonStageIds, ...lostStageIds] },
        };

    const [wonLeads, lostLeads, activeLeads] = await Promise.all([
      this.prisma.crmLead.count({ where: wonLeadWhere }),
      this.prisma.crmLead.count({ where: lostLeadWhere }),
      this.prisma.crmLead.count({ where: activeLeadWhere }),
    ]);

    // Revenue — build payment filter via lead IDs for role-scoped agents/managers
    let paymentLeadFilter: Record<string, unknown> = {};
    if (hasRoleFilter) {
      const scopedLeads = await this.prisma.crmLead.findMany({
        where: leadWhere,
        select: { id: true },
      });
      const scopedLeadIds = scopedLeads.map((l) => l.id);
      paymentLeadFilter = { leadId: { in: scopedLeadIds } };
    }

    const [totalRevenueAgg, collectedRevenueAgg, pendingPayments, upcomingMeetings, pendingTasks] =
      await Promise.all([
        this.prisma.crmPayment.aggregate({
          _sum: { amount: true },
          where: { ...paymentLeadFilter },
        }),
        this.prisma.crmPayment.aggregate({
          _sum: { amount: true },
          where: { isPaid: true, ...paymentLeadFilter },
        }),
        this.prisma.crmPayment.count({
          where: { isPaid: false, ...paymentLeadFilter },
        }),
        this.prisma.crmMeeting.count({
          where: {
            meetingDateTime: { gt: new Date() },
            isActive: true,
            ...(hasRoleFilter
              ? { lead: { AND: [{ isActive: true }, roleFilter] } }
              : {}),
          },
        }),
        this.prisma.crmLeadTask.count({
          where: {
            status: { not: 'Done' as any },
            ...(hasRoleFilter
              ? { lead: { AND: [{ isActive: true }, roleFilter] } }
              : {}),
          },
        }),
      ]);

    // Leads by stage
    const stages = await this.prisma.crmPipelineStage.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, name: true, bgColor: true },
    });

    const leadsByStage = await Promise.all(
      stages.map(async (stage) => {
        const stageLeadWhere = hasRoleFilter
          ? { AND: [{ isActive: true }, { pipelineStageId: stage.id }, roleFilter] }
          : { isActive: true, pipelineStageId: stage.id };

        const count = await this.prisma.crmLead.count({ where: stageLeadWhere });

        // Sum of payments for leads in this stage
        let value = 0;
        if (count > 0) {
          const stageLeads = await this.prisma.crmLead.findMany({
            where: stageLeadWhere,
            select: { id: true },
          });
          const stageLeadIds = stageLeads.map((l) => l.id);
          const valueAgg = await this.prisma.crmPayment.aggregate({
            _sum: { amount: true },
            where: { leadId: { in: stageLeadIds }, isPaid: true },
          });
          value = Number(valueAgg._sum.amount ?? 0);
        }

        return {
          stageId: stage.id,
          stageName: stage.name,
          bgColor: stage.bgColor,
          count,
          value,
        };
      }),
    );

    return {
      totalLeads,
      activeLeads,
      wonLeads,
      lostLeads,
      totalRevenue: Number(totalRevenueAgg._sum.amount ?? 0),
      collectedRevenue: Number(collectedRevenueAgg._sum.amount ?? 0),
      pendingPayments,
      upcomingMeetings,
      pendingTasks,
      leadsByStage,
    };
  }

  // ── getAgentPerformance ────────────────────────────────────────────────────

  async getAgentPerformance(user: JwtUser, _dateRange?: { startDate?: string; endDate?: string }) {
    // Managers see only agents in their departments
    let agentDeptFilter: Record<string, unknown> = {};
    if (user.role === UserRole.Manager) {
      const managedDepts = await this.prisma.crmManagerDepartment.findMany({
        where: { userId: user.sub, isActive: true },
        select: { departmentId: true },
      });
      const deptIds = managedDepts.map((d) => d.departmentId);
      // Agents that have leads in managed departments
      agentDeptFilter = {
        leadsAsAgent: {
          some: { departmentId: { in: deptIds }, isActive: true },
        },
      };
    }

    const agents = await this.prisma.crmUser.findMany({
      where: {
        role: UserRole.Agent,
        isActive: true,
        ...agentDeptFilter,
      },
      select: {
        id: true,
        fullName: true,
        workCode: true,
      },
      orderBy: { fullName: 'asc' },
    });

    const results = await Promise.all(
      agents.map(async (agent) => {
        const leadWhere =
          user.role === UserRole.Manager
            ? {
                agentId: agent.id,
                isActive: true,
              }
            : { agentId: agent.id, isActive: true };

        const [totalLeads, wonStages, lostStages] = await Promise.all([
          this.prisma.crmLead.count({ where: leadWhere }),
          this.prisma.crmPipelineStage.findMany({
            where: {
              OR: [{ name: { contains: 'Won' } }, { name: { contains: 'Onboarded' } }],
            },
            select: { id: true },
          }),
          this.prisma.crmPipelineStage.findMany({
            where: { name: { contains: 'Lost' } },
            select: { id: true },
          }),
        ]);

        const wonStageIds = wonStages.map((s) => s.id);
        const lostStageIds = lostStages.map((s) => s.id);

        const [wonLeads, activeLeads] = await Promise.all([
          this.prisma.crmLead.count({
            where: { ...leadWhere, pipelineStageId: { in: wonStageIds } },
          }),
          this.prisma.crmLead.count({
            where: {
              ...leadWhere,
              pipelineStageId: { notIn: [...wonStageIds, ...lostStageIds] },
            },
          }),
        ]);

        // Aggregate connects used
        const connectsAgg = await this.prisma.crmLead.aggregate({
          _sum: { connectsUsed: true },
          where: leadWhere,
        });

        // Revenue from payments on agent's leads
        const agentLeads = await this.prisma.crmLead.findMany({
          where: leadWhere,
          select: { id: true },
        });
        const agentLeadIds = agentLeads.map((l) => l.id);

        let revenue = 0;
        if (agentLeadIds.length > 0) {
          const revenueAgg = await this.prisma.crmPayment.aggregate({
            _sum: { amount: true },
            where: { leadId: { in: agentLeadIds }, isPaid: true },
          });
          revenue = Number(revenueAgg._sum.amount ?? 0);
        }

        return {
          agent: { id: agent.id, fullName: agent.fullName, workCode: agent.workCode },
          totalLeads,
          wonLeads,
          activeLeads,
          revenue,
          connectsUsed: connectsAgg._sum.connectsUsed ?? 0,
        };
      }),
    );

    return results;
  }

  // ── Hierarchical: Department → Team → Member ───────────────────────────────

  private async wonAndLostStageIds() {
    const [wonAndOnboarded, lost] = await Promise.all([
      this.prisma.crmPipelineStage.findMany({
        where: { OR: [{ name: { contains: 'Won' } }, { name: { contains: 'Onboarded' } }] },
        select: { id: true },
      }),
      this.prisma.crmPipelineStage.findMany({
        where: { name: { contains: 'Lost' } },
        select: { id: true },
      }),
    ]);
    return {
      wonStageIds: wonAndOnboarded.map((s) => s.id),
      lostStageIds: lost.map((s) => s.id),
    };
  }

  private async computeLeadMetrics(
    leadWhere: Record<string, unknown>,
    wonStageIds: number[],
    lostStageIds: number[],
  ) {
    const [totalLeads, wonLeads, lostLeads, activeLeads, leadIdRows] = await Promise.all([
      this.prisma.crmLead.count({ where: leadWhere }),
      this.prisma.crmLead.count({
        where: { AND: [leadWhere, { pipelineStageId: { in: wonStageIds } }] },
      }),
      this.prisma.crmLead.count({
        where: { AND: [leadWhere, { pipelineStageId: { in: lostStageIds } }] },
      }),
      this.prisma.crmLead.count({
        where: {
          AND: [leadWhere, { pipelineStageId: { notIn: [...wonStageIds, ...lostStageIds] } }],
        },
      }),
      this.prisma.crmLead.findMany({ where: leadWhere, select: { id: true } }),
    ]);

    const leadIds = leadIdRows.map((r) => r.id);
    let totalRevenue = 0;
    let collectedRevenue = 0;
    if (leadIds.length > 0) {
      const [totalAgg, collectedAgg] = await Promise.all([
        this.prisma.crmPayment.aggregate({
          _sum: { amount: true },
          where: { leadId: { in: leadIds } },
        }),
        this.prisma.crmPayment.aggregate({
          _sum: { amount: true },
          where: { leadId: { in: leadIds }, isPaid: true },
        }),
      ]);
      totalRevenue = Number(totalAgg._sum.amount ?? 0);
      collectedRevenue = Number(collectedAgg._sum.amount ?? 0);
    }

    return { totalLeads, wonLeads, lostLeads, activeLeads, totalRevenue, collectedRevenue };
  }

  private async managedDeptIds(userId: number): Promise<number[]> {
    const rows = await this.prisma.crmManagerDepartment.findMany({
      where: { userId, isActive: true },
      select: { departmentId: true },
    });
    return rows.map((r) => r.departmentId);
  }

  async getDepartmentReports(user: JwtUser) {
    // Determine which departments this user can see
    let deptWhere: Record<string, unknown> = { isActive: true };
    if (user.role === UserRole.Manager) {
      const ids = await this.managedDeptIds(user.sub);
      deptWhere = { isActive: true, id: { in: ids } };
    } else if (user.role === UserRole.Agent) {
      // Agents can see reports for their team's department
      const teamMembership = await this.prisma.crmTeamMember.findMany({
        where: { userId: user.sub, isActive: true },
        include: { team: { select: { departmentId: true } } },
      });
      const deptIds = Array.from(new Set(teamMembership.map((m) => m.team.departmentId)));
      deptWhere = { isActive: true, id: { in: deptIds } };
    }

    const departments = await this.prisma.crmDepartment.findMany({
      where: deptWhere,
      select: { id: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });

    const { wonStageIds, lostStageIds } = await this.wonAndLostStageIds();

    const rows = await Promise.all(
      departments.map(async (d) => {
        const [teamsCount, membersCount, metrics] = await Promise.all([
          this.prisma.crmTeam.count({ where: { departmentId: d.id, isActive: true } }),
          this.prisma.crmTeamMember.count({
            where: { isActive: true, team: { departmentId: d.id, isActive: true } },
          }),
          this.computeLeadMetrics(
            { departmentId: d.id, isActive: true },
            wonStageIds,
            lostStageIds,
          ),
        ]);
        return {
          id: d.id,
          name: d.name,
          description: d.description,
          teamsCount,
          membersCount,
          ...metrics,
        };
      }),
    );

    return rows;
  }

  async getTeamReports(departmentId: number, user: JwtUser) {
    // Access control
    if (user.role === UserRole.Manager) {
      const ids = await this.managedDeptIds(user.sub);
      if (!ids.includes(departmentId)) {
        throw new ForbiddenException('You do not manage this department');
      }
    } else if (user.role === UserRole.Agent) {
      const membership = await this.prisma.crmTeamMember.findFirst({
        where: { userId: user.sub, isActive: true, team: { departmentId } },
        select: { id: true },
      });
      if (!membership) throw new ForbiddenException('You are not in this department');
    }

    const dept = await this.prisma.crmDepartment.findUnique({
      where: { id: departmentId },
      select: { id: true, name: true },
    });
    if (!dept) throw new NotFoundException('Department not found');

    const teams = await this.prisma.crmTeam.findMany({
      where: { departmentId, isActive: true },
      select: { id: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });

    const { wonStageIds, lostStageIds } = await this.wonAndLostStageIds();

    const rows = await Promise.all(
      teams.map(async (t) => {
        const [membersCount, teamLeader, metrics] = await Promise.all([
          this.prisma.crmTeamMember.count({ where: { teamId: t.id, isActive: true } }),
          this.prisma.crmTeamMember.findFirst({
            where: { teamId: t.id, crmRole: 'TeamLeader', isActive: true },
            include: { user: { select: { fullName: true } } },
          }),
          this.computeLeadMetrics(
            { teamId: t.id, isActive: true },
            wonStageIds,
            lostStageIds,
          ),
        ]);
        return {
          id: t.id,
          name: t.name,
          description: t.description,
          departmentId: dept.id,
          departmentName: dept.name,
          membersCount,
          teamLeader: teamLeader?.user.fullName ?? null,
          ...metrics,
        };
      }),
    );

    return { department: dept, teams: rows };
  }

  async getMemberReports(teamId: number, user: JwtUser) {
    const team = await this.prisma.crmTeam.findUnique({
      where: { id: teamId },
      include: { department: { select: { id: true, name: true } } },
    });
    if (!team) throw new NotFoundException('Team not found');

    // Access control
    if (user.role === UserRole.Manager) {
      const ids = await this.managedDeptIds(user.sub);
      if (!ids.includes(team.departmentId)) {
        throw new ForbiddenException('You do not manage this team\'s department');
      }
    } else if (user.role === UserRole.Agent) {
      const membership = await this.prisma.crmTeamMember.findFirst({
        where: { userId: user.sub, teamId, isActive: true },
        select: { id: true },
      });
      if (!membership) throw new ForbiddenException('You are not in this team');
    }

    const members = await this.prisma.crmTeamMember.findMany({
      where: { teamId, isActive: true },
      include: {
        user: {
          select: { id: true, fullName: true, workCode: true, email: true },
        },
      },
      orderBy: [{ crmRole: 'asc' }, { user: { fullName: 'asc' } }],
    });

    const { wonStageIds, lostStageIds } = await this.wonAndLostStageIds();

    const rows = await Promise.all(
      members.map(async (m) => {
        const leadWhere =
          m.crmRole === 'Assister'
            ? { assisterId: m.userId, isActive: true }
            : { agentId: m.userId, isActive: true };
        const metrics = await this.computeLeadMetrics(leadWhere, wonStageIds, lostStageIds);
        const connectsAgg = await this.prisma.crmLead.aggregate({
          _sum: { connectsUsed: true },
          where: leadWhere,
        });
        return {
          memberId: m.id,
          userId: m.user.id,
          fullName: m.user.fullName,
          workCode: m.user.workCode,
          email: m.user.email,
          crmRole: m.crmRole,
          connectsUsed: connectsAgg._sum.connectsUsed ?? 0,
          ...metrics,
        };
      }),
    );

    return {
      team: {
        id: team.id,
        name: team.name,
        departmentId: team.department.id,
        departmentName: team.department.name,
      },
      members: rows,
    };
  }

  async getMemberLeads(userId: number, user: JwtUser) {
    // Load target user
    const target = await this.prisma.crmUser.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, workCode: true, email: true, role: true },
    });
    if (!target) throw new NotFoundException('User not found');

    // Access control:
    //   SuperAdmin: allowed
    //   Manager:    allowed if target's team is in a dept the manager manages
    //   Agent:      allowed only for own leads
    if (user.role === UserRole.Manager) {
      const managedIds = await this.managedDeptIds(user.sub);
      // Find any team membership of the target agent within managed departments
      const membership = await this.prisma.crmTeamMember.findFirst({
        where: {
          userId,
          isActive: true,
          team: { departmentId: { in: managedIds } },
        },
        select: { id: true },
      });
      if (!membership) {
        throw new ForbiddenException('You do not manage this agent\'s department');
      }
    } else if (user.role === UserRole.Agent && user.sub !== userId) {
      throw new ForbiddenException('You can only view your own leads');
    }

    // Fetch all leads where target is agent OR assister
    const leads = await this.prisma.crmLead.findMany({
      where: {
        isActive: true,
        OR: [{ agentId: userId }, { assisterId: userId }],
      },
      select: {
        id: true,
        title: true,
        companyName: true,
        clientName: true,
        clientEmail: true,
        billingType: true,
        hourlyRate: true,
        fixedPrice: true,
        connectsUsed: true,
        onboardedDate: true,
        createdOn: true,
        agentId: true,
        assisterId: true,
        pipelineStage: { select: { id: true, name: true, bgColor: true } },
        source: { select: { id: true, name: true, platform: true } },
        team: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        payments: {
          select: {
            id: true,
            amount: true,
            currency: true,
            isPaid: true,
            paidOn: true,
            paymentDate: true,
            dueDate: true,
            memo: true,
            paymentStructure: { select: { id: true, name: true } },
            paymentMethod: { select: { id: true, name: true } },
          },
          orderBy: { createdOn: 'desc' },
        },
      },
      orderBy: { createdOn: 'desc' },
    });

    // Enrich each lead with revenue rollups
    const rows = leads.map((l) => {
      const totalPayments = l.payments.reduce((s, p) => s + Number(p.amount), 0);
      const collected = l.payments
        .filter((p) => p.isPaid)
        .reduce((s, p) => s + Number(p.amount), 0);
      const outstanding = totalPayments - collected;
      return {
        ...l,
        role: l.agentId === userId ? 'Agent' : 'Assister',
        totalPayments,
        collected,
        outstanding,
        paymentsCount: l.payments.length,
      };
    });

    // Summary rollup
    const totalCollected = rows.reduce((s, r) => s + r.collected, 0);
    const totalOutstanding = rows.reduce((s, r) => s + r.outstanding, 0);

    return {
      member: target,
      summary: {
        leadCount: rows.length,
        totalCollected,
        totalOutstanding,
      },
      leads: rows,
    };
  }

  // ── getPipelineFunnel ──────────────────────────────────────────────────────

  async getPipelineFunnel(user: JwtUser) {
    const roleFilter = await this.buildLeadRoleFilter(user);
    const hasRoleFilter = Object.keys(roleFilter).length > 0;

    const stages = await this.prisma.crmPipelineStage.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, name: true, bgColor: true, displayOrder: true },
    });

    const funnel = await Promise.all(
      stages.map(async (stage) => {
        const leadWhere = hasRoleFilter
          ? { AND: [{ isActive: true }, { pipelineStageId: stage.id }, roleFilter] }
          : { isActive: true, pipelineStageId: stage.id };

        const count = await this.prisma.crmLead.count({ where: leadWhere });

        return {
          id: stage.id,
          name: stage.name,
          bgColor: stage.bgColor,
          displayOrder: stage.displayOrder,
          count,
        };
      }),
    );

    return funnel;
  }
}
