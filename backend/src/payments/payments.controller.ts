import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Request,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  findAll(
    @Query('leadId') leadId: string | undefined,
    @Request() req: any,
  ) {
    if (leadId) {
      return this.paymentsService.findAllForLead(parseInt(leadId, 10), req.user);
    }
    return this.paymentsService.findAll(req.user);
  }

  @Post()
  create(@Body() dto: CreatePaymentDto, @Request() req: any) {
    return this.paymentsService.create(dto, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePaymentDto,
    @Request() req: any,
  ) {
    return this.paymentsService.update(id, dto, req.user);
  }

  @Patch(':id/mark-paid')
  markPaid(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.paymentsService.markPaid(id, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.paymentsService.remove(id, req.user);
  }
}
