import { IsString, IsOptional, IsUUID, IsInt, IsDateString, IsIn, IsBoolean, Min } from 'class-validator';
import { COURSE_LEVELS } from '../../../platform/common/vocabularies';

export class CreateCourseUnitDto {
  @IsOptional()
  @IsUUID()
  parentCourseUnitId?: string;

  @IsString()
  code!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  shortTitle?: string;

  @IsInt()
  @Min(1)
  creditUnits!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  contactHours?: number;

  @IsOptional()
  @IsIn(COURSE_LEVELS)
  courseLevel?: string;
}

export class CreateCurriculumDto {
  @IsUUID()
  programId!: string;

  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateCurriculumVersionDto {
  @IsUUID()
  curriculumId!: string;

  @IsString()
  versionCode!: string;

  @IsString()
  versionName!: string;

  @IsDateString()
  effectiveStartDate!: string;

  @IsOptional()
  @IsDateString()
  effectiveEndDate?: string;

  @IsOptional()
  @IsString()
  changeSummary?: string;
}

export class CreateRequirementCategoryDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class CreateCurriculumRequirementDto {
  @IsUUID()
  curriculumVersionId!: string;

  @IsUUID()
  requirementCategoryId!: string;

  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  minUnitsRequired?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  minCreditUnitsRequired?: number;

  @IsOptional()
  @IsIn(['all_mandatory', 'choose_n_units', 'choose_n_credits'])
  selectionRuleType?: string;
}

export class AddCurriculumRequirementUnitDto {
  @IsUUID()
  curriculumRequirementId!: string;

  @IsUUID()
  courseUnitId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  studyYear?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  studySemester?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsString()
  minimumGrade?: string;
}

export class AssignStudentCurriculumDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  programEnrollmentId!: string;

  @IsUUID()
  curriculumVersionId!: string;

  @IsOptional()
  @IsString()
  assignmentReason?: string;
}

export class CreatePrerequisiteDto {
  @IsUUID()
  courseUnitId!: string;

  @IsUUID()
  prerequisiteCourseUnitId!: string;

  @IsOptional()
  @IsIn(['prerequisite', 'co_requisite'])
  prerequisiteType?: string;

  @IsOptional()
  @IsString()
  minimumGrade?: string;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;
}
