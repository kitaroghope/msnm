import { IsString, IsOptional, IsUUID, IsIn, IsDateString } from 'class-validator';

const DECISION_TYPES = ['pending', 'shortlisted', 'conditionally_admitted', 'admitted', 'rejected', 'waitlisted', 'deferred', 'cancelled'];
const RESPONSE_STATUSES = ['accepted', 'declined', 'expired', 'deferred', 'withdrawn'];

export class RecordDecisionDto {
  @IsUUID()
  applicationId!: string;

  @IsIn(DECISION_TYPES)
  decisionType!: string;

  @IsOptional()
  @IsString()
  decisionReason?: string;
}

export class IssueOfferDto {
  @IsUUID()
  admissionDecisionId!: string;

  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @IsOptional()
  @IsString()
  terms?: string;
}

export class RecordAcceptanceDto {
  @IsUUID()
  admissionOfferId!: string;

  @IsIn(RESPONSE_STATUSES)
  responseStatus!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
