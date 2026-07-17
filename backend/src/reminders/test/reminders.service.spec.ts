import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { RemindersService } from '../reminders.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

const SA  = { sub: 1, email: 'sa@test.com',  role: UserRole.SuperAdmin };
const AGT = { sub: 3, email: 'agt@test.com', role: UserRole.Agent };

function buildPrisma() {
  return {
    crmReminder: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };
}

describe('RemindersService', () => {
  let service: RemindersService;
  let prisma: ReturnType<typeof buildPrisma>;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RemindersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(RemindersService);
  });

  it('findAll always scopes to current user', async () => {
    await service.findAll(AGT, {});
    expect(prisma.crmReminder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId: AGT.sub }) }),
    );
  });

  it('create stores reminder under current user', async () => {
    prisma.crmReminder.create.mockResolvedValue({ id: 1 });
    await service.create({ title: 'Test', remindAt: '2026-08-01T10:00:00.000Z' }, SA);
    expect(prisma.crmReminder.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ userId: SA.sub }) }),
    );
  });

  it('markRead throws NotFoundException if reminder belongs to another user', async () => {
    prisma.crmReminder.findFirst.mockResolvedValue(null);
    await expect(service.markRead(99, AGT)).rejects.toThrow(NotFoundException);
  });

  it('markRead updates isRead to true', async () => {
    prisma.crmReminder.findFirst.mockResolvedValue({ id: 1, userId: AGT.sub });
    prisma.crmReminder.update.mockResolvedValue({ id: 1, isRead: true });
    await service.markRead(1, AGT);
    expect(prisma.crmReminder.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { isRead: true } });
  });

  it('remove throws NotFoundException for other user\'s reminders', async () => {
    prisma.crmReminder.findFirst.mockResolvedValue(null);
    await expect(service.remove(99, AGT)).rejects.toThrow(NotFoundException);
  });
});
