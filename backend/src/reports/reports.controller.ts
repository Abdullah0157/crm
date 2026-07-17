import { Controller, Get, Param, ParseIntPipe, Query, Request, UseGuards } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  getSummary(
    @Request() req: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getSummary(req.user, { startDate, endDate });
  }

  @Get('agents')
  getAgentPerformance(
    @Request() req: any,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.reportsService.getAgentPerformance(req.user, { startDate, endDate });
  }

  @Get('pipeline')
  getPipelineFunnel(@Request() req: any) {
    return this.reportsService.getPipelineFunnel(req.user);
  }

  // ── Hierarchical drill-down ──────────────────────────────────────────────

  @Get('departments')
  getDepartmentReports(@Request() req: any) {
    return this.reportsService.getDepartmentReports(req.user);
  }

  @Get('departments/:id/teams')
  getTeamReports(
    @Param('id', ParseIntPipe) departmentId: number,
    @Request() req: any,
  ) {
    return this.reportsService.getTeamReports(departmentId, req.user);
  }

  @Get('teams/:id/members')
  getMemberReports(
    @Param('id', ParseIntPipe) teamId: number,
    @Request() req: any,
  ) {
    return this.reportsService.getMemberReports(teamId, req.user);
  }

  @Get('members/:userId/leads')
  getMemberLeads(
    @Param('userId', ParseIntPipe) userId: number,
    @Request() req: any,
  ) {
    return this.reportsService.getMemberLeads(userId, req.user);
  }
}
