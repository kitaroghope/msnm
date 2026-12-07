import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import { AuditService } from '../../platform/audit/audit.service';
import { APPROVAL_CONTRACT, ApprovalContract } from '../../platform/approval/contracts/approval.contract';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { TEACHING_CONTRACT, TeachingContract } from '../teaching/contracts/teaching.contract';
import { AssessmentContract, PublishedResultSummary } from './contracts/assessment.contract';
import { ApproveResultDto } from './dto/assessment.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class ResultsService implements AssessmentContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(TEACHING_CONTRACT) private readonly teaching: TeachingContract,
    private readonly audit: AuditService,
    @Inject(APPROVAL_CONTRACT) private readonly approvals: ApprovalContract,
  ) {}

  async getPublishedResult(courseAttemptId: string): Promise<PublishedResultSummary | null> {
    const [row] = await this.db
      .select({
        courseAttemptId: schema.results.courseAttemptId,
        studentId: schema.results.studentId,
        courseUnitId: schema.results.courseUnitId,
        gradeCode: schema.results.gradeCode,
        gradePoint: schema.results.gradePoint,
        resultStatus: schema.results.resultStatus,
      })
      .from(schema.results)
      .where(eq(schema.results.courseAttemptId, courseAttemptId))
      .limit(1);
    if (!row || row.resultStatus === 'pending') return null;
    return row;
  }

  async listPublishedResultsForStudent(studentId: string): Promise<PublishedResultSummary[]> {
    const rows = await this.db
      .select({
        courseAttemptId: schema.results.courseAttemptId,
        studentId: schema.results.studentId,
        courseUnitId: schema.results.courseUnitId,
        gradeCode: schema.results.gradeCode,
        gradePoint: schema.results.gradePoint,
        resultStatus: schema.results.resultStatus,
        publicationStatus: schema.results.publicationStatus,
      })
      .from(schema.results)
      .where(eq(schema.results.studentId, studentId));
    return rows.filter((r) => r.publicationStatus === 'published').map(({ publicationStatus, ...rest }) => rest);
  }

  /**
   * Phase 5 rule: raw marks and final results must remain distinguishable —
   * this computes the weighted total from submitted/moderated/locked marks
   * (using adjustedMark over rawMark where moderation occurred), but the
   * grade itself is staff-approved input, not auto-derived, since grade
   * boundary detail structures are explicitly deferred in this phase.
   * One current result per attempt: approving twice is rejected.
   */
  async approve(dto: ApproveResultDto, approvedBy: string) {
    const attempt = await this.teaching.getCourseAttemptSummary(dto.courseAttemptId);
    if (!attempt) throw new NotFoundException('Course attempt not found');
    if (attempt.attemptStatus === 'withdrawn') throw new BadRequestException('A withdrawn attempt cannot receive a result');

    const [existingResult] = await this.db.select().from(schema.results).where(eq(schema.results.courseAttemptId, dto.courseAttemptId)).limit(1);
    if (existingResult) throw new BadRequestException('A result already exists for this attempt; use the correction workflow instead');

    const attemptMarks = await this.db.select().from(schema.marks).where(eq(schema.marks.courseAttemptId, dto.courseAttemptId));
    if (attemptMarks.length === 0) throw new BadRequestException('Cannot approve a result with no marks recorded');

    const components = await this.db.select().from(schema.assessmentComponents);
    const componentById = new Map(components.map((c) => [c.id, c]));

    let weightedTotal = 0;
    let rawTotal = 0;
    for (const mark of attemptMarks) {
      const component = componentById.get(mark.assessmentComponentId);
      if (!component) continue;
      const effectiveMark = mark.adjustedMark ?? mark.rawMark;
      rawTotal += effectiveMark;
      weightedTotal += (effectiveMark / component.maximumMark) * component.weightPercentage;
    }

    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(schema.results)
        .values({
          courseAttemptId: dto.courseAttemptId,
          studentId: attempt.studentId,
          courseUnitId: attempt.courseUnitId,
          gradingRuleId: dto.gradingRuleId,
          rawTotalMark: rawTotal,
          finalMark: weightedTotal,
          gradeCode: dto.gradeCode,
          gradePoint: dto.gradePoint,
          resultStatus: dto.resultStatus,
          publicationStatus: 'approved',
          approvedBy,
          approvedAt: new Date(),
          createdBy: approvedBy,
          updatedBy: approvedBy,
        })
        .returning();

      // The result decides the attempt's outcome, but `course_attempts` is a
      // Teaching table — so report it through the contract, inside this
      // transaction, instead of writing another domain's row.
      await this.teaching.recordAttemptOutcome(
        {
          courseAttemptId: row.courseAttemptId,
          attemptStatus: row.resultStatus === 'passed' ? 'passed' : 'failed',
          updatedBy: approvedBy,
        },
        tx,
      );

      await this.approvals.decide({
        targetType: 'result',
        targetId: row.id,
        decision: 'approved',
        decidedBy: approvedBy,
      });

      await this.audit.record(
        {
          action: 'assessment.result.approved',
          targetType: 'result',
          targetId: row.id,
          actorId: approvedBy,
          previousState: { resultExisted: false },
          newState: {
            courseAttemptId: row.courseAttemptId,
            finalMark: row.finalMark,
            gradeCode: row.gradeCode,
            resultStatus: row.resultStatus,
            publicationStatus: row.publicationStatus,
          },
        },
        tx,
      );

      return row;
    });
  }

  /** Publication is a distinct governed event (Phase 5) — approval alone does not make a result visible. */
  async publish(courseAttemptId: string, publishedBy: string) {
    const [existing] = await this.db.select().from(schema.results).where(eq(schema.results.courseAttemptId, courseAttemptId)).limit(1);
    if (!existing) throw new NotFoundException('Result not found for this attempt');
    if (existing.publicationStatus !== 'approved') throw new BadRequestException('Result must be approved before publishing');

    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.results)
        .set({ publicationStatus: 'published', publishedBy, publishedAt: new Date(), updatedBy: publishedBy })
        .where(eq(schema.results.courseAttemptId, courseAttemptId))
        .returning();

      await this.audit.record(
        {
          action: 'assessment.result.published',
          targetType: 'result',
          targetId: row.id,
          actorId: publishedBy,
          previousState: { publicationStatus: existing.publicationStatus },
          newState: { publicationStatus: row.publicationStatus },
        },
        tx,
      );

      return row;
    });
  }
}
