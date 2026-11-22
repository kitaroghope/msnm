import { pgTable, varchar, integer, timestamp } from 'drizzle-orm/pg-core';

/**
 * Platform / Numbering — one atomic counter row per sequence key
 * (e.g. "student:2026", "invoice:2026"). Business identifiers are kept
 * separate from UUID primary keys (phase-2b §5) and are allocated with
 * INSERT ... ON CONFLICT DO UPDATE inside the caller's transaction, so two
 * concurrent requests can never receive the same number.
 */
export const numberSequences = pgTable('number_sequences', {
  key: varchar('key', { length: 80 }).primaryKey(),
  lastValue: integer('last_value').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
