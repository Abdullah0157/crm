import { PartialType } from '@nestjs/mapped-types';
import { IsOptional, IsBoolean, IsString } from 'class-validator';
import { CreateLeadDto } from './create-lead.dto';

export class UpdateLeadDto extends PartialType(CreateLeadDto) {
  @IsOptional()
  @IsBoolean()
  isBad?: boolean;

  @IsOptional()
  @IsString()
  badRemarks?: string;

  @IsOptional()
  @IsString()
  tags?: string;

  @IsOptional()
  @IsString()
  lostReason?: string;
}
