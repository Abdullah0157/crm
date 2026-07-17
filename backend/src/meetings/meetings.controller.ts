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

import { MeetingsService } from './meetings.service';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('meetings')
export class MeetingsController {
  constructor(private readonly meetingsService: MeetingsService) {}

  @Get()
  findAll(
    @Query('leadId') leadId: string | undefined,
    @Request() req: any,
  ) {
    if (leadId) {
      return this.meetingsService.findAllForLead(parseInt(leadId, 10), req.user);
    }
    return this.meetingsService.findAll(req.user);
  }

  @Post()
  create(@Body() dto: CreateMeetingDto, @Request() req: any) {
    return this.meetingsService.create(dto, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMeetingDto,
    @Request() req: any,
  ) {
    return this.meetingsService.update(id, dto, req.user);
  }

  @Patch(':id/outcome')
  setOutcome(
    @Param('id', ParseIntPipe) id: number,
    @Body('outcome') outcome: string,
    @Request() req: any,
  ) {
    return this.meetingsService.setOutcome(id, outcome, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.meetingsService.remove(id, req.user);
  }
}
