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
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { QuotationsService } from './quotations.service';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto, UpdateQuotationStatusDto } from './dto/update-quotation.dto';

@UseGuards(JwtAuthGuard)
@Controller('quotations')
export class QuotationsController {
  constructor(private readonly quotationsService: QuotationsService) {}

  @Get()
  findAll(
    @Request() req: any,
    @Query('leadId') leadId?: string,
    @Query('status') status?: string,
    @Query('currency') currency?: string,
    @Query('search') search?: string,
  ) {
    return this.quotationsService.findAll(req.user, {
      leadId: leadId ? parseInt(leadId) : undefined,
      status,
      currency,
      search,
    });
  }

  @Get('lead/:leadId')
  findByLead(@Param('leadId', ParseIntPipe) leadId: number) {
    return this.quotationsService.findByLead(leadId);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.quotationsService.findOne(id, req.user);
  }

  @Post()
  create(@Body() dto: CreateQuotationDto, @Request() req: any) {
    return this.quotationsService.create(dto, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateQuotationDto,
    @Request() req: any,
  ) {
    return this.quotationsService.update(id, dto, req.user);
  }

  @Post(':id/send')
  send(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.quotationsService.send(id, req.user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateQuotationStatusDto,
    @Request() req: any,
  ) {
    return this.quotationsService.updateStatus(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.quotationsService.remove(id, req.user);
  }
}
