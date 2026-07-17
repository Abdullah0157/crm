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
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { MoveStageDto } from './dto/move-stage.dto';
import { FlagLeadDto } from './dto/flag-lead.dto';
import { LeadQueryDto } from './dto/lead-query.dto';
import { CreateFollowUpDto } from './dto/create-follow-up.dto';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get()
  findAll(@Request() req: any, @Query() query: LeadQueryDto) {
    return this.leadsService.findAll(req.user, query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.leadsService.findOne(id, req.user);
  }

  @Post()
  create(@Body() dto: CreateLeadDto, @Request() req: any) {
    return this.leadsService.create(dto, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLeadDto,
    @Request() req: any,
  ) {
    return this.leadsService.update(id, dto, req.user);
  }

  @Patch(':id/stage')
  moveStage(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MoveStageDto,
    @Request() req: any,
  ) {
    return this.leadsService.moveStage(id, dto, req.user);
  }

  @Patch(':id/flag')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: diskStorage({
        destination: join(process.cwd(), 'uploads', 'leads'),
        filename: (_req, file, cb) => {
          const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          cb(null, `${unique}${extname(file.originalname)}`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        cb(null, /image\/(jpeg|png|gif|webp)/.test(file.mimetype));
      },
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  flagLead(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FlagLeadDto,
    @UploadedFile() image: Express.Multer.File | undefined,
    @Request() req: any,
  ) {
    return this.leadsService.flagLead(id, dto, image?.filename, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.leadsService.remove(id, req.user);
  }

  // ── Follow-up sub-routes ───────────────────────────────────────────────────

  @Get(':leadId/follow-ups')
  findFollowUps(@Param('leadId', ParseIntPipe) leadId: number) {
    return this.leadsService.findFollowUps(leadId);
  }

  @Post(':leadId/follow-ups')
  createFollowUp(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Body() dto: CreateFollowUpDto,
    @Request() req: any,
  ) {
    return this.leadsService.createFollowUp(leadId, dto, req.user);
  }

  @Delete(':leadId/follow-ups/:id')
  removeFollowUp(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('id', ParseIntPipe) id: number,
    @Request() req: any,
  ) {
    return this.leadsService.removeFollowUp(leadId, id, req.user);
  }

  // ── Task sub-routes ────────────────────────────────────────────────────────

  @Get(':leadId/tasks')
  findTasks(@Param('leadId', ParseIntPipe) leadId: number) {
    return this.leadsService.findTasks(leadId);
  }

  @Post(':leadId/tasks')
  createTask(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Body() dto: CreateTaskDto,
    @Request() req: any,
  ) {
    return this.leadsService.createTask(leadId, dto, req.user);
  }

  @Patch(':leadId/tasks/:id/status')
  updateTaskStatus(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTaskStatusDto,
    @Request() req: any,
  ) {
    return this.leadsService.updateTaskStatus(leadId, id, dto.status, req.user);
  }

  @Delete(':leadId/tasks/:id')
  removeTask(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('id', ParseIntPipe) id: number,
    @Request() req: any,
  ) {
    return this.leadsService.removeTask(leadId, id, req.user);
  }
}
