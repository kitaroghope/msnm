import { Injectable } from '@nestjs/common';
import { NumberingService } from '../../../platform/numbering/numbering.service';
import * as schema from '../../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

type Db = NodePgDatabase<typeof schema>;

/**
 * Student numbers are allocated through the shared NumberingService like every
 * other institutional identifier. The call must stay inside the same
 * transaction as the Student insert so a failed conversion does not burn a
 * number (and a committed one always has its number).
 */
@Injectable()
export class GenerateStudentNumberAction {
  constructor(private readonly numbering: NumberingService) {}

  async execute(tx: Db, year: number): Promise<string> {
    return this.numbering.next('student', { year }, tx);
  }
}
