import { Injectable, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { NUMBER_FORMATS, NumberFormatKey } from './number-formats';

type Db = NodePgDatabase<typeof schema>;

export interface AllocateNumberOptions {
  /** Overrides the calendar year used by year-scoped formats. */
  year?: number;
}

/**
 * Shared reference generator for every institutional business identifier.
 *
 * The counter increment is a single statement, so it is safe to call inside a
 * caller's transaction (the number is rolled back with the business write if
 * that transaction fails) and safe under concurrency: Postgres serializes the
 * ON CONFLICT DO UPDATE for the same key, so no two callers read the same
 * "next value".
 */
@Injectable()
export class NumberingService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /**
   * Allocates the next formatted number for `formatKey`.
   * Pass the active transaction when the caller is already inside one.
   */
  async next(formatKey: NumberFormatKey, options: AllocateNumberOptions = {}, tx?: Db): Promise<string> {
    const format = NUMBER_FORMATS[formatKey];
    const year = format.yearScoped ? (options.year ?? new Date().getUTCFullYear()) : undefined;
    const sequenceKey = year === undefined ? format.sequence : `${format.sequence}:${year}`;

    const result = await (tx ?? this.db).execute(sql`
      INSERT INTO number_sequences (key, last_value, updated_at)
      VALUES (${sequenceKey}, 1, now())
      ON CONFLICT (key) DO UPDATE
        SET last_value = number_sequences.last_value + 1,
            updated_at = now()
      RETURNING last_value
    `);

    const row = (result as any).rows?.[0] ?? (result as any)[0];
    if (!row) throw new Error(`Number sequence "${sequenceKey}" did not return a value`);

    const body = String(Number(row.last_value)).padStart(format.pad, '0');
    return year === undefined ? `${format.prefix}/${body}` : `${format.prefix}/${year}/${body}`;
  }
}
