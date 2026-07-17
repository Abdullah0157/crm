import { IsInt, IsOptional, Min } from 'class-validator';

export class UpdateConnectsBudgetDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  totalBudget?: number;
}
