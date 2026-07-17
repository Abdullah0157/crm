import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

interface JwtUser {
  sub: number;
  email: string;
  role: UserRole;
}

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(user: JwtUser) {
    if (user.role === UserRole.SuperAdmin) {
      return this.prisma.crmDepartment.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      });
    }

    if (user.role === UserRole.Manager) {
      const assignments = await this.prisma.crmManagerDepartment.findMany({
        where: { userId: user.sub, isActive: true },
        select: { departmentId: true },
      });
      const ids = assignments.map((a) => a.departmentId);
      return this.prisma.crmDepartment.findMany({
        where: { id: { in: ids }, isActive: true },
        orderBy: { name: 'asc' },
      });
    }

    // Agent — only departments of teams they belong to
    const memberships = await this.prisma.crmTeamMember.findMany({
      where: { userId: user.sub, isActive: true },
      include: { team: { select: { departmentId: true } } },
    });
    const deptIds = [...new Set(memberships.map((m) => m.team.departmentId))];
    return this.prisma.crmDepartment.findMany({
      where: { id: { in: deptIds }, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  create(dto: CreateDepartmentDto) {
    return this.prisma.crmDepartment.create({
      data: dto,
    });
  }

  update(id: number, dto: UpdateDepartmentDto) {
    return this.prisma.crmDepartment.update({
      where: { id },
      data: dto,
    });
  }

  async findAllWithTeams(user: JwtUser) {
    if (user.role === UserRole.SuperAdmin) {
      return this.prisma.crmDepartment.findMany({
        orderBy: { name: 'asc' },
        include: {
          teams: { orderBy: { name: 'asc' } },
          managers: {
            where: { isActive: true },
            select: { id: true, userId: true },
          },
        },
      });
    }

    // Manager — scoped to their assigned departments
    const assignments = await this.prisma.crmManagerDepartment.findMany({
      where: { userId: user.sub, isActive: true },
      select: { departmentId: true },
    });
    const ids = assignments.map((a) => a.departmentId);
    return this.prisma.crmDepartment.findMany({
      where: { id: { in: ids } },
      orderBy: { name: 'asc' },
      include: {
        teams: { orderBy: { name: 'asc' } },
        managers: {
          where: { isActive: true },
          select: { id: true, userId: true },
        },
      },
    });
  }

  findManagers(departmentId: number) {
    return this.prisma.crmManagerDepartment.findMany({
      where: { departmentId, isActive: true },
      include: {
        user: { select: { id: true, fullName: true, email: true, workCode: true, role: true } },
      },
      orderBy: { assignedOn: 'desc' },
    });
  }

  assignManager(departmentId: number, userId: number) {
    return this.prisma.crmManagerDepartment.create({
      data: { departmentId, userId },
      include: {
        user: { select: { id: true, fullName: true, email: true, workCode: true, role: true } },
      },
    });
  }

  removeManagerAssignment(assignmentId: number) {
    return this.prisma.crmManagerDepartment.update({
      where: { id: assignmentId },
      data: { isActive: false },
    });
  }
}
