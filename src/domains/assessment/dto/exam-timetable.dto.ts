import { IsDateString, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { APPROVAL_DECISIONS, EXAM_WINDOW_TYPES, ExamWindowType } from '../../../platform/common/vocabularies';
import type { ApprovalDecision } from '../../../platform/approval/contracts/approval.contract';

const calendarDate = /^\d{4}-\d{2}-\d{2}$/;
const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export class CreateExamWindowDto {
  @IsUUID()
  semesterId!: string;

  @IsIn(EXAM_WINDOW_TYPES)
  windowType!: ExamWindowType;

  @IsDateString({ strict: true })
  @Matches(calendarDate)
  startDate!: string;

  @IsDateString({ strict: true })
  @Matches(calendarDate)
  endDate!: string;
}

export class CreateExamSittingDto {
  @IsUUID()
  assessmentComponentId!: string;

  @IsUUID()
  venueId!: string;

  @IsDateString({ strict: true })
  @Matches(calendarDate)
  examDate!: string;

  @Matches(clockTime)
  startTime!: string;

  @Matches(clockTime)
  endTime!: string;
}

export class RequestExamCandidateDto {
  @IsIn(['retake', 'special'])
  candidateType!: 'retake' | 'special';

  @IsUUID()
  originalAttemptId!: string;

  @IsOptional()
  @IsUUID()
  examSittingId?: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class DecideExamCandidateDto {
  @IsIn(APPROVAL_DECISIONS)
  decision!: ApprovalDecision;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  decisionReason?: string;
}

export class PlaceExamCandidateDto {
  @IsUUID()
  examSittingId!: string;
}
