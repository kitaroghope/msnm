import { pgTable, uuid, varchar, boolean, timestamp, date, index, jsonb } from 'drizzle-orm/pg-core';

/**
 * Policy and Governance domain (Phase 7) — interprets source records from
 * Academic Lifecycle, Curriculum, Assessment, and Finance to produce control
 * decisions. Never mutates those domains' records — only reads through
 * their contracts and stores its own evaluated outcomes here.
 */

export const examAccessRules = pgTable('exam_access_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  ruleScope: varchar('rule_scope', { length: 30 }).notNull().default('institution_wide'), // institution_wide|program|course_offering|semester
  ruleType: varchar('rule_type', { length: 40 }).notNull(), // finance_clearance|attendance_threshold|registration_required|result_required_prerequisite
  effectiveStartDate: date('effective_start_date').notNull(),
  effectiveEndDate: date('effective_end_date'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  description: varchar('description', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const examEligibility = pgTable(
  'exam_eligibility',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(),
    semesterId: uuid('semester_id').notNull(),
    courseOfferingId: uuid('course_offering_id'),
    examAccessRuleId: uuid('exam_access_rule_id').notNull().references(() => examAccessRules.id),
    eligibilityStatus: varchar('eligibility_status', { length: 30 }).notNull(), // eligible|ineligible|conditionally_eligible|pending|overridden
    evaluationDate: timestamp('evaluation_date', { withTimezone: true }).notNull().defaultNow(),
    evaluationReason: varchar('evaluation_reason', { length: 500 }).notNull(),
    /** Phase 1 requires derived objects to preserve generation logic: the source values read and the threshold applied, so the decision stays explainable after the inputs change (same pattern as transcripts.content_snapshot). */
    derivationContext: jsonb('derivation_context'),
    isOverride: boolean('is_override').notNull().default(false),
    overrideReason: varchar('override_reason', { length: 500 }),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentSemesterIdx: index('exam_eligibility_student_semester_idx').on(t.studentId, t.semesterId),
  }),
);

export const progressEvaluations = pgTable(
  'progress_evaluations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(),
    programEnrollmentId: uuid('program_enrollment_id').notNull(),
    semesterId: uuid('semester_id').notNull(),
    evaluationStatus: varchar('evaluation_status', { length: 30 }).notNull(), // progressing|conditional_progress|repeat_required|probation|exclusion_recommended|completed
    evaluationDate: timestamp('evaluation_date', { withTimezone: true }).notNull().defaultNow(),
    evaluationReason: varchar('evaluation_reason', { length: 500 }).notNull(),
    resultSummary: varchar('result_summary', { length: 1000 }),
    /** Phase 1 requires derived objects to preserve generation logic: the source values read and the threshold applied, so the decision stays explainable after the inputs change (same pattern as transcripts.content_snapshot). */
    derivationContext: jsonb('derivation_context'),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentIdx: index('progress_evaluations_student_idx').on(t.studentId, t.programEnrollmentId),
  }),
);

export const academicStanding = pgTable(
  'academic_standing',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(),
    programEnrollmentId: uuid('program_enrollment_id').notNull(),
    semesterId: uuid('semester_id').notNull(),
    standingStatus: varchar('standing_status', { length: 20 }).notNull(), // good_standing|warning|probation|suspended|withdrawn|cleared
    effectiveDate: timestamp('effective_date', { withTimezone: true }).notNull().defaultNow(),
    evaluationReference: uuid('evaluation_reference'), // progressEvaluations.id, same-domain reference
    /** Phase 1 requires derived objects to preserve generation logic: the source values read and the threshold applied, so the decision stays explainable after the inputs change (same pattern as transcripts.content_snapshot). */
    derivationContext: jsonb('derivation_context'),
    evaluationReason: varchar('evaluation_reason', { length: 500 }).notNull(),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentIdx: index('academic_standing_student_idx').on(t.studentId, t.programEnrollmentId),
  }),
);

export const graduationDecisions = pgTable(
  'graduation_decisions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(),
    programEnrollmentId: uuid('program_enrollment_id').notNull(),
    decisionStatus: varchar('decision_status', { length: 30 }).notNull().default('pending'), // eligible_for_review|approved|conditionally_approved|pending|rejected|deferred
    decisionDate: timestamp('decision_date', { withTimezone: true }).notNull().defaultNow(),
    decisionReason: varchar('decision_reason', { length: 500 }),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** Phase 1 requires derived objects to preserve generation logic: the source values read and the threshold applied, so the decision stays explainable after the inputs change (same pattern as transcripts.content_snapshot). */
    derivationContext: jsonb('derivation_context'),
    graduationPeriodReference: varchar('graduation_period_reference', { length: 100 }),
    classificationReference: varchar('classification_reference', { length: 100 }),
    remarks: varchar('remarks', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentIdx: index('graduation_decisions_student_idx').on(t.studentId, t.programEnrollmentId),
  }),
);
