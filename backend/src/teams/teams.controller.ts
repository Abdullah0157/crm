import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseIntPipe,
  UseGuards,
  Request,
} from '@nestjs/common';
import { TeamsService } from './teams.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@UseGuards(JwtAuthGuard)
@Controller('teams')
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get()
  findAll(@Query('departmentId') departmentId?: string) {
    const deptId = departmentId ? parseInt(departmentId, 10) : undefined;
    return this.teamsService.findAll(deptId);
  }

  @Get('all')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin, UserRole.Manager)
  findAllIncludingInactive(@Query('departmentId') departmentId?: string) {
    const deptId = departmentId ? parseInt(departmentId, 10) : undefined;
    return this.teamsService.findAllIncludingInactive(deptId);
  }

  @Get(':id/members')
  findMembers(@Param('id', ParseIntPipe) id: number) {
    return this.teamsService.findMembers(id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  create(@Body() dto: CreateTeamDto) {
    return this.teamsService.create(dto);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTeamDto) {
    return this.teamsService.update(id, dto);
  }

  @Post(':id/members')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin, UserRole.Manager)
  addMember(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddMemberDto,
    @Request() req: any,
  ) {
    return this.teamsService.addMember(id, dto, req.user);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.teamsService.remove(id);
  }

  @Delete(':id/members/:memberId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin, UserRole.Manager)
  removeMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @Request() req: any,
  ) {
    return this.teamsService.removeMember(id, memberId, req.user);
  }

  @Patch(':id/members/:memberId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin, UserRole.Manager)
  updateMemberRole(
    @Param('id', ParseIntPipe) id: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @Body() dto: UpdateMemberRoleDto,
    @Request() req: any,
  ) {
    return this.teamsService.updateMemberRole(id, memberId, dto.crmRole, req.user);
  }
}
