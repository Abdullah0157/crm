import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ConnectsBudgetService } from './connects-budget.service';
import { CreateConnectsBudgetDto } from './dto/create-connects-budget.dto';
import { UpdateConnectsBudgetDto } from './dto/update-connects-budget.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('connects-budget')
export class ConnectsBudgetController {
  constructor(private readonly service: ConnectsBudgetService) {}

  @Get()
  findAll(@Request() req: any) {
    return this.service.findAll(req.user);
  }

  @Post()
  create(@Body() dto: CreateConnectsBudgetDto, @Request() req: any) {
    return this.service.create(dto, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConnectsBudgetDto,
    @Request() req: any,
  ) {
    return this.service.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.service.remove(id, req.user);
  }
}
