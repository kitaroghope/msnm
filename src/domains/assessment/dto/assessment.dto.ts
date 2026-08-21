import { IsString, IsOptional, IsUUID, IsInt, IsNumber, IsDateString, IsIn, Min, Max } from 'class-validator';

export class CreateGradingRuleDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsIn(['letter', 'pass_fail', 'classification'])
  gradingScaleType?: string;

  @IsDateString()
  effectiveStartDate!: string;

  @IsOptional()
  @IsDateString()
  effectiveEndDate?: string;
}

export class CreateAssessmentComponentDto {
  @IsUUID()
  courseOfferingId!: string;

  @IsOptional()
  @IsUUID()
  courseUnitId?: string;

  @IsString()
  componentCode!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsIn(['coursework', 'midterm', 'practical', 'oral_exam', 'final_exam', 'project'])
  componentType?: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  weightPercentage!: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  maximumMark?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minimumPassMark?: number;
}

export class EnterMarkDto {
  @IsUUID()
  courseAttemptId!: string;

  @IsUUID()
  assessmentComponentId!: string;

  @IsNumber()
  @Min(0)
  rawMark!: number;

  @IsOptional()
  @IsString()
  remarks?: string;
}

export class ModerateMarkDto {
  @IsNumber()
  @Min(0)
  adjustedMark!: number;

  @IsString()
  moderationReason!: string;
}

export class ApproveResultDto {
  @IsUUID()
  courseAttemptId!: string;

  @IsUUID()
  gradingRuleId!: string;

  @IsString()
  gradeCode!: string;

  @IsOptional()
  @IsNumber()
  gradePoint?: number;

  @IsIn(['passed', 'failed', 'incomplete', 'deferred', 'supplementary', 'withheld', 'cancelled'])
  resultStatus!: string;
}
