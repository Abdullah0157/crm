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
import { CommissionsService } from './commissions.service';
import { CreateCommissionDto } from './dto/create-commission.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('commissions')
export class CommissionsController {
  constructor(private readonly commissionsService: CommissionsService) {}

  @Get()
  findAll(
    @Query('userId') userId: string | undefined,
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @Request() req: any,
  ) {
    return this.commissionsService.findAll(req.user, {
      userId: userId ? parseInt(userId, 10) : undefined,
      fromDate,
      toDate,
    });
  }

  @Post()
  create(@Body() dto: CreateCommissionDto, @Request() req: any) {
    return this.commissionsService.create(dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.commissionsService.remove(id, req.user);
  }
}
