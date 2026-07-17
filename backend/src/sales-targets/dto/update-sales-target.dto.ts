import {
  IsNumber,
  IsString,
  IsOptional,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateSalesTargetDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  targetAmount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
