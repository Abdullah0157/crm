import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CustomFieldsService } from './custom-fields.service';
import { CreateCustomFieldDto, UpdateCustomFieldDto, SetCustomFieldValueDto } from './custom-fields.dto';

@UseGuards(JwtAuthGuard)
@Controller('custom-fields')
export class CustomFieldsController {
  constructor(private readonly svc: CustomFieldsService) {}

  @Get()
  findAll(@Query('entity') entity?: string, @Request() req: any = {}) {
    const isAdmin = req.user?.role === 'SuperAdmin';
    return isAdmin ? this.svc.findAllAdmin(entity) : this.svc.findAll(entity);
  }

  @Post()
  create(@Body() dto: CreateCustomFieldDto, @Request() req: any) {
    return this.svc.create(dto, req.user);
  }

  @Get('lead/:leadId/values')
  getLeadValues(@Param('leadId', ParseIntPipe) leadId: number) {
    return this.svc.getValuesForLead(leadId);
  }

  @Patch('lead/:leadId/values/:fieldId')
  setValue(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('fieldId', ParseIntPipe) fieldId: number,
    @Body() dto: SetCustomFieldValueDto,
  ) {
    return this.svc.setValue(fieldId, leadId, dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCustomFieldDto,
    @Request() req: any,
  ) {
    return this.svc.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.svc.remove(id, req.user);
  }
}
