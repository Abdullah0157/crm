import {
  IsInt,
  IsString,
  IsDateString,
  IsOptional,
  IsIn,
  MaxLength,
  IsArray,
  ValidateNested,
  IsEmail,
} from 'class-validator';
import { Type } from 'class-transformer';

class AttendeeDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsEmail()
  email: string;
}

export class CreateMeetingDto {
  @IsInt()
  leadId: number;

  @IsString()
  @MaxLength(200)
  title: string;

  @IsDateString()
  meetingDateTime: string;

  @IsOptional()
  @IsInt()
  durationMinutes?: number;

  @IsIn(['Call', 'Video', 'InPerson'])
  meetingType: string;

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

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttendeeDto)
  attendees?: AttendeeDto[];
}
