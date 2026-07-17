import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/notifications' })
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token as string;
      const payload = this.jwtService.verify(token);
      const user = await this.prisma.crmUser.findUnique({
        where: { id: payload.sub },
        select: { isActive: true },
      });
      if (!user || !user.isActive) {
        client.disconnect();
        return;
      }
      client.data.userId = payload.sub;
      client.join(`user-${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(_client: Socket) {
    // cleanup handled automatically
  }

  notifyUser(userId: number, event: string, payload: unknown) {
    this.server.to(`user-${userId}`).emit(event, payload);
  }
}
