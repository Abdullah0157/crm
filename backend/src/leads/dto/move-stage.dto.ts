import { IsInt, IsOptional, IsString } from 'class-validator';

export class MoveStageDto {
  @IsInt()
  toStageId: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
