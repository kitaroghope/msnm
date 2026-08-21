import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateGradingRuleDto } from './dto/assessment.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class GradingRulesService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.gradingRules);
  }

  async create(dto: CreateGradingRuleDto, createdBy: string) {
    if (dto.effectiveEndDate && dto.effectiveStartDate >= dto.effectiveEndDate) {
      throw new BadRequestException('effectiveStartDate must be before effectiveEndDate');
    }
    const [row] = await this.db
      .insert(schema.gradingRules)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();
    return row;
  }
}
