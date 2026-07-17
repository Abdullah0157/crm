import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

interface JwtUser { sub: number; email: string; role: UserRole; }

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(user: JwtUser) {
    const u = await this.prisma.crmUser.findUnique({
      where: { id: user.sub },
      select: {
        id: true, fullName: true, email: true, role: true,
        workCode: true, phone: true, profileImage: true, createdOn: true,
        teamMemberships: {
          where: { isActive: true },
          select: {
            id: true, crmRole: true,
            team: {
              select: {
                id: true, name: true, isActive: true,
                department: { select: { id: true, name: true, isActive: true } },
              },
            },
          },
        },
        managedDepartments: {
          where: { isActive: true },
          select: {
            id: true,
            department: { select: { id: true, name: true, isActive: true } },
          },
        },
      },
    });
    if (!u) throw new NotFoundException('User not found');
    return u;
  }

  async updateProfile(user: JwtUser, dto: { fullName?: string; phone?: string; profileImage?: string }) {
    return this.prisma.crmUser.update({
      where: { id: user.sub },
      data: {
        ...(dto.fullName !== undefined && { fullName: dto.fullName }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.profileImage !== undefined && { profileImage: dto.profileImage }),
      },
      select: { id: true, fullName: true, email: true, role: true, workCode: true, phone: true, profileImage: true },
    });
  }

  async changePassword(user: JwtUser, dto: { currentPassword: string; newPassword: string }) {
    const u = await this.prisma.crmUser.findUnique({ where: { id: user.sub } });
    if (!u) throw new NotFoundException('User not found');

    const valid = await bcrypt.compare(dto.currentPassword, u.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect');

    const hash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.crmUser.update({ where: { id: user.sub }, data: { passwordHash: hash } });
    return { message: 'Password changed successfully' };
  }
}
