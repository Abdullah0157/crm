import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBidProfileDto } from './dto/create-bid-profile.dto';
import { UpdateBidProfileDto } from './dto/update-bid-profile.dto';

const BID_PROFILE_USER_SELECT = {
  user: { select: { id: true, fullName: true, workCode: true } },
} as const;

@Injectable()
export class BidProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId?: number) {
    if (userId) {
      return this.prisma.crmBidProfile.findMany({
        where: { userId, isActive: true },
        include: BID_PROFILE_USER_SELECT,
        orderBy: [{ platform: 'asc' }, { profileName: 'asc' }],
      });
    }

    return this.prisma.crmBidProfile.findMany({
      where: { isActive: true },
      include: BID_PROFILE_USER_SELECT,
      orderBy: [{ platform: 'asc' }, { profileName: 'asc' }],
    });
  }

  async findForUser(userId: number) {
    return this.prisma.crmBidProfile.findMany({
      where: { userId },
      include: BID_PROFILE_USER_SELECT,
      orderBy: [{ platform: 'asc' }, { profileName: 'asc' }],
    });
  }

  async create(dto: CreateBidProfileDto) {
    return this.prisma.crmBidProfile.create({
      data: {
        userId: dto.userId,
        platform: dto.platform,
        profileName: dto.profileName,
        profileUrl: dto.profileUrl,
        connectType: dto.connectType,
        isPremium: dto.isPremium,
        premiumAmount: dto.premiumAmount,
        premiumDate: dto.premiumDate ? new Date(dto.premiumDate) : undefined,
        memo: dto.memo,
      },
      include: BID_PROFILE_USER_SELECT,
    });
  }

  async update(id: number, dto: UpdateBidProfileDto) {
    const existing = await this.prisma.crmBidProfile.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Bid profile #${id} not found`);
    }

    const data: Record<string, unknown> = {};
    if (dto.userId !== undefined) data.userId = dto.userId;
    if (dto.platform !== undefined) data.platform = dto.platform;
    if (dto.profileName !== undefined) data.profileName = dto.profileName;
    if (dto.profileUrl !== undefined) data.profileUrl = dto.profileUrl;
    if (dto.connectType !== undefined) data.connectType = dto.connectType;
    if (dto.isPremium !== undefined) data.isPremium = dto.isPremium;
    if (dto.premiumAmount !== undefined) data.premiumAmount = dto.premiumAmount;
    if (dto.premiumDate !== undefined) data.premiumDate = new Date(dto.premiumDate);
    if (dto.memo !== undefined) data.memo = dto.memo;

    return this.prisma.crmBidProfile.update({
      where: { id },
      data,
      include: BID_PROFILE_USER_SELECT,
    });
  }

  async toggle(id: number) {
    const existing = await this.prisma.crmBidProfile.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Bid profile #${id} not found`);
    }

    return this.prisma.crmBidProfile.update({
      where: { id },
      data: { isActive: !existing.isActive },
      include: BID_PROFILE_USER_SELECT,
    });
  }
}
