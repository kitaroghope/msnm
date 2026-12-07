/**
 * Controlled vocabularies shared by DTO validation, so a value cannot be
 * accepted by one route and rejected by another — and so `"HOD"`, `"hod "`,
 * and `"Head of Department"` cannot all persist as if they were the same
 * position.
 *
 * Rule of thumb: if the column's meaning is a fixed institutional list, the
 * list lives here and the DTO validates against it. Free-text stays free-text;
 * this file is not a place to invent categories.
 *
 * `as const` arrays are used with `@IsIn(...)`, which takes a readonly array.
 */

/** Institutional positions (Phase 1: a Lecturer is a position, not a table). */
export const STAFF_ASSIGNMENT_TYPES = [
  'lecturer',
  'senior_lecturer',
  'hod',
  'dean',
  'coordinator',
  'registrar',
] as const;

/** What a grant or position is scoped to. `null` means institution-wide. */
export const SCOPE_TYPES = ['department', 'program', 'offering', 'semester'] as const;

/** Program award types offered by the school. */
export const AWARD_TYPES = ['certificate', 'diploma', 'degree', 'postgraduate_diploma', 'masters'] as const;

/** Study levels, used for both programs and fee structures. */
export const STUDY_LEVELS = ['certificate', 'diploma', 'undergraduate', 'postgraduate'] as const;

/** How a student entered a program. */
export const ENTRY_MODES = ['direct_entry', 'mature_entry', 'transfer', 'upgrading'] as const;

/** Curriculum course levels (year of study a unit belongs to). */
export const COURSE_LEVELS = ['year_1', 'year_2', 'year_3', 'year_4', 'year_5'] as const;

/** Fee category: what kind of charge this is. */
export const FEE_CATEGORIES = ['tuition', 'functional', 'accommodation', 'examination', 'library', 'other'] as const;
export const FEE_PRICING_METHODS = ['fixed_amount', 'per_credit', 'computer_fee', 'flat_offer'] as const;
export const APPROVAL_DECISIONS = ['approved', 'rejected'] as const;
export const EXAM_WINDOW_TYPES = ['regular', 'special'] as const;
export type ExamWindowType = (typeof EXAM_WINDOW_TYPES)[number];

export type StaffAssignmentType = (typeof STAFF_ASSIGNMENT_TYPES)[number];
export type ScopeType = (typeof SCOPE_TYPES)[number];
export type AwardType = (typeof AWARD_TYPES)[number];
export type StudyLevel = (typeof STUDY_LEVELS)[number];
export type EntryMode = (typeof ENTRY_MODES)[number];
export type CourseLevel = (typeof COURSE_LEVELS)[number];
export type FeeCategory = (typeof FEE_CATEGORIES)[number];
