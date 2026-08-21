import { pgTable, uuid, varchar, integer, real, timestamp, date, boolean, index } from 'drizzle-orm/pg-core';

/**
 * Assessment and Results domain (Phase 5) — owns academic performance
 * evidence and the approved outcome. Anchored on CourseAttempt (Teaching),
 * referenced by id only through TEACHING_CONTRACT.
 */

export const gradingRules = pgTable('grading_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  gradingScaleType: varchar('grading_scale_type', { length: 30 }).notNull().default('letter'), // letter|pass_fail|classification
  effectiveStartDate: date('effective_start_date').notNull(),
  effectiveEndDate: date('effective_end_date'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  ruleDefinitionReference: varchar('rule_definition_reference', { length: 255 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const assessmentComponents = pgTable(
  'assessment_components',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseOfferingId: uuid('course_offering_id').notNull(), // Teaching.courseOfferings
    courseUnitId: uuid('course_unit_id'), // Curriculum.courseUnits, optional fallback reference
    componentCode: varchar('component_code', { length: 30 }).notNull(),
    name: varchar('name', { length: 150 }).notNull(),
    componentType: varchar('component_type', { length: 30 }).notNull().default('coursework'), // coursework|midterm|practical|oral_exam|final_exam|project
    weightPercentage: real('weight_percentage').notNull(),
    maximumMark: real('maximum_mark').notNull().default(100),
    minimumPassMark: real('minimum_pass_mark'),
    sequenceNumber: integer('sequence_number').notNull().default(0),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    offeringIdx: index('assessment_components_offering_idx').on(t.courseOfferingId),
  }),
);

export const marks = pgTable(
  'marks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseAttemptId: uuid('course_attempt_id').notNull(), // Teaching.courseAttempts
    assessmentComponentId: uuid('assessment_component_id').notNull().references(() => assessmentComponents.id),
    studentId: uuid('student_id').notNull(),
    rawMark: real('raw_mark').notNull(),
    adjustedMark: real('adjusted_mark'),
    markStatus: varchar('mark_status', { length: 20 }).notNull().default('draft'), // draft|submitted|moderated|approved|locked|voided
    enteredBy: uuid('entered_by').notNull(),
    enteredAt: timestamp('entered_at', { withTimezone: true }).notNull().defaultNow(),
    modifiedBy: uuid('modified_by'),
    modifiedAt: timestamp('modified_at', { withTimezone: true }),
    moderatedBy: uuid('moderated_by'),
    moderatedAt: timestamp('moderated_at', { withTimezone: true }),
    moderationReason: varchar('moderation_reason', { length: 500 }),
    remarks: varchar('remarks', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    attemptIdx: index('marks_attempt_idx').on(t.courseAttemptId),
  }),
);

export const results = pgTable(
  'results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseAttemptId: uuid('course_attempt_id').notNull().unique(), // one current result per attempt
    studentId: uuid('student_id').notNull(),
    courseUnitId: uuid('course_unit_id').notNull(),
    gradingRuleId: uuid('grading_rule_id').notNull().references(() => gradingRules.id),
    rawTotalMark: real('raw_total_mark').notNull(),
    finalMark: real('final_mark').notNull(),
    gradeCode: varchar('grade_code', { length: 10 }).notNull(),
    gradePoint: real('grade_point'),
    resultStatus: varchar('result_status', { length: 20 }).notNull().default('pending'), // pending|passed|failed|incomplete|deferred|supplementary|withheld|cancelled
    publicationStatus: varchar('publication_status', { length: 20 }).notNull().default('draft'), // draft|approved|published|corrected|withdrawn
    publishedAt: timestamp('published_at', { withTimezone: true }),
    publishedBy: uuid('published_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    approvedBy: uuid('approved_by'),
    remarks: varchar('remarks', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentCourseIdx: index('results_student_course_idx').on(t.studentId, t.courseUnitId),
  }),
);
