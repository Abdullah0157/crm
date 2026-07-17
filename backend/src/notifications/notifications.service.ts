import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async create(
    recipientId: number,
    title: string,
    message: string,
    type: NotificationType,
    referenceId?: number,
    referenceType?: string,
  ) {
    const saved = await this.prisma.crmNotification.create({
      data: {
        recipientId,
        title,
        message,
        type,
        referenceId,
        referenceType,
      },
    });

    this.gateway.notifyUser(recipientId, 'notification', saved);

    return saved;
  }

  async findForUser(userId: number) {
    return this.prisma.crmNotification.findMany({
      where: { recipientId: userId },
      orderBy: { createdOn: 'desc' },
      take: 30,
    });
  }

  async markRead(id: number, userId: number) {
    return this.prisma.crmNotification.update({
      where: { id, recipientId: userId },
      data: { isRead: true },
    });
  }

  async markAllRead(userId: number) {
    return this.prisma.crmNotification.updateMany({
      where: { recipientId: userId, isRead: false },
      data: { isRead: true },
    });
  }

  async countUnread(userId: number) {
    const count = await this.prisma.crmNotification.count({
      where: { recipientId: userId, isRead: false },
    });
    return { count };
  }
}
