import { IsEmail, IsString, IsOptional, IsUUID, IsDateString } from 'class-validator';

export class SubmitApplicationDto {
  @IsString()
  firstName!: string;

  @IsOptional()
  @IsString()
  middleName?: string;

  @IsString()
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  gender?: string;

  @IsUUID()
  admissionCycleId!: string;

  @IsUUID()
  programId!: string;
}

export class CheckStatusDto {
  @IsString()
  applicationReference!: string;

  @IsEmail()
  email!: string;
}
