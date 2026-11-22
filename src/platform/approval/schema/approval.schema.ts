import { pgTable, uuid, varchar, timestamp, index } from 'drizzle-orm/pg-core';

/**
 * Platform — the shared approval foundation (Phase 1 §2, "Workflow and
 * Approval Foundation").
 *
 * Phase 1 requires a consistent approval pattern rather than four unrelated
 * implementations. This table is that pattern: every governed decision — a
 * semester registration, a course registration, a result, a graduation
 * decision — is recorded as an approval request with the same columns, the
 * same lifecycle, and the same audit trail.
 *
 * The owning domain still keeps its own status columns (that is its business
 * state); this table records *who decided what, when, and why*, so the
 * institution can answer "show me everything pending" and "who approved this"
 * with one query.
 */
export const approvalRequests = pgTable(
  'approval_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** The governed object: semester_registration | course_registration | result | graduation_decision. */
    targetType: varchar('target_type', { length: 60 }).notNull(),
    targetId: varchar('target_id', { length: 64 }).notNull(),
    /** What is being approved. Several actions can exist for one target. */
    action: varchar('action', { length: 40 }).notNull().default('approve'),
    status: varchar('status', { length: 20 }).notNull().default('pending'), // pending|approved|rejected|withdrawn
    requestedBy: uuid('requested_by'),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    decidedBy: uuid('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    /** Why the request was raised. */
    reason: varchar('reason', { length: 500 }),
    /** Why the decision went the way it did — mandatory for a rejection. */
    decisionReason: varchar('decision_reason', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    targetIdx: index('approval_requests_target_idx').on(t.targetType, t.targetId),
    statusIdx: index('approval_requests_status_idx').on(t.status),
  }),
);
