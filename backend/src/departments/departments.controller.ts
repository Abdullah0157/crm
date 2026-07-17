import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  ParseIntPipe,
  UseGuards,
  Request,
} from '@nestjs/common';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { AssignManagerDto } from './dto/assign-manager.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@UseGuards(JwtAuthGuard)
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Get()
  findAll(@Request() req: any) {
    return this.departmentsService.findAll(req.user);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  create(@Body() dto: CreateDepartmentDto) {
    return this.departmentsService.create(dto);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDepartmentDto) {
    return this.departmentsService.update(id, dto);
  }

  @Get('all')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin, UserRole.Manager)
  findAllWithTeams(@Request() req: any) {
    return this.departmentsService.findAllWithTeams(req.user);
  }

  @Get(':id/managers')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin, UserRole.Manager)
  findManagers(@Param('id', ParseIntPipe) id: number) {
    return this.departmentsService.findManagers(id);
  }

  @Post(':id/managers')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  assignManager(@Param('id', ParseIntPipe) id: number, @Body() dto: AssignManagerDto) {
    return this.departmentsService.assignManager(id, dto.userId);
  }

  @Delete(':id/managers/:assignmentId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  removeManagerAssignment(@Param('assignmentId', ParseIntPipe) assignmentId: number) {
    return this.departmentsService.removeManagerAssignment(assignmentId);
  }
}
