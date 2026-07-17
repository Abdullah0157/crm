import {
  IsInt,
  IsNumber,
  IsString,
  IsOptional,
  IsBoolean,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePaymentDto {
  @IsInt()
  leadId: number;

  @IsInt()
  paymentStructureId: number;

  @IsInt()
  paymentMethodId: number;

  @IsNumber()
  @Type(() => Number)
  amount: number;

  @IsString()
  currency: string = 'USD';

  @IsOptional()
  @IsDateString()
  paymentDate?: string;

  @IsOptional()
  @IsDateString()
  paymentMonth?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsBoolean()
  isPaid?: boolean = false;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  memo?: string;
}
