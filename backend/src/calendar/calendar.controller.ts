import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CalendarService } from './calendar.service';

@UseGuards(JwtAuthGuard)
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get()
  getEvents(
    @Req() req: any,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    const now = new Date();
    const start = from ?? new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const end = to ?? new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();
    return this.calendarService.getEvents(req.user, start, end);
  }
}
