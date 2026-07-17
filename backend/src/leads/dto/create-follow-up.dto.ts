import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateFollowUpDto {
  @IsDateString()
  followUpDateTime: string;

  @IsString()
  @MaxLength(1000)
  feedback: string;

  @IsOptional()
  @IsDateString()
  nextFollowUpDate?: string;
}
