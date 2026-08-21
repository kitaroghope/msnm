import { Injectable, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from '../../../platform/database/database.module';
import * as schema from '../../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

type Db = NodePgDatabase<typeof schema>;

/**
 * Generates a student number deterministically inside the same transaction
 * that inserts the Student row, using a row lock on a per-year counter to
 * avoid the classic "count existing rows, +1" race condition.
 */
@Injectable()
export class GenerateStudentNumberAction {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async execute(tx: Db, year: number): Promise<string> {
    // SELECT ... FOR UPDATE on a dedicated sequence row avoids two concurrent
    // conversions computing the same "next number" from a COUNT(*).
    const result = await tx.execute(sql`
      INSERT INTO student_number_sequences (year, last_value)
      VALUES (${year}, 1)
      ON CONFLICT (year) DO UPDATE SET last_value = student_number_sequences.last_value + 1
      RETURNING last_value
    `);
    const row = (result as any).rows?.[0] ?? (result as any)[0];
    const nextValue = Number(row.last_value);
    return `MSNM/${year}/${String(nextValue).padStart(5, '0')}`;
  }
}
