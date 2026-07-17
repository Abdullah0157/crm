import {
  IsInt,
  IsString,
  IsDateString,
  IsOptional,
  IsIn,
  MaxLength,
} from 'class-validator';

export class UpdateMeetingDto {
  @IsOptional()
  @IsInt()
  leadId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsDateString()
  meetingDateTime?: string;

  @IsOptional()
  @IsInt()
  durationMinutes?: number;

  @IsOptional()
  @IsIn(['Call', 'Video', 'InPerson'])
  meetingType?: string;

  @IsOptional()
  @IsString()
  meetingLink?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  assistorNotes?: string;
}
