import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  Request,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { SalesTargetsService } from './sales-targets.service';
import { CreateSalesTargetDto } from './dto/create-sales-target.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('sales-targets')
export class SalesTargetsController {
  constructor(private readonly salesTargetsService: SalesTargetsService) {}

  @Get()
  findAll(
    @Query('userId') userId: string | undefined,
    @Query('month') month: string | undefined,
    @Query('currency') currency: string | undefined,
    @Request() req: any,
  ) {
    return this.salesTargetsService.findAll(req.user, {
      userId: userId ? parseInt(userId, 10) : undefined,
      month,
      currency,
    });
  }

  @Post()
  create(@Body() dto: CreateSalesTargetDto, @Request() req: any) {
    return this.salesTargetsService.create(dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.salesTargetsService.remove(id, req.user);
  }
}
