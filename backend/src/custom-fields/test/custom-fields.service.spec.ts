import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CustomFieldsService } from '../custom-fields.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, role: UserRole.SuperAdmin };
const MGR = { sub: 2, role: UserRole.Manager };
const AGT = { sub: 3, role: UserRole.Agent };

const FIELD = { id: 1, label: 'Region', fieldType: 'TEXT', entity: 'LEAD', isRequired: false, isActive: true };

function buildPrisma() {
  return {
    crmCustomField: {
      findMany: jest.fn().mockResolvedValue([FIELD]),
      findUnique: jest.fn().mockResolvedValue(FIELD),
      create: jest.fn().mockResolvedValue({ id: 2, label: 'Priority Score', fieldType: 'NUMBER' }),
      update: jest.fn().mockResolvedValue({ ...FIELD, label: 'Updated' }),
      delete: jest.fn().mockResolvedValue(FIELD),
    },
    crmCustomFieldValue: {
      findMany: jest.fn().mockResolvedValue([
        { id: 10, customFieldId: 1, entityId: 42, value: 'EMEA' },
      ]),
      upsert: jest.fn().mockResolvedValue({ id: 10, customFieldId: 1, entityId: 42, value: 'APAC' }),
    },
  };
}

describe('CustomFieldsService', () => {
  let service: CustomFieldsService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomFieldsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CustomFieldsService);
  });

  // ── Requirement 5: All roles can read, only SA can write ────────────────────

  describe('findAll — all roles', () => {
    it('returns only active fields', async () => {
      await service.findAll();
      const call = (prisma.crmCustomField.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.isActive).toBe(true);
    });

    it('can filter by entity type', async () => {
      await service.findAll('LEAD');
      const call = (prisma.crmCustomField.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.entity).toBe('LEAD');
    });

    it('no role check — all three roles can call findAll', async () => {
      await expect(service.findAll()).resolves.toBeDefined();
    });
  });

  describe('findAllAdmin — includes inactive fields', () => {
    it('does not filter by isActive', async () => {
      await service.findAllAdmin();
      const call = (prisma.crmCustomField.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where?.isActive).toBeUndefined();
    });
  });

  describe('create — SuperAdmin only (req 5)', () => {
    const dto = { name: 'priority_score', label: 'Priority Score', fieldType: 'NUMBER', entity: 'LEAD', isRequired: false } as any;

    it('SuperAdmin can create a custom field', async () => {
      await expect(service.create(dto, SA)).resolves.toMatchObject({ id: 2 });
      expect(prisma.crmCustomField.create).toHaveBeenCalled();
    });

    it('Manager cannot create a custom field', async () => {
      await expect(service.create(dto, MGR)).rejects.toThrow(ForbiddenException);
    });

    it('Agent cannot create a custom field', async () => {
      await expect(service.create(dto, AGT)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('update — SuperAdmin only (req 5)', () => {
    it('SuperAdmin can update a custom field', async () => {
      await expect(service.update(1, { label: 'Updated' }, SA)).resolves.toMatchObject({ label: 'Updated' });
      expect(prisma.crmCustomField.update).toHaveBeenCalled();
    });

    it('Manager cannot update a custom field', async () => {
      await expect(service.update(1, { label: 'X' }, MGR)).rejects.toThrow(ForbiddenException);
    });

    it('Agent cannot update a custom field', async () => {
      await expect(service.update(1, { label: 'X' }, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when field does not exist', async () => {
      prisma.crmCustomField.findUnique = jest.fn().mockResolvedValue(null);
      await expect(service.update(99, { label: 'X' }, SA)).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove — SuperAdmin only (req 5)', () => {
    it('SuperAdmin can delete a custom field', async () => {
      await expect(service.remove(1, SA)).resolves.toBeDefined();
      expect(prisma.crmCustomField.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('Manager cannot delete a custom field', async () => {
      await expect(service.remove(1, MGR)).rejects.toThrow(ForbiddenException);
    });

    it('Agent cannot delete a custom field', async () => {
      await expect(service.remove(1, AGT)).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when field does not exist', async () => {
      prisma.crmCustomField.findUnique = jest.fn().mockResolvedValue(null);
      await expect(service.remove(99, SA)).rejects.toThrow(NotFoundException);
    });
  });

  // ── Requirement 5: All roles can read and set values on leads ───────────────

  describe('getValuesForLead — all roles accessible', () => {
    it('returns field definitions merged with stored values', async () => {
      const result = await service.getValuesForLead(42);
      expect(result).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: 1, value: 'EMEA' }),
        ]),
      );
    });

    it('returns null for fields with no stored value', async () => {
      prisma.crmCustomFieldValue.findMany = jest.fn().mockResolvedValue([]);
      const result = await service.getValuesForLead(42);
      expect(result[0].value).toBeNull();
    });

    it('queries only LEAD entity fields', async () => {
      await service.getValuesForLead(42);
      const call = (prisma.crmCustomField.findMany as jest.Mock).mock.calls[0][0];
      expect(call.where.entity).toBe('LEAD');
    });
  });

  describe('setValue — all roles can set values', () => {
    it('upserts a field value for a lead', async () => {
      await expect(service.setValue(1, 42, { value: 'APAC' })).resolves.toMatchObject({ value: 'APAC' });
      expect(prisma.crmCustomFieldValue.upsert).toHaveBeenCalled();
    });

    it('passes correct composite key to upsert', async () => {
      await service.setValue(1, 42, { value: 'APAC' });
      const upsertCall = (prisma.crmCustomFieldValue.upsert as jest.Mock).mock.calls[0][0];
      expect(upsertCall.where.customFieldId_entityId).toEqual({ customFieldId: 1, entityId: 42 });
    });

    it('clears a value when null is provided', async () => {
      prisma.crmCustomFieldValue.upsert = jest.fn().mockResolvedValue({ customFieldId: 1, entityId: 42, value: null });
      const result = await service.setValue(1, 42, { value: null as any });
      expect(result.value).toBeNull();
    });
  });
});
