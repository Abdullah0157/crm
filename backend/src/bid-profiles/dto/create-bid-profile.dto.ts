import {
  IsInt,
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateBidProfileDto {
  @IsInt()
  userId: number;

  @IsString()
  @MaxLength(50)
  platform: string;

  @IsString()
  @MaxLength(100)
  profileName: string;

  @IsOptional()
  @IsString()
  profileUrl?: string;

  @IsOptional()
  @IsString()
  connectType?: string;

  @IsBoolean()
  isPremium: boolean;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  premiumAmount?: number;

  @IsOptional()
  @IsDateString()
  premiumDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  memo?: string;
}
