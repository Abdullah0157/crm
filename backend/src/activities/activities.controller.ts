import { Controller, Get, Param, ParseIntPipe, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ActivitiesService } from './activities.service';

@UseGuards(JwtAuthGuard)
@Controller('leads')
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Get(':leadId/activities')
  getLeadActivities(@Param('leadId', ParseIntPipe) leadId: number, @Request() req: any) {
    return this.activitiesService.getLeadActivities(leadId, req.user);
  }
}
