import { BadRequestException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const BCRYPT_SALT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.crmUser.findMany({
      where: { isActive: true },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        workCode: true,
        isActive: true,
      },
      orderBy: { fullName: 'asc' },
    });
  }

  async create(dto: CreateUserDto) {
    const { password, ...rest } = dto;
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    return this.prisma.crmUser.create({
      data: {
        ...rest,
        passwordHash,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        workCode: true,
        isActive: true,
        createdOn: true,
      },
    });
  }

  async update(id: number, dto: UpdateUserDto) {
    const { password, ...rest } = dto;
    const data: Record<string, unknown> = { ...rest };

    if (password) {
      data.passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    }

    return this.prisma.crmUser.update({
      where: { id },
      data,
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        workCode: true,
        isActive: true,
        createdOn: true,
      },
    });
  }

  findAllIncludingInactive() {
    return this.prisma.crmUser.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        workCode: true,
        phone: true,
        isActive: true,
        createdOn: true,
      },
      orderBy: { fullName: 'asc' },
    });
  }

  async remove(id: number) {
    // Count all records that reference this user across the CRM.
    // If any exist, we cannot hard-delete (FK constraints would break, historical data would be lost).
    const [
      leadsAsAgent, leadsAsAssister, leadsCreated, leadsUpdated,
      paymentsCreated, invoicesCreated, quotationsCreated, contractsCreated,
      meetingsBooked, tasksAssigned, tasksAssignedBy,
      attachmentsUploaded,
      bidProfiles, connectsBudgetsCreated,
      stageHistoryChanged, followUpsAuthored,
      salesTargetsSet, commissionsSet, auditLogs,
    ] = await Promise.all([
      this.prisma.crmLead.count({ where: { agentId: id } }),
      this.prisma.crmLead.count({ where: { assisterId: id } }),
      this.prisma.crmLead.count({ where: { createdById: id } }),
      this.prisma.crmLead.count({ where: { updatedById: id } }),
      this.prisma.crmPayment.count({ where: { createdById: id } }),
      this.prisma.crmInvoice.count({ where: { createdById: id } }),
      this.prisma.crmQuotation.count({ where: { createdById: id } }),
      this.prisma.crmContract.count({ where: { createdById: id } }),
      this.prisma.crmMeeting.count({ where: { bookedById: id } }),
      this.prisma.crmLeadTask.count({ where: { assignedToId: id } }),
      this.prisma.crmLeadTask.count({ where: { assignedById: id } }),
      this.prisma.crmLeadAttachment.count({ where: { uploadedById: id } }),
      this.prisma.crmBidProfile.count({ where: { userId: id } }),
      this.prisma.crmConnectsBudget.count({ where: { createdById: id } }),
      this.prisma.crmLeadStageHistory.count({ where: { changedById: id } }),
      this.prisma.crmFollowUp.count({ where: { userId: id } }),
      this.prisma.crmSalesTarget.count({ where: { setById: id } }),
      this.prisma.crmCommission.count({ where: { setById: id } }),
      this.prisma.crmAuditLog.count({ where: { userId: id } }),
    ]);

    const totalRefs =
      leadsAsAgent + leadsAsAssister + leadsCreated + leadsUpdated +
      paymentsCreated + invoicesCreated + quotationsCreated + contractsCreated +
      meetingsBooked + tasksAssigned + tasksAssignedBy +
      attachmentsUploaded +
      bidProfiles + connectsBudgetsCreated +
      stageHistoryChanged + followUpsAuthored +
      salesTargetsSet + commissionsSet + auditLogs;

    if (totalRefs > 0) {
      throw new BadRequestException(
        `Cannot delete user: ${totalRefs} record(s) in the system reference this user (leads, payments, invoices, tasks, meetings, audit logs, etc.). Deactivate them instead to preserve historical data.`,
      );
    }

    // Safe to delete — clean up light assignments first (these don't leave orphans)
    await this.prisma.crmManagerDepartment.deleteMany({ where: { userId: id } });
    await this.prisma.crmTeamMember.deleteMany({ where: { userId: id } });
    await this.prisma.crmReminder.deleteMany({ where: { userId: id } });
    await this.prisma.crmNotification.deleteMany({ where: { recipientId: id } });
    await this.prisma.crmSalesTarget.deleteMany({ where: { userId: id } });
    await this.prisma.crmCommission.deleteMany({ where: { userId: id } });
    await this.prisma.crmConnectsBudget.deleteMany({ where: { agentId: id } });

    return this.prisma.crmUser.delete({ where: { id } });
  }
}
