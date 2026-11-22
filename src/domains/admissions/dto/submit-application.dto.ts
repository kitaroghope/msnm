import { IsEmail, IsString, IsOptional, IsUUID, IsDateString, IsIn } from 'class-validator';
import { APPLICANT_CATEGORIES } from '../../../platform/documents/documents.constants';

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

  @IsOptional()
  @IsString()
  nationality?: string;

  // Required in practice: document requirements are scoped by it, so leaving it
  // unset silently skips international-only requirements.
  @IsIn(APPLICANT_CATEGORIES, { message: `applicantCategory must be one of ${APPLICANT_CATEGORIES.join(', ')}` })
  applicantCategory!: string;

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
