import {
  Controller,
  Get,
  Patch,
  Param,
  Request,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  findForUser(@Request() req: any) {
    return this.notificationsService.findForUser(req.user.sub);
  }

  @Get('unread-count')
  countUnread(@Request() req: any) {
    return this.notificationsService.countUnread(req.user.sub);
  }

  @Patch('read-all')
  markAllRead(@Request() req: any) {
    return this.notificationsService.markAllRead(req.user.sub);
  }

  @Patch(':id/read')
  markRead(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.notificationsService.markRead(id, req.user.sub);
  }
}
