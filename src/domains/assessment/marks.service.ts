import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { TEACHING_CONTRACT, TeachingContract } from '../teaching/contracts/teaching.contract';
import { EnterMarkDto, ModerateMarkDto } from './dto/assessment.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class MarksService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(TEACHING_CONTRACT) private readonly teaching: TeachingContract,
  ) {}

  listForAttempt(courseAttemptId: string) {
    return this.db.select().from(schema.marks).where(eq(schema.marks.courseAttemptId, courseAttemptId));
  }

  async enter(dto: EnterMarkDto, enteredBy: string) {
    const attempt = await this.teaching.getCourseAttemptSummary(dto.courseAttemptId);
    if (!attempt) throw new NotFoundException('Course attempt not found');

    const [component] = await this.db
      .select()
      .from(schema.assessmentComponents)
      .where(eq(schema.assessmentComponents.id, dto.assessmentComponentId))
      .limit(1);
    if (!component) throw new NotFoundException('Assessment component not found');
    if (component.courseOfferingId !== attempt.courseOfferingId) {
      throw new BadRequestException('Assessment component does not belong to this attempt\'s course offering');
    }
    if (dto.rawMark > component.maximumMark) {
      throw new BadRequestException(`rawMark cannot exceed the component's maximumMark (${component.maximumMark})`);
    }

    const existingMarks = await this.db.select().from(schema.marks).where(eq(schema.marks.courseAttemptId, dto.courseAttemptId));
    const already = existingMarks.find((m) => m.assessmentComponentId === dto.assessmentComponentId);
    if (already) {
      if (already.markStatus === 'locked') throw new BadRequestException('Mark is locked and cannot be edited');
      const [row] = await this.db
        .update(schema.marks)
        .set({ rawMark: dto.rawMark, remarks: dto.remarks, modifiedBy: enteredBy, modifiedAt: new Date(), markStatus: 'submitted' })
        .where(eq(schema.marks.id, already.id))
        .returning();
      return row;
    }

    const [row] = await this.db
      .insert(schema.marks)
      .values({
        courseAttemptId: dto.courseAttemptId,
        assessmentComponentId: dto.assessmentComponentId,
        studentId: attempt.studentId,
        rawMark: dto.rawMark,
        remarks: dto.remarks,
        enteredBy,
        markStatus: 'submitted',
      })
      .returning();
    return row;
  }

  async moderate(markId: string, dto: ModerateMarkDto, moderatedBy: string) {
    const [mark] = await this.db.select().from(schema.marks).where(eq(schema.marks.id, markId)).limit(1);
    if (!mark) throw new NotFoundException('Mark not found');
    if (mark.markStatus === 'locked') throw new BadRequestException('Mark is locked and cannot be moderated');

    const [row] = await this.db
      .update(schema.marks)
      .set({
        adjustedMark: dto.adjustedMark,
        moderationReason: dto.moderationReason,
        moderatedBy,
        moderatedAt: new Date(),
        markStatus: 'moderated',
      })
      .where(eq(schema.marks.id, markId))
      .returning();
    return row;
  }

  async lock(markId: string) {
    const [row] = await this.db
      .update(schema.marks)
      .set({ markStatus: 'locked' })
      .where(eq(schema.marks.id, markId))
      .returning();
    if (!row) throw new NotFoundException('Mark not found');
    return row;
  }
}
