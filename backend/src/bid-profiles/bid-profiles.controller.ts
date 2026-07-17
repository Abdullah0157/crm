import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { BidProfilesService } from './bid-profiles.service';
import { CreateBidProfileDto } from './dto/create-bid-profile.dto';
import { UpdateBidProfileDto } from './dto/update-bid-profile.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@UseGuards(JwtAuthGuard)
@Controller('bid-profiles')
export class BidProfilesController {
  constructor(private readonly bidProfilesService: BidProfilesService) {}

  @Get()
  findAll(@Query('userId') userId?: string) {
    const parsedUserId = userId ? parseInt(userId, 10) : undefined;
    return this.bidProfilesService.findAll(parsedUserId);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Get('user/:userId')
  findForUser(@Param('userId', ParseIntPipe) userId: number) {
    return this.bidProfilesService.findForUser(userId);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Post()
  create(@Body() dto: CreateBidProfileDto) {
    return this.bidProfilesService.create(dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBidProfileDto,
  ) {
    return this.bidProfilesService.update(id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch(':id/toggle')
  toggle(@Param('id', ParseIntPipe) id: number) {
    return this.bidProfilesService.toggle(id);
  }
}
