import { IsString, IsOptional, IsUUID, IsDateString, IsIn } from 'class-validator';

export class CreateExamAccessRuleDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsIn(['institution_wide', 'program', 'course_offering', 'semester'])
  ruleScope?: string;

  @IsIn(['finance_clearance', 'attendance_threshold', 'registration_required', 'result_required_prerequisite'])
  ruleType!: string;

  @IsDateString()
  effectiveStartDate!: string;
}

export class EvaluateExamEligibilityDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  semesterId!: string;

  @IsUUID()
  examAccessRuleId!: string;

  @IsOptional()
  @IsUUID()
  courseOfferingId?: string;
}

export class OverrideExamEligibilityDto {
  @IsString()
  overrideReason!: string;
}

export class EvaluateProgressDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  programEnrollmentId!: string;

  @IsUUID()
  semesterId!: string;

  @IsUUID(undefined, { each: true })
  courseAttemptIds!: string[];
}

export class EvaluateGraduationDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  programEnrollmentId!: string;
}

export class ApproveGraduationDto {
  @IsIn(['approved', 'conditionally_approved', 'rejected', 'deferred'])
  decisionStatus!: string;

  @IsOptional()
  @IsString()
  decisionReason?: string;

  @IsOptional()
  @IsString()
  graduationPeriodReference?: string;

  @IsOptional()
  @IsString()
  classificationReference?: string;
}
