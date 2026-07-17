import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { MoveStageDto } from './dto/move-stage.dto';
import { FlagLeadDto } from './dto/flag-lead.dto';
import { LeadQueryDto } from './dto/lead-query.dto';
import { CreateFollowUpDto } from './dto/create-follow-up.dto';
import { CreateTaskDto } from './dto/create-task.dto';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

const LEAD_LIST_INCLUDE = {
  source: { select: { id: true, name: true, platform: true } },
  pipelineStage: { select: { id: true, name: true, bgColor: true } },
  agent: { select: { id: true, fullName: true, workCode: true } },
  assister: { select: { id: true, fullName: true } },
  team: { select: { id: true, name: true } },
  department: { select: { id: true, name: true } },
  bidProfile: { select: { id: true, profileName: true, platform: true } },
  createdBy: { select: { id: true, fullName: true, role: true } },
  services: {
    include: {
      service: { select: { id: true, name: true, category: true } },
    },
  },
} as const;

const LEAD_DETAIL_INCLUDE = {
  ...LEAD_LIST_INCLUDE,
  team: {
    select: {
      id: true,
      name: true,
      members: {
        where: { isActive: true },
        select: {
          id: true,
          crmRole: true,
          user: { select: { id: true, fullName: true, workCode: true } },
        },
        orderBy: { crmRole: 'asc' as const },
      },
    },
  },
  department: {
    select: {
      id: true,
      name: true,
      managers: {
        where: { isActive: true },
        select: {
          id: true,
          user: { select: { id: true, fullName: true, workCode: true } },
        },
      },
    },
  },
  stageHistory: {
    include: {
      fromStage: true,
      toStage: true,
      changedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { changedOn: 'desc' as const },
  },
  followUps: {
    include: {
      user: { select: { id: true, fullName: true } },
    },
    orderBy: { followUpDateTime: 'desc' as const },
  },
  tasks: {
    include: {
      assignedTo: { select: { id: true, fullName: true } },
      assignedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdOn: 'desc' as const },
  },
  meetings: {
    include: {
      bookedBy: { select: { id: true, fullName: true } },
      attendees: true,
    },
    orderBy: { meetingDateTime: 'desc' as const },
    where: { isActive: true },
  },
  payments: {
    include: {
      paymentStructure: true,
      paymentMethod: true,
      createdBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdOn: 'desc' as const },
  },
  attachments: {
    include: {
      uploadedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { uploadedOn: 'desc' as const },
  },
} as const;

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditLogsService,
  ) {}

  async findAll(user: JwtUser, query: LeadQueryDto) {
    // Build role-based filter
    let roleFilter: Record<string, unknown> = {};

    if (user.role === UserRole.Manager) {
      const managedDepts = await this.prisma.crmManagerDepartment.findMany({
        where: { userId: user.sub, isActive: true },
        select: { departmentId: true },
      });
      const deptIds = managedDepts.map((d) => d.departmentId);
      roleFilter = { departmentId: { in: deptIds } };
    } else if (user.role === UserRole.Agent) {
      const teamIds = await this.prisma.crmTeamMember
        .findMany({ where: { userId: user.sub, isActive: true }, select: { teamId: true } })
        .then((rows) => rows.map((r) => r.teamId));
      roleFilter = { teamId: { in: teamIds } };
    }

    // Build query filters
    const queryFilter: Record<string, unknown> = { isActive: true };

    if (query.pipelineStageId) queryFilter.pipelineStageId = query.pipelineStageId;
    if (query.teamId) queryFilter.teamId = query.teamId;
    if (query.departmentId) queryFilter.departmentId = query.departmentId;
    if (query.sourceId) queryFilter.sourceId = query.sourceId;
    if (query.agentId) queryFilter.agentId = query.agentId;
    if (query.isBad !== undefined) queryFilter.isBad = query.isBad;

    if (query.search) {
      queryFilter.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { clientName: { contains: query.search, mode: 'insensitive' } },
        { companyName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const where = Object.keys(roleFilter).length > 0
      ? { AND: [roleFilter, queryFilter] }
      : queryFilter;

    return this.prisma.crmLead.findMany({
      where,
      include: LEAD_LIST_INCLUDE,
      orderBy: { createdOn: 'desc' },
    });
  }

  async findOne(id: number, user: JwtUser) {
    const lead = await this.prisma.crmLead.findFirst({
      where: { id, isActive: true },
      include: LEAD_DETAIL_INCLUDE,
    });

    if (!lead) {
      throw new NotFoundException(`Lead #${id} not found`);
    }

    return lead;
  }

  async create(dto: CreateLeadDto, user: JwtUser) {
    const { serviceIds, agentId, ...rest } = dto;

    // Auto-set pipeline stage to "New Lead"
    const newLeadStage = await this.prisma.crmPipelineStage.findFirst({
      where: { name: { contains: 'New Lead', mode: 'insensitive' } },
    });
    if (!newLeadStage) {
      throw new Error('Pipeline stage "New Lead" not found. Please seed pipeline stages first.');
    }

    // If user is Agent, force agentId to their own id
    const resolvedAgentId =
      user.role === UserRole.Agent ? user.sub : (agentId ?? user.sub);

    const lead = await this.prisma.crmLead.create({
      data: {
        ...rest,
        agentId: resolvedAgentId,
        pipelineStageId: newLeadStage.id,
        createdById: user.sub,
      },
    });

    // Create service associations
    if (serviceIds && serviceIds.length > 0) {
      await this.prisma.crmLeadService.createMany({
        data: serviceIds.map((serviceId) => ({ leadId: lead.id, serviceId })),
        skipDuplicates: true,
      });
    }

    // Create initial stage history entry
    await this.prisma.crmLeadStageHistory.create({
      data: {
        leadId: lead.id,
        fromStageId: null,
        toStageId: newLeadStage.id,
        changedById: user.sub,
      },
    });

    const result = await this.prisma.crmLead.findUnique({
      where: { id: lead.id },
      include: LEAD_LIST_INCLUDE,
    });

    this.audit.log({ userId: user.sub, action: 'CREATE', module: 'Lead', entityId: lead.id, entityLabel: dto.title }).catch(() => {});

    return result;
  }

  async update(id: number, dto: UpdateLeadDto, user: JwtUser) {
    const existing = await this.prisma.crmLead.findFirst({
      where: { id, isActive: true },
    });

    if (!existing) {
      throw new NotFoundException(`Lead #${id} not found`);
    }

    const { serviceIds, ...rest } = dto;

    const updated = await this.prisma.crmLead.update({
      where: { id },
      data: {
        ...rest,
        updatedById: user.sub,
      },
      include: LEAD_LIST_INCLUDE,
    });

    this.audit.log({ userId: user.sub, action: 'UPDATE', module: 'Lead', entityId: id, entityLabel: existing.title }).catch(() => {});

    return updated;
  }

  async moveStage(id: number, dto: MoveStageDto, user: JwtUser) {
    const lead = await this.prisma.crmLead.findFirst({
      where: { id, isActive: true },
      include: { pipelineStage: true },
    });

    if (!lead) {
      throw new NotFoundException(`Lead #${id} not found`);
    }

    // No-op if already on the same stage
    if (lead.pipelineStageId === dto.toStageId) {
      return lead;
    }

    const toStage = await this.prisma.crmPipelineStage.findUnique({
      where: { id: dto.toStageId },
    });

    if (!toStage) {
      throw new NotFoundException(`Pipeline stage #${dto.toStageId} not found`);
    }

    const updateData: Record<string, unknown> = {
      pipelineStageId: dto.toStageId,
      updatedById: user.sub,
    };

    if (toStage.name === 'Contracted') {
      updateData.onboardedDate = new Date();
    }

    if (toStage.name === 'Lost' && dto.notes) {
      updateData.lostReason = dto.notes;
    }

    const [updatedLead] = await this.prisma.$transaction([
      this.prisma.crmLead.update({
        where: { id },
        data: updateData,
        include: LEAD_LIST_INCLUDE,
      }),
      this.prisma.crmLeadStageHistory.create({
        data: {
          leadId: id,
          fromStageId: lead.pipelineStageId,
          toStageId: dto.toStageId,
          changedById: user.sub,
          notes: dto.notes,
        },
      }),
    ]);

    // Notify all SuperAdmins about the stage change
    const superAdmins = await this.prisma.crmUser.findMany({
      where: { role: UserRole.SuperAdmin, isActive: true },
      select: { id: true },
    });
    await Promise.all(
      superAdmins.map((admin) =>
        this.notifications.create(
          admin.id,
          'Lead Stage Changed',
          `"${updatedLead.title}" moved to ${toStage.name}`,
          NotificationType.LeadStageChanged,
          id,
          'Lead',
        ),
      ),
    );

    this.audit.log({
      userId: user.sub,
      action: 'STATUS_CHANGE',
      module: 'Lead',
      entityId: id,
      entityLabel: updatedLead.title,
      meta: { from: lead.pipelineStage?.name, to: toStage.name },
    }).catch(() => {});

    return updatedLead;
  }

  async remove(id: number, user: JwtUser) {
    const existing = await this.prisma.crmLead.findFirst({
      where: { id, isActive: true },
    });

    if (!existing) {
      throw new NotFoundException(`Lead #${id} not found`);
    }

    const result = await this.prisma.crmLead.update({
      where: { id },
      data: { isActive: false, updatedById: user.sub },
    });

    this.audit.log({ userId: user.sub, action: 'DELETE', module: 'Lead', entityId: id, entityLabel: existing.title }).catch(() => {});

    return result;
  }

  // ── Follow-Up methods ──────────────────────────────────────────────────────

  async createFollowUp(leadId: number, dto: CreateFollowUpDto, user: JwtUser) {
    return this.prisma.crmFollowUp.create({
      data: {
        leadId,
        followUpDateTime: new Date(dto.followUpDateTime),
        feedback: dto.feedback,
        nextFollowUpDate: dto.nextFollowUpDate
          ? new Date(dto.nextFollowUpDate)
          : undefined,
        userId: user.sub,
      },
      include: {
        user: { select: { id: true, fullName: true } },
      },
    });
  }

  async findFollowUps(leadId: number) {
    return this.prisma.crmFollowUp.findMany({
      where: { leadId },
      include: {
        user: { select: { id: true, fullName: true } },
      },
      orderBy: { followUpDateTime: 'desc' },
    });
  }

  async removeFollowUp(leadId: number, followUpId: number, user: JwtUser) {
    return this.prisma.crmFollowUp.delete({
      where: { id: followUpId, leadId },
    });
  }

  // ── Task methods ───────────────────────────────────────────────────────────

  async createTask(leadId: number, dto: CreateTaskDto, user: JwtUser) {
    return this.prisma.crmLeadTask.create({
      data: {
        leadId,
        taskDetail: dto.taskDetail,
        assignedToId: dto.assignedToId,
        assignedById: user.sub,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        status: (dto.status ?? 'Pending') as any,
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        assignedBy: { select: { id: true, fullName: true } },
      },
    });
  }

  async findTasks(leadId: number) {
    return this.prisma.crmLeadTask.findMany({
      where: { leadId },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        assignedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdOn: 'desc' },
    });
  }

  async updateTaskStatus(
    leadId: number,
    taskId: number,
    status: 'Pending' | 'InProgress' | 'Done',
    user: JwtUser,
  ) {
    return this.prisma.crmLeadTask.update({
      where: { id: taskId, leadId },
      data: {
        status: status as any,
        completedOn: status === 'Done' ? new Date() : undefined,
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        assignedBy: { select: { id: true, fullName: true } },
      },
    });
  }

  async removeTask(leadId: number, taskId: number, user: JwtUser) {
    return this.prisma.crmLeadTask.delete({
      where: { id: taskId, leadId },
    });
  }

  // ── Flag / IsBad methods ───────────────────────────────────────────────────

  async flagLead(id: number, dto: FlagLeadDto, imageFilename: string | undefined, user: JwtUser) {
    const lead = await this.prisma.crmLead.findFirst({ where: { id, isActive: true } });
    if (!lead) throw new NotFoundException(`Lead #${id} not found`);

    const data: Record<string, unknown> = {
      isBad: dto.isBad,
      updatedById: user.sub,
    };

    if (dto.isBad) {
      if (dto.badRemarks) data.badRemarks = dto.badRemarks;
      if (imageFilename) data.badRemarkImg = `leads/${imageFilename}`;
    } else {
      data.badRemarks = null;
      data.badRemarkImg = null;
    }

    return this.prisma.crmLead.update({
      where: { id },
      data,
      include: LEAD_LIST_INCLUDE,
    });
  }
}
