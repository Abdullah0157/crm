import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { CrmConfigService } from './crm-config.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';
import { CreateStageDto, UpdateStageDto } from './dto/stage.dto';
import { CreateSourceDto, UpdateSourceDto } from './dto/source.dto';
import { CreateServiceDto, UpdateServiceDto } from './dto/service.dto';
import { CreateLookupDto, UpdateLookupDto } from './dto/lookup.dto';

@UseGuards(JwtAuthGuard)
@Controller('config')
export class CrmConfigController {
  constructor(private readonly crmConfigService: CrmConfigService) {}

  // ─── Existing public read routes ─────────────────────────────────────────

  @Get('stages')
  getStages() {
    return this.crmConfigService.getStages();
  }

  @Get('sources')
  getSources() {
    return this.crmConfigService.getSources();
  }

  @Get('services')
  getServices() {
    return this.crmConfigService.getServices();
  }

  @Get('payment-structures')
  getPaymentStructures() {
    return this.crmConfigService.getPaymentStructures();
  }

  @Get('payment-methods')
  getPaymentMethods() {
    return this.crmConfigService.getPaymentMethods();
  }

  // ─── Stages ──────────────────────────────────────────────────────────────

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Get('stages/all')
  getAllStages() {
    return this.crmConfigService.getAllStages();
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Post('stages')
  createStage(@Body() dto: CreateStageDto) {
    return this.crmConfigService.createStage(dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('stages/:id')
  updateStage(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateStageDto) {
    return this.crmConfigService.updateStage(id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('stages/:id/toggle')
  toggleStage(@Param('id', ParseIntPipe) id: number) {
    return this.crmConfigService.toggleStage(id);
  }

  // ─── Sources ─────────────────────────────────────────────────────────────

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Get('sources/all')
  getAllSources() {
    return this.crmConfigService.getAllSources();
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Post('sources')
  createSource(@Body() dto: CreateSourceDto) {
    return this.crmConfigService.createSource(dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('sources/:id')
  updateSource(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSourceDto) {
    return this.crmConfigService.updateSource(id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('sources/:id/toggle')
  toggleSource(@Param('id', ParseIntPipe) id: number) {
    return this.crmConfigService.toggleSource(id);
  }

  // ─── Services ────────────────────────────────────────────────────────────

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Get('services/all')
  getAllServices() {
    return this.crmConfigService.getAllServices();
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Post('services')
  createService(@Body() dto: CreateServiceDto) {
    return this.crmConfigService.createService(dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('services/:id')
  updateService(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateServiceDto) {
    return this.crmConfigService.updateService(id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('services/:id/toggle')
  toggleService(@Param('id', ParseIntPipe) id: number) {
    return this.crmConfigService.toggleService(id);
  }

  // ─── Payment Structures ──────────────────────────────────────────────────

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Get('payment-structures/all')
  getAllPaymentStructures() {
    return this.crmConfigService.getAllPaymentStructures();
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Post('payment-structures')
  createPaymentStructure(@Body() dto: CreateLookupDto) {
    return this.crmConfigService.createPaymentStructure(dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('payment-structures/:id')
  updatePaymentStructure(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLookupDto,
  ) {
    return this.crmConfigService.updatePaymentStructure(id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('payment-structures/:id/toggle')
  togglePaymentStructure(@Param('id', ParseIntPipe) id: number) {
    return this.crmConfigService.togglePaymentStructure(id);
  }

  // ─── Payment Methods ─────────────────────────────────────────────────────

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Get('payment-methods/all')
  getAllPaymentMethods() {
    return this.crmConfigService.getAllPaymentMethods();
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Post('payment-methods')
  createPaymentMethod(@Body() dto: CreateLookupDto) {
    return this.crmConfigService.createPaymentMethod(dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('payment-methods/:id')
  updatePaymentMethod(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLookupDto,
  ) {
    return this.crmConfigService.updatePaymentMethod(id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.SuperAdmin)
  @Patch('payment-methods/:id/toggle')
  togglePaymentMethod(@Param('id', ParseIntPipe) id: number) {
    return this.crmConfigService.togglePaymentMethod(id);
  }
}
