import {
  Body, Controller, Delete, Get, Param, ParseIntPipe,
  Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ContractsService } from './contracts.service';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto, UpdateContractStatusDto } from './dto/update-contract.dto';

@UseGuards(JwtAuthGuard)
@Controller('contracts')
export class ContractsController {
  constructor(private readonly contractsService: ContractsService) {}

  @Get()
  findAll(@Req() req: any, @Query() query: any) {
    return this.contractsService.findAll(req.user, {
      leadId: query.leadId ? +query.leadId : undefined,
      status: query.status,
      search: query.search,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.contractsService.findOne(id, req.user);
  }

  @Post()
  create(@Body() dto: CreateContractDto, @Req() req: any) {
    return this.contractsService.create(dto, req.user);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateContractDto, @Req() req: any) {
    return this.contractsService.update(id, dto, req.user);
  }

  @Patch(':id/status')
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateContractStatusDto, @Req() req: any) {
    return this.contractsService.updateStatus(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.contractsService.remove(id, req.user);
  }
}
