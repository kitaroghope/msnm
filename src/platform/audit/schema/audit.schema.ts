import { pgTable, uuid, varchar, timestamp, jsonb, index } from 'drizzle-orm/pg-core';

/**
 * Platform / Audit — append-only trail for high-trust actions
 * (phase-2b §3, phase-9 "Audit and Traceability").
 *
 * This table has no updatedAt/deletedAt by design: an audit row is a fact,
 * not a mutable record. A database trigger created in the same migration
 * rejects UPDATE/DELETE/TRUNCATE, so immutability does not depend on every
 * future service remembering the rule.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),

    /** user = an authenticated actor, system = a script/migration, job = background worker. */
    actorType: varchar('actor_type', { length: 20 }).notNull().default('user'),
    actorId: uuid('actor_id'),
    /** Snapshot of who acted, so the trail stays readable if the user is later renamed. */
    actorLabel: varchar('actor_label', { length: 255 }),

    /** Dotted verb, e.g. "admission.decision.record", "payment.posted". */
    action: varchar('action', { length: 100 }).notNull(),
    /** Domain-owned table or aggregate the action applied to. */
    targetType: varchar('target_type', { length: 60 }).notNull(),
    targetId: varchar('target_id', { length: 64 }),

    previousState: jsonb('previous_state'),
    newState: jsonb('new_state'),
    reason: varchar('reason', { length: 500 }),

    /** Correlates every audit row written during one HTTP request or job run. */
    requestId: varchar('request_id', { length: 64 }),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: varchar('user_agent', { length: 255 }),
  },
  (t) => ({
    targetIdx: index('audit_logs_target_idx').on(t.targetType, t.targetId, t.occurredAt),
    actorIdx: index('audit_logs_actor_idx').on(t.actorId, t.occurredAt),
    actionIdx: index('audit_logs_action_idx').on(t.action, t.occurredAt),
  }),
);
