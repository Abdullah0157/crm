import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FollowUpsService } from './follow-ups.service';

@UseGuards(JwtAuthGuard)
@Controller('follow-ups')
export class FollowUpsController {
  constructor(private readonly followUpsService: FollowUpsService) {}

  @Get()
  findAll(
    @Request() req: any,
    @Query('agentId') agentId?: string,
    @Query('leadId') leadId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('upcoming') upcoming?: string,
  ) {
    return this.followUpsService.findAll(req.user, {
      agentId: agentId ? Number(agentId) : undefined,
      leadId: leadId ? Number(leadId) : undefined,
      fromDate,
      toDate,
      upcoming: upcoming === 'true',
    });
  }
}
