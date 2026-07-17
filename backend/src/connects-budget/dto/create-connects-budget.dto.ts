import { IsInt, IsISO8601, IsOptional, Min } from 'class-validator';

export class CreateConnectsBudgetDto {
  @IsOptional()
  @IsInt()
  crmTeamId?: number;

  @IsOptional()
  @IsInt()
  agentId?: number;

  @IsInt()
  sourceId: number;

  @IsISO8601()
  month: string;

  @IsInt()
  @Min(1)
  totalBudget: number;
}
