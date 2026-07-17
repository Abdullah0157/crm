import { IsOptional, IsInt, IsBoolean, IsString } from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class LeadQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  pipelineStageId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  teamId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  departmentId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sourceId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  agentId?: number;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isBad?: boolean;

  @IsOptional()
  @IsString()
  search?: string;
}
