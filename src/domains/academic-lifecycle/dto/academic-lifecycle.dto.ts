import { IsString, IsOptional, IsUUID, IsDateString, IsInt, IsIn, Min } from 'class-validator';
import { AWARD_TYPES, ENTRY_MODES, STUDY_LEVELS } from '../../../platform/common/vocabularies';

export class CreateProgramDto {
  @IsUUID()
  departmentId!: string;

  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsIn(AWARD_TYPES)
  awardType?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationValue?: number;

  @IsOptional()
  @IsIn(['years', 'semesters', 'months'])
  durationUnit?: string;

  @IsOptional()
  @IsIn(STUDY_LEVELS)
  studyLevel?: string;
}

export class CreateAcademicYearDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;
}

export class CreateSemesterDto {
  @IsUUID()
  academicYearId!: string;

  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsInt()
  @Min(1)
  sequenceNumber!: number;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsOptional()
  @IsDateString()
  registrationStartDate?: string;

  @IsOptional()
  @IsDateString()
  registrationEndDate?: string;
}

export class CreateProgramEnrollmentDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  programId!: string;

  @IsOptional()
  @IsUUID()
  admissionSemesterId?: string;

  @IsDateString()
  startDate!: string;

  @IsOptional()
  @IsIn(ENTRY_MODES)
  entryMode?: string;
}

export class CreateSemesterRegistrationDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  programEnrollmentId!: string;

  @IsUUID()
  semesterId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  studyYear?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  studySemester?: number;
}

export class SetSemesterStudyPeriodDto {
  @IsInt()
  @Min(1)
  studyYear!: number;

  @IsInt()
  @Min(1)
  studySemester!: number;
}
