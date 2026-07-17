import {
  IsString,
  IsInt,
  IsOptional,
  IsNumber,
  IsArray,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { BillingType, LeadPriority, LeadStatus } from '@prisma/client';

export class CreateLeadDto {
  @IsString()
  @MaxLength(256)
  title: string;

  @IsInt()
  sourceId: number;

  @IsOptional()
  @IsInt()
  bidProfileId?: number;

  @IsOptional()
  @IsInt()
  connectsUsed?: number;

  @IsOptional()
  @IsString()
  jobUrl?: string;

  @IsOptional()
  @IsString()
  proposalUrl?: string;

  @IsOptional()
  @IsString()
  linkedinUrl?: string;

  @IsOptional()
  @IsString()
  profileName?: string;

  @IsOptional()
  @IsString()
  companyName?: string;

  @IsOptional()
  @IsString()
  clientName?: string;

  @IsOptional()
  @IsString()
  clientEmail?: string;

  @IsOptional()
  @IsString()
  clientPhone?: string;

  @IsOptional()
  @IsString()
  clientLocation?: string;

  @IsOptional()
  @IsString()
  chatLink?: string;

  @IsOptional()
  @IsEnum(BillingType)
  billingType?: BillingType;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  hourlyRate?: number;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  fixedPrice?: number;

  @IsOptional()
  @IsEnum(LeadPriority)
  priority?: LeadPriority;

  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  memo?: string;

  @IsOptional()
  @IsInt()
  agentId?: number;

  @IsOptional()
  @IsInt()
  assisterId?: number;

  @IsInt()
  teamId: number;

  @IsInt()
  departmentId: number;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  serviceIds?: number[];
}
