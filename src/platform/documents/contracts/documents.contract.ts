import type { ChecklistStatus } from '../documents.constants';

export const DOCUMENTS_CONTRACT = Symbol('DOCUMENTS_CONTRACT');

/**
 * What the caller (Admissions today, Identity/Teaching later) supplies so the
 * documents platform never needs to read another domain's tables. The caller
 * knows the application, its cycle, its program choices, and the applicant's
 * category; the documents platform knows the catalogue and the rules.
 */
export interface DocumentComplianceContext {
  applicationId: string;
  admissionCycleId: string;
  /** Every program the applicant chose — requirements are a union across choices. */
  programIds: string[];
  applicantCategory: string | null;
}

export interface DocumentChecklistItem {
  requirementId: string;
  code: string;
  name: string;
  requirementType: string;
  minimumCount: number;
  isMandatory: boolean;
  blocksDecision: boolean;
  blocksConversion: boolean;
  waiverAllowed: boolean;
  instructions: string | null;
  status: ChecklistStatus;
  satisfiedCount: number;
  documentIds: string[];
  expiresAt: string | null;
}

export interface DocumentChecklist {
  applicationId: string;
  items: DocumentChecklistItem[];
  complete: boolean;
  blocksDecision: boolean;
  blocksConversion: boolean;
  missingRequirementCodes: string[];
}

export interface DocumentComplianceSummary {
  complete: boolean;
  blocksDecision: boolean;
  blocksConversion: boolean;
  missingRequirementCodes: string[];
}

export interface DocumentsContract {
  getChecklist(context: DocumentComplianceContext): Promise<DocumentChecklist>;
  getCompliance(context: DocumentComplianceContext): Promise<DocumentComplianceSummary>;
}
