import { pgTable, uuid, varchar, integer, timestamp, jsonb, index } from 'drizzle-orm/pg-core';

/**
 * Reporting and Official Outputs domain (Phase 8) — terminal in the
 * dependency chain. Consumes every other domain's contract, owns none of
 * their source data, and never writes back into them. contentSnapshot
 * exists specifically so an issued transcript remains reproducible even if
 * source records later change — Phase 8's "persist only when there is
 * institutional value in persistence" rule.
 */

export const transcripts = pgTable(
  'transcripts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(),
    programEnrollmentId: uuid('program_enrollment_id').notNull(),
    transcriptNumber: varchar('transcript_number', { length: 40 }).notNull().unique(),
    generationDate: timestamp('generation_date', { withTimezone: true }).notNull().defaultNow(),
    issueDate: timestamp('issue_date', { withTimezone: true }),
    transcriptStatus: varchar('transcript_status', { length: 20 }).notNull().default('draft'), // draft|generated|approved|issued|reissued|revoked
    generationMode: varchar('generation_mode', { length: 20 }).notNull().default('live_preview'), // live_preview|issued_snapshot|regenerated_copy
    versionNumber: integer('version_number').notNull().default(1),
    issuedBy: uuid('issued_by'),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    contentSnapshot: jsonb('content_snapshot'), // frozen computed content at issuance time
    remarks: varchar('remarks', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentIdx: index('transcripts_student_idx').on(t.studentId),
  }),
);

export const reports = pgTable('reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportCode: varchar('report_code', { length: 40 }).notNull(),
  name: varchar('name', { length: 200 }).notNull(),
  reportType: varchar('report_type', { length: 20 }).notNull().default('operational'), // operational|management|regulatory|official|analytics
  reportScope: varchar('report_scope', { length: 20 }).notNull().default('student'), // student|cohort|program|department|institution
  generationDate: timestamp('generation_date', { withTimezone: true }).notNull().defaultNow(),
  generationStatus: varchar('generation_status', { length: 20 }).notNull().default('generated'), // draft|generated|approved|issued|archived
  generatedBy: uuid('generated_by'),
  approvedBy: uuid('approved_by'),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  parameterReference: jsonb('parameter_reference'),
  resultData: jsonb('result_data'),
  remarks: varchar('remarks', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
