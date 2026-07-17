import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ClientsService } from './clients.service';

@UseGuards(JwtAuthGuard)
@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  findAll(
    @Request() req: any,
    @Query('search') search?: string,
    @Query('departmentId') departmentId?: string,
    @Query('agentId') agentId?: string,
  ) {
    return this.clientsService.findAll(req.user, {
      search,
      departmentId: departmentId ? parseInt(departmentId) : undefined,
      agentId: agentId ? parseInt(agentId) : undefined,
    });
  }
}
