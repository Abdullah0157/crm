import { IsString, IsOptional, IsBoolean, IsInt, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCustomFieldDto {
  @IsString()
  @MaxLength(20)
  entity: string; // 'LEAD'

  @IsString()
  @MaxLength(100)
  name: string;

  @IsString()
  @MaxLength(100)
  label: string;

  @IsString()
  @MaxLength(20)
  fieldType: string; // TEXT/NUMBER/DATE/BOOLEAN/SELECT

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  options?: string;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  sortOrder?: number;
}

export class UpdateCustomFieldDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  fieldType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  options?: string;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  sortOrder?: number;
}

export class SetCustomFieldValueDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  value?: string;
}
