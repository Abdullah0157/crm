import {
  Body, Controller, Delete, Get, Param, ParseIntPipe,
  Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RemindersService } from './reminders.service';
import { CreateReminderDto } from './dto/create-reminder.dto';

@UseGuards(JwtAuthGuard)
@Controller('reminders')
export class RemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  @Get()
  findAll(@Req() req: any, @Query() query: any) {
    return this.remindersService.findAll(req.user, {
      upcoming: query.upcoming === 'true',
      isRead: query.isRead === 'true' ? true : query.isRead === 'false' ? false : undefined,
    });
  }

  @Post()
  create(@Body() dto: CreateReminderDto, @Req() req: any) {
    return this.remindersService.create(dto, req.user);
  }

  @Patch(':id/read')
  markRead(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.remindersService.markRead(id, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.remindersService.remove(id, req.user);
  }
}
