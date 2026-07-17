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
import { InvoicesService } from './invoices.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto, UpdateInvoiceStatusDto } from './dto/update-invoice.dto';

@UseGuards(JwtAuthGuard)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  findAll(
    @Request() req: any,
    @Query('leadId') leadId?: string,
    @Query('status') status?: string,
    @Query('currency') currency?: string,
    @Query('search') search?: string,
  ) {
    return this.invoicesService.findAll(req.user, {
      leadId: leadId ? parseInt(leadId) : undefined,
      status,
      currency,
      search,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.invoicesService.findOne(id, req.user);
  }

  @Post()
  create(@Body() dto: CreateInvoiceDto, @Request() req: any) {
    return this.invoicesService.create(dto, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceDto,
    @Request() req: any,
  ) {
    return this.invoicesService.update(id, dto, req.user);
  }

  @Post(':id/send')
  send(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.invoicesService.send(id, req.user);
  }

  @Post(':id/mark-paid')
  markPaid(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.invoicesService.markPaid(id, req.user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceStatusDto,
    @Request() req: any,
  ) {
    return this.invoicesService.updateStatus(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.invoicesService.remove(id, req.user);
  }
}
