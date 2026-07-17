import { IsIn } from 'class-validator';

export class UpdateTaskStatusDto {
  @IsIn(['Pending', 'InProgress', 'Done'])
  status: 'Pending' | 'InProgress' | 'Done';
}
