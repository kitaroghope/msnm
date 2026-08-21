import { IsString, IsOptional, IsUUID, IsDateString, IsInt, IsIn, Min } from 'class-validator';

export class CreateDepartmentDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  shortName?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateProgramDto {
  @IsUUID()
  departmentId!: string;

  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  awardType?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationValue?: number;

  @IsOptional()
  @IsIn(['years', 'semesters', 'months'])
  durationUnit?: string;

  @IsOptional()
  @IsString()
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
  @IsString()
  entryMode?: string;
}

export class CreateSemesterRegistrationDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  programEnrollmentId!: string;

  @IsUUID()
  semesterId!: string;
}
