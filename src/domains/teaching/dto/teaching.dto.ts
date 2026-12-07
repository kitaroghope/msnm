import { IsString, IsOptional, IsUUID, IsInt, IsDateString, IsIn, Min, Max, Matches, MaxLength } from 'class-validator';
import { APPROVAL_DECISIONS } from '../../../platform/common/vocabularies';
import type { ApprovalDecision } from '../../../platform/approval/contracts/approval.contract';

export class CreateVenueDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsIn(['classroom', 'laboratory', 'lecture_hall', 'online_room', 'seminar_room'])
  venueType?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;
}

export class CreateCourseOfferingDto {
  @IsUUID()
  courseUnitId!: string;

  @IsUUID()
  semesterId!: string;

  @IsOptional()
  @IsUUID()
  programId?: string;

  @IsString()
  offeringCode!: string;

  @IsOptional()
  @IsIn(['theory', 'practical', 'tutorial', 'seminar', 'combined'])
  offeringType?: string;

  @IsOptional()
  @IsIn(['in_person', 'online', 'blended'])
  deliveryMode?: string;

  @IsOptional()
  @IsString()
  groupCode?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;
}

export class CreateTeachingAssignmentDto {
  @IsUUID()
  courseOfferingId!: string;

  @IsUUID()
  staffProfileId!: string;

  @IsOptional()
  @IsIn(['lead_lecturer', 'co_lecturer', 'practical_instructor', 'tutorial_facilitator', 'coordinator'])
  assignmentRole?: string;
}

export class CreateTimetableSlotDto {
  @IsUUID()
  courseOfferingId!: string;

  @IsOptional()
  @IsUUID()
  venueId?: string;

  @IsInt()
  @Min(1)
  @Max(7)
  dayOfWeek!: number;

  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
  startTime!: string;

  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/)
  endTime!: string;

  @IsOptional()
  @IsIn(['lecture', 'practical', 'tutorial', 'make_up', 'exam_related_session'])
  slotType?: string;
}

export class CreateCourseRegistrationDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  semesterRegistrationId!: string;

  @IsUUID()
  programEnrollmentId!: string;

  @IsUUID()
  courseUnitId!: string;

  @IsOptional()
  @IsUUID()
  courseOfferingId?: string;

  @IsOptional()
  @IsIn(['normal', 'repeat', 'retake', 'supplementary', 'deferred_continuation', 'audit'])
  registrationType?: string;
}

export class RequestCourseDropDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class RequestCourseAddDto extends RequestCourseDropDto {
  @IsUUID()
  semesterRegistrationId!: string;

  @IsUUID()
  courseOfferingId!: string;

  @IsUUID()
  courseUnitId!: string;
}

export class DecideCourseChangeDto {
  @IsIn(APPROVAL_DECISIONS)
  decision!: ApprovalDecision;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  decisionReason?: string;
}
