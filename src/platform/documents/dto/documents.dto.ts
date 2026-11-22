import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { APPLICANT_CATEGORIES, CATALOGUE_STATUSES, DOCUMENT_CATEGORIES, REQUIREMENT_TYPES } from '../documents.constants';

const CODE = /^[a-z0-9][a-z0-9_]{1,58}$/;

// ── Equivalence groups ───────────────────────────────────────────────────

export class CreateEquivalenceGroupDto {
  @IsString()
  @Matches(CODE, { message: 'code must be lowercase snake_case (e.g. a_level)' })
  code!: string;

  @IsString()
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsIn(CATALOGUE_STATUSES)
  status?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class UpdateEquivalenceGroupDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsIn(CATALOGUE_STATUSES)
  status?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

// ── Document types ───────────────────────────────────────────────────────

export class CreateDocumentTypeDto {
  @IsString()
  @Matches(CODE, { message: 'code must be lowercase snake_case (e.g. uace)' })
  code!: string;

  @IsString()
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsIn(DOCUMENT_CATEGORIES)
  category!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  qualificationSystem?: string;

  @IsOptional()
  @IsUUID()
  equivalenceGroupId?: string;

  @IsOptional()
  @IsBoolean()
  requiresCertifiedCopy?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresOriginalSighting?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(600)
  validityMonths?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  allowedMimeTypes?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  maxSizeMb?: number;

  @IsOptional()
  @IsObject()
  captureSchema?: Record<string, unknown>;

  @IsOptional()
  @IsIn(CATALOGUE_STATUSES)
  status?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class UpdateDocumentTypeDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsIn(DOCUMENT_CATEGORIES)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  qualificationSystem?: string;

  @IsOptional()
  @IsUUID()
  equivalenceGroupId?: string;

  @IsOptional()
  @IsBoolean()
  requiresCertifiedCopy?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresOriginalSighting?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(600)
  validityMonths?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  allowedMimeTypes?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  maxSizeMb?: number;

  @IsOptional()
  @IsObject()
  captureSchema?: Record<string, unknown>;

  @IsOptional()
  @IsIn(CATALOGUE_STATUSES)
  status?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

// ── Requirements ─────────────────────────────────────────────────────────

export class CreateDocumentRequirementDto {
  @IsString()
  @Matches(CODE, { message: 'code must be lowercase snake_case (e.g. a_level_certificate)' })
  code!: string;

  @IsString()
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsUUID()
  admissionCycleId?: string;

  @IsOptional()
  @IsUUID()
  programId?: string;

  @IsOptional()
  @IsIn(APPLICANT_CATEGORIES)
  applicantCategory?: string;

  @IsIn(REQUIREMENT_TYPES)
  requirementType!: string;

  @IsOptional()
  @IsUUID()
  documentTypeId?: string;

  @IsOptional()
  @IsUUID()
  equivalenceGroupId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  minimumCount?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsBoolean()
  blocksDecision?: boolean;

  @IsOptional()
  @IsBoolean()
  blocksConversion?: boolean;

  @IsOptional()
  @IsBoolean()
  waiverAllowed?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  instructions?: string;

  @IsOptional()
  @IsIn(CATALOGUE_STATUSES)
  status?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class UpdateDocumentRequirementDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsUUID()
  admissionCycleId?: string;

  @IsOptional()
  @IsUUID()
  programId?: string;

  @IsOptional()
  @IsIn(APPLICANT_CATEGORIES)
  applicantCategory?: string;

  @IsOptional()
  @IsIn(REQUIREMENT_TYPES)
  requirementType?: string;

  @IsOptional()
  @IsUUID()
  documentTypeId?: string;

  @IsOptional()
  @IsUUID()
  equivalenceGroupId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  minimumCount?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsBoolean()
  blocksDecision?: boolean;

  @IsOptional()
  @IsBoolean()
  blocksConversion?: boolean;

  @IsOptional()
  @IsBoolean()
  waiverAllowed?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  instructions?: string;

  @IsOptional()
  @IsIn(CATALOGUE_STATUSES)
  status?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

// ── Upload / verification ────────────────────────────────────────────────

/** Multipart bodies arrive as strings, so booleans stay string-encoded here. */
export class UploadDocumentDto {
  @IsUUID()
  documentTypeId!: string;

  @IsOptional()
  @IsUUID()
  requirementId?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isCertifiedCopy?: 'true' | 'false';

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  extractedData?: string;
}

export class VerifyDocumentDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  originalSighted?: boolean;
}

export class RejectDocumentDto {
  @IsString()
  @MaxLength(500)
  reason!: string;
}

export class WaiveRequirementDto {
  @IsUUID()
  requirementId!: string;

  @IsString()
  @MaxLength(500)
  reason!: string;
}
