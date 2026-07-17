import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FilesService } from './files.service';

@UseGuards(JwtAuthGuard)
@Controller('leads/:leadId/attachments')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Get()
  list(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Req() req: any,
  ) {
    return this.filesService.listAttachments(leadId, req.user);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (req, file, cb) => {
          const { mkdirSync } = require('fs');
          const { join } = require('path');
          const dir = join(process.cwd(), 'uploads', 'attachments');
          mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => {
          const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          cb(null, `${unique}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
    }),
  )
  upload(
    @Param('leadId', ParseIntPipe) leadId: number,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    return this.filesService.uploadAttachment(leadId, file, req.user);
  }

  @Get(':id/download')
  async download(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const attachments = await this.filesService.listAttachments(leadId, req.user);
    const att = attachments.find((a) => a.id === id);
    if (!att) return res.status(404).json({ message: 'Not found' });
    const filePath = this.filesService.getFilePath(att.fileName);
    res.download(filePath, att.originalName);
  }

  @Delete(':id')
  delete(
    @Param('leadId', ParseIntPipe) leadId: number,
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    return this.filesService.deleteAttachment(leadId, id, req.user);
  }
}
