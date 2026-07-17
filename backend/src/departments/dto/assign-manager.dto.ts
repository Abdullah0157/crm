import { IsInt } from 'class-validator';

export class AssignManagerDto {
  @IsInt()
  userId: number;
}
