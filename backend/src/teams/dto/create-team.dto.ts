import { IsInt, IsString, IsOptional } from 'class-validator';

export class CreateTeamDto {
  @IsInt()
  departmentId: number;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;
}
