import { Injectable, Inject } from '@nestjs/common';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateExamAccessRuleDto } from './dto/policy.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class ExamAccessRulesService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.examAccessRules);
  }

  create(dto: CreateExamAccessRuleDto, createdBy: string) {
    return this.db
      .insert(schema.examAccessRules)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning()
      .then(([row]) => row);
  }
}
