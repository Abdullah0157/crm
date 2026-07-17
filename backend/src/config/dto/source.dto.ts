import { IsString, IsBoolean, MaxLength, IsOptional } from 'class-validator';

export class CreateSourceDto {
  @IsString()
  @MaxLength(100)
  name: string;

  @IsString()
  @MaxLength(50)
  platform: string;

  @IsOptional()
  @IsString()
  connectType?: string;

  @IsBoolean()
  hasConnects: boolean;
}

export class UpdateSourceDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  platform?: string;

  @IsOptional()
  @IsString()
  connectType?: string;

  @IsOptional()
  @IsBoolean()
  hasConnects?: boolean;
}
