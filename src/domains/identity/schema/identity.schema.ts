import { pgTable, uuid, varchar, date, timestamp, integer, index } from 'drizzle-orm/pg-core';

/**
 * Identity domain — owns Student and Department. Other domains reference
 * these by id only; they never redefine or duplicate these tables.
 */

export const departments = pgTable('departments', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  shortName: varchar('short_name', { length: 60 }),
  description: varchar('description', { length: 500 }),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

/**
 * Backing counter for atomic, race-free student number generation.
 * One row per year; incremented via INSERT ... ON CONFLICT DO UPDATE inside
 * the same transaction as the Student insert (see GenerateStudentNumberAction).
 */
export const studentNumberSequences = pgTable('student_number_sequences', {
  year: integer('year').primaryKey(),
  lastValue: integer('last_value').notNull().default(0),
});

export const students = pgTable(
  'students',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Origin traceability — every student must have a declared, auditable origin.
    originType: varchar('origin_type', { length: 30 }).notNull(), // admissions_conversion|administrative_entry|legacy_import|partner_import
    originReferenceId: uuid('origin_reference_id'), // e.g. Application.id when origin = admissions_conversion
    originReason: varchar('origin_reason', { length: 500 }),
    applicantId: uuid('applicant_id'), // lineage back to Admissions.applicants, cross-domain id only, no FK
    studentNumber: varchar('student_number', { length: 40 }).notNull().unique(),
    firstName: varchar('first_name', { length: 100 }).notNull(),
    middleName: varchar('middle_name', { length: 100 }),
    lastName: varchar('last_name', { length: 100 }).notNull(),
    preferredName: varchar('preferred_name', { length: 100 }),
    gender: varchar('gender', { length: 20 }),
    dateOfBirth: date('date_of_birth'),
    nationality: varchar('nationality', { length: 80 }),
    email: varchar('email', { length: 255 }),
    phone: varchar('phone', { length: 30 }),
    admissionDate: date('admission_date'),
    status: varchar('status', { length: 20 }).notNull().default('newly_admitted'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    originIdx: index('students_origin_idx').on(t.originType, t.originReferenceId),
  }),
);
