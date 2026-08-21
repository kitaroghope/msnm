import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { TEACHING_CONTRACT, TeachingContract } from '../teaching/contracts/teaching.contract';
import { CreateAssessmentComponentDto } from './dto/assessment.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class AssessmentComponentsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(TEACHING_CONTRACT) private readonly teaching: TeachingContract,
  ) {}

  listForOffering(courseOfferingId: string) {
    return this.db.select().from(schema.assessmentComponents).where(eq(schema.assessmentComponents.courseOfferingId, courseOfferingId));
  }

  /**
   * Phase 5 rule: total component weighting should be institutionally
   * valid — enforced here as "must not exceed 100%" across active
   * components for the same offering.
   */
  async create(dto: CreateAssessmentComponentDto, createdBy: string) {
    const offering = await this.teaching.getCourseOfferingSummary(dto.courseOfferingId);
    if (!offering) throw new NotFoundException('Course offering not found');

    const existing = await this.db
      .select({ weightPercentage: schema.assessmentComponents.weightPercentage })
      .from(schema.assessmentComponents)
      .where(eq(schema.assessmentComponents.courseOfferingId, dto.courseOfferingId));
    const currentTotal = existing.reduce((sum, c) => sum + c.weightPercentage, 0);
    if (currentTotal + dto.weightPercentage > 100) {
      throw new BadRequestException(`Component weighting would exceed 100% (current total: ${currentTotal}%)`);
    }

    const [row] = await this.db
      .insert(schema.assessmentComponents)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();
    return row;
  }
}
