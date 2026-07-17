import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomFieldDto, UpdateCustomFieldDto, SetCustomFieldValueDto } from './custom-fields.dto';

interface JwtUser { sub: number; role: UserRole; }

@Injectable()
export class CustomFieldsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(entity?: string) {
    return this.prisma.crmCustomField.findMany({
      where: { ...(entity ? { entity } : {}), isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdOn: 'asc' }],
    });
  }

  async findAllAdmin(entity?: string) {
    return this.prisma.crmCustomField.findMany({
      where: entity ? { entity } : {},
      orderBy: [{ sortOrder: 'asc' }, { createdOn: 'asc' }],
    });
  }

  async create(dto: CreateCustomFieldDto, user: JwtUser) {
    if (user.role !== UserRole.SuperAdmin) throw new ForbiddenException('SuperAdmin only');
    return this.prisma.crmCustomField.create({ data: { ...dto } });
  }

  async update(id: number, dto: UpdateCustomFieldDto, user: JwtUser) {
    if (user.role !== UserRole.SuperAdmin) throw new ForbiddenException('SuperAdmin only');
    const field = await this.prisma.crmCustomField.findUnique({ where: { id } });
    if (!field) throw new NotFoundException('Custom field not found');
    return this.prisma.crmCustomField.update({ where: { id }, data: dto });
  }

  async remove(id: number, user: JwtUser) {
    if (user.role !== UserRole.SuperAdmin) throw new ForbiddenException('SuperAdmin only');
    const field = await this.prisma.crmCustomField.findUnique({ where: { id } });
    if (!field) throw new NotFoundException('Custom field not found');
    return this.prisma.crmCustomField.delete({ where: { id } });
  }

  async getValuesForLead(leadId: number) {
    const fields = await this.prisma.crmCustomField.findMany({
      where: { entity: 'LEAD', isActive: true },
      orderBy: [{ sortOrder: 'asc' }],
    });
    const values = await this.prisma.crmCustomFieldValue.findMany({
      where: { entityId: leadId, customField: { entity: 'LEAD' } },
    });
    const valueMap = new Map(values.map((v) => [v.customFieldId, v.value]));
    return fields.map((f) => ({ ...f, value: valueMap.get(f.id) ?? null }));
  }

  async setValue(customFieldId: number, entityId: number, dto: SetCustomFieldValueDto) {
    return this.prisma.crmCustomFieldValue.upsert({
      where: { customFieldId_entityId: { customFieldId, entityId } },
      update: { value: dto.value ?? null },
      create: { customFieldId, entityId, value: dto.value ?? null },
    });
  }
}
