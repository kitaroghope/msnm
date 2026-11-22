import { pgTable, uuid, varchar, date, timestamp, index } from 'drizzle-orm/pg-core';

/**
 * Admissions domain (Phase 0) — pre-academic lifecycle. Applicant is never
 * the same row as Student (Identity domain); conversion is an explicit,
 * auditable action, not an implicit status change.
 */

export const admissionCycles = pgTable('admission_cycles', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('planned'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const applicants = pgTable('applicants', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicantReference: varchar('applicant_reference', { length: 40 }).notNull().unique(),
  firstName: varchar('first_name', { length: 100 }).notNull(),
  middleName: varchar('middle_name', { length: 100 }),
  lastName: varchar('last_name', { length: 100 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 30 }),
  gender: varchar('gender', { length: 20 }),
  dateOfBirth: date('date_of_birth'),
  // Applicant category drives document requirements (e.g. study permit for
  // international applicants). It is an applicant attribute, never a program
  // attribute: every program admits both national and international students.
  nationality: varchar('nationality', { length: 60 }),
  applicantCategory: varchar('applicant_category', { length: 30 }).notNull().default('national'), // national|international|transfer|mature_entry|refugee|other
  status: varchar('status', { length: 30 }).notNull().default('draft'), // draft|active|submitted|under_review|admitted|rejected|deferred|converted_to_student|archived
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const applications = pgTable(
  'applications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicantId: uuid('applicant_id').notNull().references(() => applicants.id),
    admissionCycleId: uuid('admission_cycle_id').notNull().references(() => admissionCycles.id),
    applicationReference: varchar('application_reference', { length: 40 }).notNull().unique(),
    submissionDate: timestamp('submission_date', { withTimezone: true }),
    status: varchar('status', { length: 30 }).notNull().default('draft'), // draft|submitted|incomplete|under_review|decision_pending|decided|closed|withdrawn
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    applicantIdx: index('applications_applicant_idx').on(t.applicantId),
  }),
);

export const applicationChoices = pgTable('application_choices', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  programId: uuid('program_id').notNull(), // AcademicLifecycle.programs
  choiceRank: varchar('choice_rank', { length: 10 }).notNull(), // first|second|... kept as string for institutional flexibility
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// application_documents was replaced by the platform `documents` table (see
// src/platform/documents/schema/documents.schema.ts). Its free-text
// `document_type` column was exactly the hard-coding the catalogue removes; the
// table never had a write path, so there is no data to migrate.

export const admissionDecisions = pgTable('admission_decisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  decisionType: varchar('decision_type', { length: 30 }).notNull(), // pending|shortlisted|conditionally_admitted|admitted|rejected|waitlisted|deferred|cancelled
  decisionDate: timestamp('decision_date', { withTimezone: true }).notNull().defaultNow(),
  decisionReason: varchar('decision_reason', { length: 1000 }),
  decidedBy: uuid('decided_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const admissionOffers = pgTable('admission_offers', {
  id: uuid('id').primaryKey().defaultRandom(),
  admissionDecisionId: uuid('admission_decision_id').notNull().references(() => admissionDecisions.id),
  offerReference: varchar('offer_reference', { length: 40 }).notNull().unique(),
  issueDate: timestamp('issue_date', { withTimezone: true }).notNull().defaultNow(),
  expiryDate: timestamp('expiry_date', { withTimezone: true }),
  terms: varchar('terms', { length: 2000 }),
  status: varchar('status', { length: 20 }).notNull().default('drafted'), // drafted|issued|accepted|declined|expired|cancelled
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const offerAcceptances = pgTable('offer_acceptances', {
  id: uuid('id').primaryKey().defaultRandom(),
  admissionOfferId: uuid('admission_offer_id').notNull().references(() => admissionOffers.id).unique(),
  responseDate: timestamp('response_date', { withTimezone: true }).notNull().defaultNow(),
  responseStatus: varchar('response_status', { length: 20 }).notNull(), // accepted|declined|expired|deferred|withdrawn
  notes: varchar('notes', { length: 1000 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Idempotent, explicit conversion record — Phase 0's core rule: one accepted
 * offer must never silently produce more than one Student row.
 */
export const applicantStudentConversions = pgTable('applicant_student_conversions', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicantId: uuid('applicant_id').notNull().references(() => applicants.id).unique(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  offerAcceptanceId: uuid('offer_acceptance_id').notNull().references(() => offerAcceptances.id),
  studentId: uuid('student_id').notNull(), // Identity.students — set once, never reassigned
  convertedBy: uuid('converted_by').notNull(),
  convertedAt: timestamp('converted_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Tier-2 temporary applicant portal session (magic-link based, scoped to one
 * Application). Retired once conversion to Student happens.
 */
export const applicantPortalSessions = pgTable('applicant_portal_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  tokenHash: varchar('token_hash', { length: 255 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
