import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import { AuditService } from '../../platform/audit/audit.service';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { TEACHING_CONTRACT, TeachingContract } from '../teaching/contracts/teaching.contract';
import { EnterMarkDto, ModerateMarkDto } from './dto/assessment.dto';

type Db = NodePgDatabase<typeof schema>;

/**
 * Every write path here is paired with an audit row in the same transaction
 * (phase-9: "mark entry and correction" must be explainable). Corrections
 * record both the previous and the new mark, so a disputed grade can be
 * reconstructed rather than merely proving that someone edited it.
 */
@Injectable()
export class MarksService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(TEACHING_CONTRACT) private readonly teaching: TeachingContract,
    private readonly audit: AuditService,
  ) {}

  listForAttempt(courseAttemptId: string) {
    return this.db.select().from(schema.marks).where(eq(schema.marks.courseAttemptId, courseAttemptId));
  }

  async enter(dto: EnterMarkDto, enteredBy: string) {
    const attempt = await this.teaching.getCourseAttemptSummary(dto.courseAttemptId);
    if (!attempt) throw new NotFoundException('Course attempt not found');
    if (attempt.attemptStatus === 'withdrawn') throw new BadRequestException('Marks cannot be entered for a withdrawn attempt');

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
      return this.db.transaction(async (tx) => {
        const [row] = await tx
          .update(schema.marks)
          .set({ rawMark: dto.rawMark, remarks: dto.remarks, modifiedBy: enteredBy, modifiedAt: new Date(), markStatus: 'submitted' })
          .where(eq(schema.marks.id, already.id))
          .returning();

        await this.audit.record(
          {
            action: 'assessment.mark.corrected',
            targetType: 'mark',
            targetId: row.id,
            actorId: enteredBy,
            previousState: { rawMark: already.rawMark, remarks: already.remarks, markStatus: already.markStatus },
            newState: { rawMark: row.rawMark, remarks: row.remarks, markStatus: row.markStatus },
            reason: dto.remarks,
          },
          tx,
        );

        return row;
      });
    }

    return this.db.transaction(async (tx) => {
      await this.teaching.startAttemptAssessment(dto.courseAttemptId, tx);
      const [row] = await tx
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

      await this.audit.record(
        {
          action: 'assessment.mark.entered',
          targetType: 'mark',
          targetId: row.id,
          actorId: enteredBy,
          newState: {
            courseAttemptId: row.courseAttemptId,
            assessmentComponentId: row.assessmentComponentId,
            rawMark: row.rawMark,
            markStatus: row.markStatus,
          },
        },
        tx,
      );

      return row;
    });
  }

  async moderate(markId: string, dto: ModerateMarkDto, moderatedBy: string) {
    const [mark] = await this.db.select().from(schema.marks).where(eq(schema.marks.id, markId)).limit(1);
    if (!mark) throw new NotFoundException('Mark not found');
    if (mark.markStatus === 'locked') throw new BadRequestException('Mark is locked and cannot be moderated');

    return this.db.transaction(async (tx) => {
      const [row] = await tx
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

      await this.audit.record(
        {
          action: 'assessment.mark.moderated',
          targetType: 'mark',
          targetId: row.id,
          actorId: moderatedBy,
          previousState: { rawMark: mark.rawMark, adjustedMark: mark.adjustedMark, markStatus: mark.markStatus },
          newState: { adjustedMark: row.adjustedMark, markStatus: row.markStatus },
          reason: dto.moderationReason,
        },
        tx,
      );

      return row;
    });
  }

  async lock(markId: string, lockedBy: string) {
    const [mark] = await this.db.select().from(schema.marks).where(eq(schema.marks.id, markId)).limit(1);
    if (!mark) throw new NotFoundException('Mark not found');

    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.marks)
        .set({ markStatus: 'locked' })
        .where(eq(schema.marks.id, markId))
        .returning();

      await this.audit.record(
        {
          action: 'assessment.mark.locked',
          targetType: 'mark',
          targetId: row.id,
          actorId: lockedBy,
          previousState: { markStatus: mark.markStatus },
          newState: { markStatus: row.markStatus },
        },
        tx,
      );

      return row;
    });
  }
}
