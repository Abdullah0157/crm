import { IsString, IsInt, MaxLength, IsOptional } from 'class-validator';

export class CreateStageDto {
  @IsString()
  @MaxLength(100)
  name: string;

  @IsInt()
  displayOrder: number;

  @IsString()
  @MaxLength(50)
  bgColor: string;
}

export class UpdateStageDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsInt()
  displayOrder?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  bgColor?: string;
}
