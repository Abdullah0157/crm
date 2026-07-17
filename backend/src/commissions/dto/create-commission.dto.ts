import {
  IsInt,
  IsNumber,
  IsString,
  IsOptional,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCommissionDto {
  @IsInt()
  @Type(() => Number)
  userId: number;

  @IsInt()
  @Type(() => Number)
  paymentId: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  @Type(() => Number)
  rate: number; // percentage e.g. 10 = 10%

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
