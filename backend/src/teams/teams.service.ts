import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { TeamRole, UserRole } from '@prisma/client';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertManagerCanEditTeam(teamId: number, user: JwtUser) {
    if (user.role === UserRole.SuperAdmin) return;
    if (user.role !== UserRole.Manager) throw new ForbiddenException();

    const team = await this.prisma.crmTeam.findUnique({
      where: { id: teamId },
      select: { departmentId: true },
    });
    if (!team) throw new NotFoundException('Team not found');

    const assignment = await this.prisma.crmManagerDepartment.findFirst({
      where: {
        userId: user.sub,
        departmentId: team.departmentId,
        isActive: true,
      },
      select: { id: true },
    });
    if (!assignment) {
      throw new ForbiddenException('You are not a manager of this team\'s department');
    }
  }

  findAll(departmentId?: number) {
    return this.prisma.crmTeam.findMany({
      where: departmentId ? { departmentId } : undefined,
      include: { department: true },
      orderBy: { name: 'asc' },
    });
  }

  findMembers(teamId: number) {
    return this.prisma.crmTeamMember.findMany({
      where: { teamId, isActive: true },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            workCode: true,
            role: true,
          },
        },
      },
      orderBy: { crmRole: 'asc' },
    });
  }

  create(dto: CreateTeamDto) {
    return this.prisma.crmTeam.create({
      data: dto,
      include: { department: true },
    });
  }

  update(id: number, dto: UpdateTeamDto) {
    return this.prisma.crmTeam.update({
      where: { id },
      data: dto,
      include: { department: true },
    });
  }

  async addMember(teamId: number, dto: AddMemberDto, user: JwtUser) {
    await this.assertManagerCanEditTeam(teamId, user);

    const target = await this.prisma.crmUser.findUnique({
      where: { id: dto.userId },
      select: { role: true, isActive: true, fullName: true },
    });
    if (!target) throw new NotFoundException('User not found');
    if (!target.isActive) throw new BadRequestException('User is inactive');
    if (target.role !== UserRole.Agent) {
      throw new BadRequestException(
        `Only users with role "Agent" can be added as team members. ${target.fullName} has role "${target.role}".`,
      );
    }

    return this.prisma.crmTeamMember.create({
      data: {
        teamId,
        userId: dto.userId,
        crmRole: dto.crmRole,
      },
    });
  }

  async removeMember(teamId: number, memberId: number, user: JwtUser) {
    await this.assertManagerCanEditTeam(teamId, user);
    return this.prisma.crmTeamMember.update({
      where: { id: memberId },
      data: { isActive: false },
    });
  }

  findAllIncludingInactive(departmentId?: number) {
    return this.prisma.crmTeam.findMany({
      where: departmentId ? { departmentId } : undefined,
      include: {
        department: { select: { id: true, name: true } },
        members: {
          where: { isActive: true },
          include: {
            user: { select: { id: true, fullName: true, email: true, workCode: true } },
          },
          orderBy: { crmRole: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async updateMemberRole(teamId: number, memberId: number, crmRole: TeamRole, user: JwtUser) {
    await this.assertManagerCanEditTeam(teamId, user);
    return this.prisma.crmTeamMember.update({
      where: { id: memberId },
      data: { crmRole },
      include: {
        user: { select: { id: true, fullName: true, email: true, workCode: true } },
      },
    });
  }

  async remove(id: number) {
    const activeLeadsCount = await this.prisma.crmLead.count({ where: { teamId: id, isActive: true } });
    if (activeLeadsCount > 0) {
      throw new BadRequestException(
        `Cannot delete team: ${activeLeadsCount} active lead(s) are assigned to it. Reassign them first.`,
      );
    }

    // Unlink archived leads (teamId is now nullable — no data loss)
    await this.prisma.crmLead.updateMany({ where: { teamId: id, isActive: false }, data: { teamId: null } });

    await this.prisma.crmConnectsBudget.updateMany({ where: { teamId: id }, data: { teamId: null } });
    await this.prisma.crmSalesTarget.updateMany({ where: { teamId: id }, data: { teamId: null } });
    await this.prisma.crmTeamMember.deleteMany({ where: { teamId: id } });

    return this.prisma.crmTeam.delete({ where: { id } });
  }
}
