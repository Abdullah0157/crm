import { IsString, MaxLength, IsOptional } from 'class-validator';

export class CreateLookupDto {
  @IsString()
  @MaxLength(100)
  name: string;
}

export class UpdateLookupDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;
}
