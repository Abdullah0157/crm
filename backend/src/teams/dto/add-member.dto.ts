import { IsInt, IsEnum } from 'class-validator';
import { TeamRole } from '@prisma/client';

export class AddMemberDto {
  @IsInt()
  userId: number;

  @IsEnum(TeamRole)
  crmRole: TeamRole;
}
