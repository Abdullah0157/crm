import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @MaxLength(500)
  taskDetail: string;

  @IsInt()
  assignedToId: number;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsIn(['Pending', 'InProgress', 'Done'])
  status?: string = 'Pending';
}
