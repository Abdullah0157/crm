import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReminderDto } from './dto/create-reminder.dto';

interface JwtUser { sub: number; email: string; role: UserRole; }

@Injectable()
export class RemindersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(user: JwtUser, query: { upcoming?: boolean; isRead?: boolean }) {
    const where: any = { userId: user.sub };

    if (query.isRead !== undefined) where.isRead = query.isRead;
    if (query.upcoming) where.remindAt = { gte: new Date() };

    return this.prisma.crmReminder.findMany({
      where,
      orderBy: { remindAt: 'asc' },
    });
  }

  async create(dto: CreateReminderDto, user: JwtUser) {
    return this.prisma.crmReminder.create({
      data: {
        userId: user.sub,
        title: dto.title,
        remindAt: new Date(dto.remindAt),
        entityType: dto.entityType ?? null,
        entityId: dto.entityId ?? null,
      },
    });
  }

  async markRead(id: number, user: JwtUser) {
    const reminder = await this.prisma.crmReminder.findFirst({
      where: { id, userId: user.sub },
    });
    if (!reminder) throw new NotFoundException('Reminder not found');
    return this.prisma.crmReminder.update({ where: { id }, data: { isRead: true } });
  }

  async remove(id: number, user: JwtUser) {
    const reminder = await this.prisma.crmReminder.findFirst({
      where: { id, userId: user.sub },
    });
    if (!reminder) throw new NotFoundException('Reminder not found');
    return this.prisma.crmReminder.delete({ where: { id } });
  }
}
