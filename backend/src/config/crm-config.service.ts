import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStageDto, UpdateStageDto } from './dto/stage.dto';
import { CreateSourceDto, UpdateSourceDto } from './dto/source.dto';
import { CreateServiceDto, UpdateServiceDto } from './dto/service.dto';
import { CreateLookupDto, UpdateLookupDto } from './dto/lookup.dto';

@Injectable()
export class CrmConfigService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Existing public read methods ────────────────────────────────────────

  getStages() {
    return this.prisma.crmPipelineStage.findMany({
      orderBy: { displayOrder: 'asc' },
    });
  }

  getSources() {
    return this.prisma.crmSource.findMany({
      where: { isActive: true },
      orderBy: [{ platform: 'asc' }, { name: 'asc' }],
    });
  }

  getServices() {
    return this.prisma.crmService.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  getPaymentStructures() {
    return this.prisma.crmPaymentStructure.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  getPaymentMethods() {
    return this.prisma.crmPaymentMethod.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  // ─── Stages ──────────────────────────────────────────────────────────────

  getAllStages() {
    return this.prisma.crmPipelineStage.findMany({
      orderBy: { displayOrder: 'asc' },
    });
  }

  createStage(dto: CreateStageDto) {
    return this.prisma.crmPipelineStage.create({ data: dto });
  }

  updateStage(id: number, dto: UpdateStageDto) {
    return this.prisma.crmPipelineStage.update({
      where: { id },
      data: dto,
    });
  }

  async toggleStage(id: number) {
    const stage = await this.prisma.crmPipelineStage.findUnique({ where: { id } });
    if (!stage) throw new NotFoundException(`Stage ${id} not found`);
    return this.prisma.crmPipelineStage.update({
      where: { id },
      data: { isActive: !stage.isActive },
    });
  }

  // ─── Sources ─────────────────────────────────────────────────────────────

  getAllSources() {
    return this.prisma.crmSource.findMany({
      orderBy: [{ platform: 'asc' }, { name: 'asc' }],
    });
  }

  createSource(dto: CreateSourceDto) {
    return this.prisma.crmSource.create({ data: dto });
  }

  updateSource(id: number, dto: UpdateSourceDto) {
    return this.prisma.crmSource.update({
      where: { id },
      data: dto,
    });
  }

  async toggleSource(id: number) {
    const source = await this.prisma.crmSource.findUnique({ where: { id } });
    if (!source) throw new NotFoundException(`Source ${id} not found`);
    return this.prisma.crmSource.update({
      where: { id },
      data: { isActive: !source.isActive },
    });
  }

  // ─── Services ────────────────────────────────────────────────────────────

  getAllServices() {
    return this.prisma.crmService.findMany({
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  createService(dto: CreateServiceDto) {
    return this.prisma.crmService.create({ data: dto });
  }

  updateService(id: number, dto: UpdateServiceDto) {
    return this.prisma.crmService.update({
      where: { id },
      data: dto,
    });
  }

  async toggleService(id: number) {
    const service = await this.prisma.crmService.findUnique({ where: { id } });
    if (!service) throw new NotFoundException(`Service ${id} not found`);
    return this.prisma.crmService.update({
      where: { id },
      data: { isActive: !service.isActive },
    });
  }

  // ─── Payment Structures ──────────────────────────────────────────────────

  getAllPaymentStructures() {
    return this.prisma.crmPaymentStructure.findMany({
      orderBy: { name: 'asc' },
    });
  }

  createPaymentStructure(dto: CreateLookupDto) {
    return this.prisma.crmPaymentStructure.create({ data: dto });
  }

  updatePaymentStructure(id: number, dto: UpdateLookupDto) {
    return this.prisma.crmPaymentStructure.update({
      where: { id },
      data: dto,
    });
  }

  async togglePaymentStructure(id: number) {
    const record = await this.prisma.crmPaymentStructure.findUnique({ where: { id } });
    if (!record) throw new NotFoundException(`PaymentStructure ${id} not found`);
    return this.prisma.crmPaymentStructure.update({
      where: { id },
      data: { isActive: !record.isActive },
    });
  }

  // ─── Payment Methods ─────────────────────────────────────────────────────

  getAllPaymentMethods() {
    return this.prisma.crmPaymentMethod.findMany({
      orderBy: { name: 'asc' },
    });
  }

  createPaymentMethod(dto: CreateLookupDto) {
    return this.prisma.crmPaymentMethod.create({ data: dto });
  }

  updatePaymentMethod(id: number, dto: UpdateLookupDto) {
    return this.prisma.crmPaymentMethod.update({
      where: { id },
      data: dto,
    });
  }

  async togglePaymentMethod(id: number) {
    const record = await this.prisma.crmPaymentMethod.findUnique({ where: { id } });
    if (!record) throw new NotFoundException(`PaymentMethod ${id} not found`);
    return this.prisma.crmPaymentMethod.update({
      where: { id },
      data: { isActive: !record.isActive },
    });
  }
}
