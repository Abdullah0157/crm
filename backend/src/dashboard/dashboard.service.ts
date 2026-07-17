import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(user: JwtUser) {
    const leadWhere = await this.buildLeadWhere(user);
    const isSuperAdmin = user.role === UserRole.SuperAdmin;

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 86_400_000);

    // ── Core queries (all roles) ──────────────────────────────────────────────
    const [
      allLeads,
      stages,
      paidPayments,
      allPayments,
      upcomingMeetings,
      overdueTasks,
      agentsRaw,
      revenueMonths,
    ] = await Promise.all([
      this.prisma.crmLead.findMany({
        where: { ...leadWhere, isActive: true },
        select: {
          id: true,
          title: true,
          companyName: true,
          clientName: true,
          billingType: true,
          hourlyRate: true,
          fixedPrice: true,
          priority: true,
          pipelineStageId: true,
          departmentId: true,
          agentId: true,
          createdOn: true,
          pipelineStage: { select: { id: true, name: true, bgColor: true } },
          source: { select: { id: true, name: true, platform: true } },
          agent: { select: { id: true, fullName: true } },
          department: { select: { id: true, name: true } },
        },
        orderBy: { createdOn: 'desc' },
      }),

      this.prisma.crmPipelineStage.findMany({
        orderBy: { displayOrder: 'asc' },
      }),

      this.prisma.crmPayment.findMany({
        where: { lead: { ...leadWhere, isActive: true }, isPaid: true },
        select: { leadId: true, amount: true, currency: true, paidOn: true },
      }),

      this.prisma.crmPayment.findMany({
        where: { lead: { ...leadWhere, isActive: true } },
        select: { leadId: true, amount: true, isPaid: true },
      }),

      this.prisma.crmMeeting.findMany({
        where: {
          isActive: true,
          lead: { ...leadWhere, isActive: true },
          meetingDateTime: {
            gte: new Date(),
            lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        },
        include: {
          lead: { select: { id: true, title: true } },
          bookedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { meetingDateTime: 'asc' },
        take: 7,
      }),

      this.prisma.crmLeadTask.findMany({
        where: {
          lead: { ...leadWhere, isActive: true },
          status: { not: 'Done' as any },
          dueDate: { lt: new Date() },
        },
        include: {
          lead: { select: { id: true, title: true } },
          assignedTo: { select: { id: true, fullName: true } },
        },
        orderBy: { dueDate: 'asc' },
        take: 8,
      }),

      this.prisma.crmLead.findMany({
        where: {
          ...leadWhere,
          isActive: true,
          pipelineStage: { name: 'Contracted' },
        },
        select: {
          agentId: true,
          agent: { select: { id: true, fullName: true } },
          payments: {
            where: { isPaid: true },
            select: { amount: true },
          },
        },
      }),

      this.prisma.crmPayment.findMany({
        where: {
          lead: { ...leadWhere, isActive: true },
          isPaid: true,
          paidOn: { gte: new Date(now.getFullYear(), now.getMonth() - 5, 1) },
        },
        select: { amount: true, paidOn: true },
      }),
    ]);

    // ── SuperAdmin-only queries ───────────────────────────────────────────────
    let meetingsToday = 0;
    let connectsTotalBudget = 0;
    let connectsUsedTotal = 0;
    let leadServiceRows: { leadId: number; service: { name: string; category: string } }[] = [];

    if (isSuperAdmin) {
      const [mtCount, budgetAgg, usedAgg, lsRows] = await Promise.all([
        this.prisma.crmMeeting.count({
          where: {
            isActive: true,
            lead: { isActive: true },
            createdOn: { gte: todayStart, lt: todayEnd },
          },
        }),
        this.prisma.crmConnectsBudget.aggregate({
          _sum: { totalBudget: true },
          where: { month: { gte: monthStart, lt: nextMonthStart } },
        }),
        this.prisma.crmLead.aggregate({
          _sum: { connectsUsed: true },
          where: { isActive: true, createdOn: { gte: monthStart }, connectsUsed: { gt: 0 } },
        }),
        this.prisma.crmLeadService.findMany({
          where: { lead: { isActive: true } },
          select: { leadId: true, service: { select: { name: true, category: true } } },
        }),
      ]);
      meetingsToday = mtCount;
      connectsTotalBudget = budgetAgg._sum.totalBudget ?? 0;
      connectsUsedTotal = Number(usedAgg._sum.connectsUsed ?? 0);
      leadServiceRows = lsRows;
    }

    // ── KPIs ─────────────────────────────────────────────────────────────────

    const wonStageNames = ['Contracted'];
    const lostStageNames = ['Lost'];

    const wonLeads  = allLeads.filter((l) => wonStageNames.includes(l.pipelineStage?.name ?? ''));
    const lostLeads = allLeads.filter((l) => lostStageNames.includes(l.pipelineStage?.name ?? ''));
    const activeLeads = allLeads.filter(
      (l) => !wonStageNames.includes(l.pipelineStage?.name ?? '') && !lostStageNames.includes(l.pipelineStage?.name ?? ''),
    );

    const conversionRate = allLeads.length > 0 ? Math.round((wonLeads.length / allLeads.length) * 100) : 0;
    const lostLeadsCount = lostLeads.length;
    const lossRate = allLeads.length > 0 ? Math.round((lostLeadsCount / allLeads.length) * 100) : 0;

    const collectedRevenue   = paidPayments.reduce((s, p) => s + Number(p.amount), 0);
    const outstandingRevenue = allPayments.filter((p) => !p.isPaid).reduce((s, p) => s + Number(p.amount), 0);

    const thisMonthRevenue = paidPayments
      .filter((p) => p.paidOn && new Date(p.paidOn) >= monthStart)
      .reduce((s, p) => s + Number(p.amount), 0);

    const thisYearRevenue = paidPayments
      .filter((p) => p.paidOn && new Date(p.paidOn) >= yearStart)
      .reduce((s, p) => s + Number(p.amount), 0);

    // ── Pipeline counts ───────────────────────────────────────────────────────

    const pipelineCounts = stages.map((stage) => ({
      stageId: stage.id,
      stageName: stage.name,
      bgColor: stage.bgColor,
      count: allLeads.filter((l) => l.pipelineStageId === stage.id).length,
    }));

    // ── Top agents ────────────────────────────────────────────────────────────

    const agentMap = new Map<number, { agentId: number; fullName: string; wonLeads: number; collectedRevenue: number }>();
    for (const lead of agentsRaw) {
      if (!lead.agentId || !lead.agent) continue;
      const entry = agentMap.get(lead.agentId) ?? { agentId: lead.agentId, fullName: lead.agent.fullName, wonLeads: 0, collectedRevenue: 0 };
      entry.wonLeads += 1;
      entry.collectedRevenue += lead.payments.reduce((s, p) => s + Number(p.amount), 0);
      agentMap.set(lead.agentId, entry);
    }
    const topAgents = [...agentMap.values()]
      .sort((a, b) => b.wonLeads - a.wonLeads || b.collectedRevenue - a.collectedRevenue)
      .slice(0, 5);

    // ── Revenue trend ─────────────────────────────────────────────────────────

    const months: { label: string; key: string; collected: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({ label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), key, collected: 0 });
    }
    for (const p of revenueMonths) {
      if (!p.paidOn) continue;
      const d = new Date(p.paidOn);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const m = months.find((x) => x.key === key);
      if (m) m.collected += Number(p.amount);
    }
    const revenueByMonth = months.map(({ label, collected }) => ({ label, collected }));

    // ── Revenue by source ─────────────────────────────────────────────────────

    const leadSourceMap = new Map<number, { name: string; platform: string }>();
    for (const lead of allLeads) {
      if (lead.source) leadSourceMap.set(lead.id, lead.source);
    }
    const sourceRevMap = new Map<string, { name: string; platform: string; collected: number }>();
    for (const p of paidPayments) {
      const src = leadSourceMap.get(p.leadId);
      if (!src) continue;
      const key = `${src.platform}::${src.name}`;
      const entry = sourceRevMap.get(key) ?? { name: src.name, platform: src.platform, collected: 0 };
      entry.collected += Number(p.amount);
      sourceRevMap.set(key, entry);
    }
    const revenueBySource = [...sourceRevMap.values()]
      .sort((a, b) => b.collected - a.collected)
      .slice(0, 10);

    // ── Revenue by service (SuperAdmin only) ──────────────────────────────────

    const leadPaymentMap = new Map<number, number>();
    for (const p of paidPayments) {
      leadPaymentMap.set(p.leadId, (leadPaymentMap.get(p.leadId) ?? 0) + Number(p.amount));
    }
    const serviceRevMap = new Map<string, { name: string; category: string; collected: number }>();
    for (const ls of leadServiceRows) {
      const rev = leadPaymentMap.get(ls.leadId) ?? 0;
      const entry = serviceRevMap.get(ls.service.name) ?? { name: ls.service.name, category: ls.service.category, collected: 0 };
      entry.collected += rev;
      serviceRevMap.set(ls.service.name, entry);
    }
    const revenueByService = [...serviceRevMap.values()]
      .sort((a, b) => b.collected - a.collected)
      .slice(0, 8);

    // ── Department breakdown + top department (SuperAdmin only) ─────────────

    const deptMap = new Map<number, {
      id: number; name: string;
      totalLeads: number; activeLeads: number; wonLeads: number; lostLeads: number;
      collectedRevenue: number; outstandingRevenue: number;
      stageCounts: Map<number, number>;
    }>();

    if (isSuperAdmin) {
      for (const lead of allLeads) {
        if (!lead.department || !lead.departmentId) continue;
        const entry = deptMap.get(lead.departmentId) ?? {
          id: lead.departmentId, name: lead.department.name,
          totalLeads: 0, activeLeads: 0, wonLeads: 0, lostLeads: 0,
          collectedRevenue: 0, outstandingRevenue: 0,
          stageCounts: new Map<number, number>(),
        };
        entry.totalLeads++;
        if (wonStageNames.includes(lead.pipelineStage?.name ?? '')) entry.wonLeads++;
        else if (lostStageNames.includes(lead.pipelineStage?.name ?? '')) entry.lostLeads++;
        else entry.activeLeads++;
        if (lead.pipelineStageId) {
          entry.stageCounts.set(lead.pipelineStageId, (entry.stageCounts.get(lead.pipelineStageId) ?? 0) + 1);
        }
        deptMap.set(lead.departmentId, entry);
      }
      // Build a leadId → departmentId lookup for payment mapping
      const leadDeptMap = new Map<number, number>();
      for (const lead of allLeads) {
        if (lead.departmentId) leadDeptMap.set(lead.id, lead.departmentId);
      }
      for (const p of paidPayments) {
        const deptId = leadDeptMap.get(p.leadId);
        if (!deptId) continue;
        const entry = deptMap.get(deptId);
        if (entry) entry.collectedRevenue += Number(p.amount);
      }
      for (const p of allPayments) {
        if (p.isPaid) continue;
        const deptId = leadDeptMap.get(p.leadId);
        if (!deptId) continue;
        const entry = deptMap.get(deptId);
        if (entry) entry.outstandingRevenue += Number(p.amount);
      }
    }

    const sortedDepts = [...deptMap.values()]
      .map((d) => ({
        id: d.id, name: d.name,
        totalLeads: d.totalLeads, activeLeads: d.activeLeads,
        wonLeads: d.wonLeads, lostLeads: d.lostLeads,
        collectedRevenue: d.collectedRevenue, outstandingRevenue: d.outstandingRevenue,
        conversionRate: d.totalLeads > 0 ? Math.round((d.wonLeads / d.totalLeads) * 100) : 0,
        pipelineCounts: stages.map((stage) => ({
          stageId: stage.id,
          stageName: stage.name,
          bgColor: stage.bgColor,
          count: d.stageCounts.get(stage.id) ?? 0,
        })),
      }))
      .sort((a, b) => b.wonLeads - a.wonLeads || b.collectedRevenue - a.collectedRevenue);

    const topDepartment = sortedDepts[0]
      ? { name: sortedDepts[0].name, wonLeads: sortedDepts[0].wonLeads, collectedRevenue: sortedDepts[0].collectedRevenue }
      : null;
    const departmentBreakdown = isSuperAdmin ? sortedDepts : [];

    // ── Response ──────────────────────────────────────────────────────────────

    return {
      kpis: {
        totalLeads: allLeads.length,
        activeLeads: activeLeads.length,
        wonLeads: wonLeads.length,
        conversionRate,
        lostLeadsCount,
        lossRate,
        collectedRevenue,
        thisMonthRevenue,
        thisYearRevenue,
        outstandingRevenue,
        upcomingMeetingsCount: upcomingMeetings.length,
        overdueTasksCount: overdueTasks.length,
        meetingsToday,
      },
      pipelineCounts,
      upcomingMeetings: upcomingMeetings.map((m) => ({
        id: m.id,
        title: m.title,
        meetingDateTime: m.meetingDateTime,
        meetingType: m.meetingType,
        leadId: m.lead.id,
        leadTitle: m.lead.title,
        bookedBy: m.bookedBy.fullName,
      })),
      overdueTasks: overdueTasks.map((t) => ({
        id: t.id,
        taskDetail: t.taskDetail,
        dueDate: t.dueDate,
        assignedTo: t.assignedTo.fullName,
        leadId: t.lead.id,
        leadTitle: t.lead.title,
      })),
      topAgents,
      revenueByMonth,
      recentLeads: allLeads.slice(0, 6).map((l) => ({
        id: l.id,
        title: l.title,
        companyName: l.companyName,
        clientName: l.clientName,
        billingType: l.billingType,
        hourlyRate: l.hourlyRate,
        fixedPrice: l.fixedPrice,
        priority: l.priority,
        pipelineStage: l.pipelineStage,
        source: l.source,
        agent: l.agent,
        createdOn: l.createdOn,
      })),
      topDepartment,
      departmentBreakdown,
      connectsSummary: {
        totalBudget: connectsTotalBudget,
        used: connectsUsedTotal,
        remaining: Math.max(0, connectsTotalBudget - connectsUsedTotal),
      },
      revenueBySource,
      revenueByService,
    };
  }

  private async buildLeadWhere(user: JwtUser): Promise<Record<string, unknown>> {
    if (user.role === UserRole.SuperAdmin) return {};

    if (user.role === UserRole.Manager) {
      const deptIds = await this.prisma.crmManagerDepartment
        .findMany({ where: { userId: user.sub, isActive: true }, select: { departmentId: true } })
        .then((rows) => rows.map((r) => r.departmentId));
      return { departmentId: { in: deptIds } };
    }

    // Agent — all leads in their teams
    const teamIds = await this.prisma.crmTeamMember
      .findMany({ where: { userId: user.sub, isActive: true }, select: { teamId: true } })
      .then((rows) => rows.map((r) => r.teamId));
    return { teamId: { in: teamIds } };
  }
}
