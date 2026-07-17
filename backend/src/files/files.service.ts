import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { join } from 'path';
import * as fs from 'fs';
import { PrismaService } from '../prisma/prisma.service';

interface JwtUser { sub: number; email: string; role: UserRole; }

@Injectable()
export class FilesService {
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
    const lead = await this.prisma.crmLead.findFirst({
      where: { id: leadId, isActive: true },
      select: { id: true, teamId: true, departmentId: true },
    });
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

  async listAttachments(leadId: number, user: JwtUser) {
    await this.assertLeadAccess(leadId, user);
    return this.prisma.crmLeadAttachment.findMany({
      where: { leadId },
      include: { uploadedBy: { select: { id: true, fullName: true } } },
      orderBy: { uploadedOn: 'desc' },
    });
  }

  async uploadAttachment(
    leadId: number,
    file: Express.Multer.File,
    user: JwtUser,
  ) {
    await this.assertLeadAccess(leadId, user);
    return this.prisma.crmLeadAttachment.create({
      data: {
        leadId,
        fileName: file.filename,
        originalName: file.originalname,
        fileType: file.mimetype,
        fileSizeKb: Math.ceil(file.size / 1024),
        uploadedById: user.sub,
      },
      include: { uploadedBy: { select: { id: true, fullName: true } } },
    });
  }

  async deleteAttachment(leadId: number, id: number, user: JwtUser) {
    await this.assertLeadAccess(leadId, user);
    const attachment = await this.prisma.crmLeadAttachment.findFirst({
      where: { id, leadId },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');

    // Only uploader or SA/Manager can delete
    if (
      user.role === UserRole.Agent &&
      attachment.uploadedById !== user.sub
    ) {
      throw new ForbiddenException('You can only delete your own attachments');
    }

    const filePath = join(process.cwd(), 'uploads', 'attachments', attachment.fileName);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    return this.prisma.crmLeadAttachment.delete({ where: { id } });
  }

  getFilePath(fileName: string) {
    return join(process.cwd(), 'uploads', 'attachments', fileName);
  }
}
