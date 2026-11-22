/**
 * Controlled vocabularies for the documents platform. They live in one place so
 * DTO validation, services, and the seed catalogue cannot drift apart.
 *
 * These are *vocabularies*, not a document list: document types themselves are
 * rows in `document_types`, editable through the API. Adding "WAEC WASSCE" or
 * "French Baccalauréat" must never require editing this file.
 */

export const DOCUMENT_CATEGORIES = [
  'academic_qualification',
  'identity',
  'medical',
  'financial',
  'legal',
  'other',
] as const;

/** Applicant categories requirements can be scoped to (one dimension, not tied to program). */
export const APPLICANT_CATEGORIES = [
  'national',
  'international',
  'transfer',
  'mature_entry',
  'refugee',
  'other',
] as const;

export const REQUIREMENT_TYPES = ['document_type', 'equivalence_group'] as const;

export const DOCUMENT_STATUSES = [
  'pending',
  'verified',
  'rejected',
  'expired',
  'superseded',
] as const;

export const CATALOGUE_STATUSES = ['active', 'retired'] as const;

/** Per-requirement outcome shown on the checklist. */
export const CHECKLIST_STATUSES = [
  'satisfied',
  'pending',
  'missing',
  'expired',
  'rejected',
  'waived',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
export type ApplicantCategory = (typeof APPLICANT_CATEGORIES)[number];
export type RequirementType = (typeof REQUIREMENT_TYPES)[number];
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];
export type CatalogueStatus = (typeof CATALOGUE_STATUSES)[number];
export type ChecklistStatus = (typeof CHECKLIST_STATUSES)[number];
