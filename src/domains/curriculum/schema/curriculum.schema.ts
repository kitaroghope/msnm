import { pgTable, uuid, varchar, integer, boolean, timestamp, date, index, uniqueIndex, check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/**
 * Curriculum domain (Phase 3) — owns academic obligation: what a student is
 * expected to complete, under which versioned rule set. References
 * programs/students by id only (owned by Academic Lifecycle / Identity).
 *
 * `Prerequisite` is now built (`course_unit_prerequisites`): Phase 1 records it
 * as a support rule owned by Curriculum and Specialization, and registration
 * cannot enforce progression without it. Specialization,
 * CourseUnitReplacement/Equivalence, and CurriculumTransition remain deferred
 * per the roadmap's own "optional to defer" guidance.
 */

export const courseUnits = pgTable('course_units', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  parentCourseUnitId: uuid('parent_course_unit_id').references((): AnyPgColumn => courseUnits.id),
  title: varchar('title', { length: 200 }).notNull(),
  shortTitle: varchar('short_title', { length: 60 }),
  creditUnits: integer('credit_units').notNull(),
  contactHours: integer('contact_hours'),
  courseLevel: varchar('course_level', { length: 30 }),
  description: varchar('description', { length: 1000 }),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => ({
  parentIdx: index('course_units_parent_idx').on(t.parentCourseUnitId),
  parentNotSelf: check('course_units_parent_not_self', sql`${t.parentCourseUnitId} <> ${t.id}`),
}));

/**
 * Phase 1's `Prerequisite` object: which unit must be completed before another
 * may be attempted. Owned by Curriculum because it is a rule about the
 * *curriculum*, not about a particular student or delivery.
 *
 * `minimumGrade` is recorded policy. Registration enforces the pass/fail level
 * (Teaching's own attempt status); comparing grade codes needs the grading
 * scale, which Assessment owns, so a stricter grade gate belongs in an
 * Assessment/Policy-level check rather than here.
 */
export const courseUnitPrerequisites = pgTable(
  'course_unit_prerequisites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The unit that has a requirement. */
    courseUnitId: uuid('course_unit_id').notNull().references(() => courseUnits.id),
    /** The unit that must be completed first (or taken alongside, for co_requisite). */
    prerequisiteCourseUnitId: uuid('prerequisite_course_unit_id').notNull().references(() => courseUnits.id),
    prerequisiteType: varchar('prerequisite_type', { length: 20 }).notNull().default('prerequisite'), // prerequisite|co_requisite
    minimumGrade: varchar('minimum_grade', { length: 10 }),
    isMandatory: boolean('is_mandatory').notNull().default(true),
    notes: varchar('notes', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    unitIdx: index('course_unit_prerequisites_unit_idx').on(t.courseUnitId),
    // One rule per (unit, prerequisite) pair — the duplicate a read-then-write
    // guard would miss under concurrency.
    pairIdx: uniqueIndex('course_unit_prerequisites_pair_idx').on(t.courseUnitId, t.prerequisiteCourseUnitId),
  }),
);

export const curricula = pgTable('curricula', {
  id: uuid('id').primaryKey().defaultRandom(),
  programId: uuid('program_id').notNull(), // AcademicLifecycle.programs — cross-domain id only
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 200 }).notNull(),
  description: varchar('description', { length: 1000 }),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const curriculumVersions = pgTable(
  'curriculum_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    curriculumId: uuid('curriculum_id').notNull().references(() => curricula.id),
    versionCode: varchar('version_code', { length: 30 }).notNull(),
    versionName: varchar('version_name', { length: 150 }).notNull(),
    effectiveStartDate: date('effective_start_date').notNull(),
    effectiveEndDate: date('effective_end_date'),
    status: varchar('status', { length: 20 }).notNull().default('draft'), // draft|under_review|approved|published|retired
    changeSummary: varchar('change_summary', { length: 1000 }),
    approvalReference: varchar('approval_reference', { length: 150 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    curriculumIdx: index('curriculum_versions_curriculum_idx').on(t.curriculumId),
  }),
);

export const requirementCategories = pgTable('requirement_categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  description: varchar('description', { length: 500 }),
  sortOrder: integer('sort_order').notNull().default(0),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const curriculumRequirements = pgTable(
  'curriculum_requirements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    curriculumVersionId: uuid('curriculum_version_id').notNull().references(() => curriculumVersions.id),
    requirementCategoryId: uuid('requirement_category_id').notNull().references(() => requirementCategories.id),
    code: varchar('code', { length: 30 }).notNull(),
    name: varchar('name', { length: 150 }).notNull(),
    description: varchar('description', { length: 1000 }),
    minUnitsRequired: integer('min_units_required'),
    minCreditUnitsRequired: integer('min_credit_units_required'),
    maxCreditUnitsAllowed: integer('max_credit_units_allowed'),
    selectionRuleType: varchar('selection_rule_type', { length: 30 }).notNull().default('all_mandatory'), // all_mandatory|choose_n_units|choose_n_credits
    sortOrder: integer('sort_order').notNull().default(0),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    versionIdx: index('curriculum_requirements_version_idx').on(t.curriculumVersionId),
  }),
);

export const curriculumRequirementUnits = pgTable(
  'curriculum_requirement_units',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    curriculumRequirementId: uuid('curriculum_requirement_id').notNull().references(() => curriculumRequirements.id),
    courseUnitId: uuid('course_unit_id').notNull().references(() => courseUnits.id),
    isMandatory: boolean('is_mandatory').notNull().default(true),
    studyYear: integer('study_year'),
    studySemester: integer('study_semester'),
    minimumGrade: varchar('minimum_grade', { length: 10 }),
    sortOrder: integer('sort_order').notNull().default(0),
    notes: varchar('notes', { length: 500 }),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    requirementIdx: index('curriculum_requirement_units_requirement_idx').on(t.curriculumRequirementId),
    studyPeriodCheck: check('curriculum_requirement_units_study_period_check', sql`
      (${t.studyYear} IS NULL AND ${t.studySemester} IS NULL)
      OR (${t.studyYear} IS NOT NULL AND ${t.studySemester} IS NOT NULL
        AND ${t.studyYear} > 0 AND ${t.studySemester} > 0)`),
  }),
);

export const studentCurriculumAssignments = pgTable(
  'student_curriculum_assignments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(), // Identity.students
    programEnrollmentId: uuid('program_enrollment_id').notNull(), // AcademicLifecycle.programEnrollments
    curriculumVersionId: uuid('curriculum_version_id').notNull().references(() => curriculumVersions.id),
    assignmentDate: timestamp('assignment_date', { withTimezone: true }).notNull().defaultNow(),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    assignmentReason: varchar('assignment_reason', { length: 255 }),
    isCurrent: boolean('is_current').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentIdx: index('student_curriculum_assignments_student_idx').on(t.studentId, t.isCurrent),
  }),
);
