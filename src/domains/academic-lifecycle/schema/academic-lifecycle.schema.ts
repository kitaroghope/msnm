import { pgTable, uuid, varchar, date, boolean, timestamp, integer, index, uniqueIndex, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/**
 * Academic Lifecycle domain — owns Program, AcademicYear, Semester,
 * ProgramEnrollment, SemesterRegistration. References students/departments
 * by id only (owned by Identity domain).
 */

export const programs = pgTable('programs', {
  id: uuid('id').primaryKey().defaultRandom(),
  departmentId: uuid('department_id').notNull(), // Identity.departments — cross-domain id, validated in app layer
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 200 }).notNull(),
  awardType: varchar('award_type', { length: 60 }),
  durationValue: integer('duration_value'),
  durationUnit: varchar('duration_unit', { length: 20 }), // years|semesters|months
  studyLevel: varchar('study_level', { length: 40 }),
  status: varchar('status', { length: 20 }).notNull().default('active'), // draft|active|suspended|retired|archived
  description: varchar('description', { length: 1000 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const academicYears = pgTable('academic_years', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  name: varchar('name', { length: 60 }).notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('planned'), // planned|active|closed|archived
  isCurrent: boolean('is_current').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const semesters = pgTable(
  'semesters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    academicYearId: uuid('academic_year_id').notNull().references(() => academicYears.id),
    code: varchar('code', { length: 20 }).notNull(),
    name: varchar('name', { length: 60 }).notNull(),
    sequenceNumber: integer('sequence_number').notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    registrationStartDate: date('registration_start_date'),
    registrationEndDate: date('registration_end_date'),
    status: varchar('status', { length: 30 }).notNull().default('planned'),
    isCurrent: boolean('is_current').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    yearIdx: index('semesters_year_idx').on(t.academicYearId),
  }),
);

export const programEnrollments = pgTable(
  'program_enrollments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(), // Identity.students
    programId: uuid('program_id').notNull().references(() => programs.id),
    admissionSemesterId: uuid('admission_semester_id').references(() => semesters.id),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    status: varchar('status', { length: 20 }).notNull().default('pending'), // pending|active|deferred|suspended|transferred|withdrawn|completed|closed
    entryMode: varchar('entry_mode', { length: 40 }),
    exitReason: varchar('exit_reason', { length: 255 }),
    isCurrent: boolean('is_current').notNull().default(true),
    notes: varchar('notes', { length: 1000 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    studentIdx: index('program_enrollments_student_idx').on(t.studentId, t.isCurrent),
  }),
);

export const semesterRegistrations = pgTable(
  'semester_registrations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(), // Identity.students
    programEnrollmentId: uuid('program_enrollment_id').notNull().references(() => programEnrollments.id),
    semesterId: uuid('semester_id').notNull().references(() => semesters.id),
    studyYear: integer('study_year'),
    studySemester: integer('study_semester'),
    registrationDate: timestamp('registration_date', { withTimezone: true }).notNull().defaultNow(),
    status: varchar('status', { length: 30 }).notNull().default('draft'), // draft|pending_approval|approved|rejected|deferred|cancelled|completed
    approvalStatus: varchar('approval_status', { length: 20 }).notNull().default('pending'),
    registeredBy: uuid('registered_by'),
    approvedBy: uuid('approved_by'),
    // Property is `approvedAt` for consistency with teaching/assessment/policy,
    // but the column keeps its original name so no rename migration is needed.
    approvedAt: timestamp('approval_date', { withTimezone: true }),
    financialClearanceStatus: varchar('financial_clearance_status', { length: 20 }).notNull().default('pending'),
    academicClearanceStatus: varchar('academic_clearance_status', { length: 20 }).notNull().default('pending'),
    notes: varchar('notes', { length: 1000 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    studentSemesterIdx: index('semester_registrations_student_semester_idx').on(t.studentId, t.semesterId),
    studyPeriodCheck: check('semester_registrations_study_period_check', sql`
      (${t.studyYear} IS NULL AND ${t.studySemester} IS NULL)
      OR (${t.studyYear} IS NOT NULL AND ${t.studySemester} IS NOT NULL
        AND ${t.studyYear} > 0 AND ${t.studySemester} > 0)`),
    // The "at most one active registration" rule in Phase 2 is a read-then-write
    // check, which two concurrent requests both pass. Partial so a soft-deleted
    // registration does not permanently block re-registration.
    oneActiveUnique: uniqueIndex('semester_registrations_one_active_idx')
      .on(t.studentId, t.semesterId, t.programEnrollmentId)
      .where(sql`deleted_at IS NULL`),
  }),
);
