import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser { sub: number; email: string; role: UserRole; }

@Injectable()
export class ActivitiesService {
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

  private async assertLeadAccess(leadId: number, user: JwtUser) {
    const lead = await this.prisma.crmLead.findFirst({ where: { id: leadId, isActive: true } });
    if (!lead) throw new NotFoundException(`Lead #${leadId} not found`);
    if (user.role === UserRole.SuperAdmin) return;
    if (user.role === UserRole.Manager) {
      const deptIds = await this.managerDeptIds(user.sub);
      if (!deptIds.includes(lead.departmentId ?? -1)) throw new NotFoundException(`Lead #${leadId} not found`);
    } else {
      const teamIds = await this.agentTeamIds(user.sub);
      if (!teamIds.includes(lead.teamId ?? -1)) throw new NotFoundException(`Lead #${leadId} not found`);
    }
  }

  async getLeadActivities(leadId: number, user: JwtUser) {
    await this.assertLeadAccess(leadId, user);

    const isAgent = user.role === UserRole.Agent;
    // Agents are blocked from finance modules everywhere else — mirror that here.
    // Return empty arrays for finance events instead of querying them.
    const emptyPromise = <T,>(): Promise<T[]> => Promise.resolve([]);

    const [lead, followUps, meetings, payments, quotations, stageHistory, tasks, contracts, invoices, attachments, assignments] = await Promise.all([
      // Lead itself — for the "created" event
      this.prisma.crmLead.findUnique({
        where: { id: leadId },
        select: { id: true, title: true, createdOn: true, createdBy: { select: { id: true, fullName: true } } },
      }),
      this.prisma.crmFollowUp.findMany({
        where: { leadId },
        select: { id: true, followUpDateTime: true, feedback: true, nextFollowUpDate: true, createdOn: true, user: { select: { id: true, fullName: true } } },
        orderBy: { createdOn: 'desc' },
      }),
      this.prisma.crmMeeting.findMany({
        where: { leadId },
        select: { id: true, title: true, meetingDateTime: true, meetingType: true, outcome: true, createdOn: true, bookedBy: { select: { id: true, fullName: true } } },
        orderBy: { createdOn: 'desc' },
      }),
      isAgent ? emptyPromise() : this.prisma.crmPayment.findMany({
        where: { leadId },
        select: { id: true, amount: true, currency: true, isPaid: true, paidOn: true, createdOn: true, createdBy: { select: { id: true, fullName: true } } },
        orderBy: { createdOn: 'desc' },
      }),
      isAgent ? emptyPromise() : this.prisma.crmQuotation.findMany({
        where: { leadId, isActive: true },
        select: { id: true, quotationNumber: true, status: true, totalAmount: true, currency: true, createdOn: true, sentOn: true, createdBy: { select: { id: true, fullName: true } } },
        orderBy: { createdOn: 'desc' },
      }),
      this.prisma.crmLeadStageHistory.findMany({
        where: { leadId },
        select: { id: true, changedOn: true, fromStage: { select: { name: true } }, toStage: { select: { name: true } }, changedBy: { select: { id: true, fullName: true } }, notes: true },
        orderBy: { changedOn: 'desc' },
      }),
      this.prisma.crmLeadTask.findMany({
        where: { leadId },
        select: { id: true, taskDetail: true, status: true, dueDate: true, createdOn: true, assignedTo: { select: { id: true, fullName: true } } },
        orderBy: { createdOn: 'desc' },
      }),
      isAgent ? emptyPromise() : this.prisma.crmContract.findMany({
        where: { leadId, isActive: true },
        select: { id: true, contractNumber: true, status: true, value: true, currency: true, createdOn: true, createdBy: { select: { id: true, fullName: true } } },
        orderBy: { createdOn: 'desc' },
      }),
      isAgent ? emptyPromise() : this.prisma.crmInvoice.findMany({
        where: { leadId, isActive: true },
        select: { id: true, invoiceNumber: true, status: true, totalAmount: true, currency: true, createdOn: true, createdBy: { select: { id: true, fullName: true } } },
        orderBy: { createdOn: 'desc' },
      }),
      this.prisma.crmLeadAttachment.findMany({
        where: { leadId },
        select: { id: true, originalName: true, fileType: true, fileSizeKb: true, uploadedOn: true, uploadedBy: { select: { id: true, fullName: true } } },
        orderBy: { uploadedOn: 'desc' },
      }),
      this.prisma.crmLeadAssignmentHistory.findMany({
        where: { leadId },
        select: {
          id: true, assignedOn: true, assignedRole: true, removedOn: true,
          assignedTo: { select: { id: true, fullName: true } },
          assignedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { assignedOn: 'desc' },
      }),
    ]);

    const activities: { type: string; date: string; data: any }[] = [];

    if (lead) activities.push({ type: 'Created', date: lead.createdOn.toISOString(), data: lead });
    followUps.forEach((f) => activities.push({ type: 'FollowUp', date: f.createdOn.toISOString(), data: f }));
    meetings.forEach((m) => activities.push({ type: 'Meeting', date: m.createdOn.toISOString(), data: m }));
    payments.forEach((p) => activities.push({ type: 'Payment', date: p.createdOn.toISOString(), data: p }));
    quotations.forEach((q) => activities.push({ type: 'Quotation', date: q.createdOn.toISOString(), data: q }));
    stageHistory.forEach((s) => activities.push({ type: 'StageChange', date: s.changedOn.toISOString(), data: s }));
    tasks.forEach((t) => activities.push({ type: 'Task', date: t.createdOn.toISOString(), data: t }));
    contracts.forEach((c) => activities.push({ type: 'Contract', date: c.createdOn.toISOString(), data: c }));
    invoices.forEach((i) => activities.push({ type: 'Invoice', date: i.createdOn.toISOString(), data: i }));
    attachments.forEach((a) => activities.push({ type: 'Attachment', date: a.uploadedOn.toISOString(), data: a }));
    assignments.forEach((a) => activities.push({ type: 'Assignment', date: a.assignedOn.toISOString(), data: a }));

    return activities.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }
}
