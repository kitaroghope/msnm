import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { ASSESSMENT_CONTRACT, AssessmentContract } from '../assessment/contracts/assessment.contract';
import { AuditService } from '../../platform/audit/audit.service';
import { EvaluateProgressDto } from './dto/policy.dto';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class ProgressEvaluationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(ASSESSMENT_CONTRACT) private readonly assessment: AssessmentContract,
    private readonly audit: AuditService,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
  ) {}

  listForStudent(studentId: string) {
    return this.db.select().from(schema.progressEvaluations).where(eq(schema.progressEvaluations.studentId, studentId));
  }

  /**
   * Reads published results only, through the Assessment contract — a
   * progression judgment must be explainable from source academic outcomes,
   * not recomputed independently (Phase 7).
   */
  async evaluate(dto: EvaluateProgressDto, evaluatedBy: string) {
    if (dto.courseAttemptIds.length === 0) throw new BadRequestException('At least one course attempt must be provided for evaluation');

    const enrollment = await this.academicLifecycle.getProgramEnrollmentSummary(dto.programEnrollmentId);
    if (!enrollment) throw new NotFoundException('Program enrollment not found');
    if (enrollment.studentId !== dto.studentId) {
      throw new BadRequestException('Program enrollment does not belong to this student');
    }

    const outcomes = [];
    for (const attemptId of dto.courseAttemptIds) {
      const result = await this.assessment.getPublishedResult(attemptId);
      if (!result) {
        throw new BadRequestException(`Attempt ${attemptId} has no published result — cannot evaluate progress until results are published`);
      }
      outcomes.push(result);
    }

    const failed = outcomes.filter((o) => o.resultStatus === 'failed');
    let evaluationStatus: string;
    if (failed.length === 0) {
      evaluationStatus = 'progressing';
    } else if (failed.length <= 1) {
      evaluationStatus = 'conditional_progress';
    } else {
      evaluationStatus = 'repeat_required';
    }

    const resultSummary = outcomes.map((o) => `${o.courseUnitId}:${o.gradeCode}(${o.resultStatus})`).join(', ');
    const evaluationReason = `${outcomes.length} attempt(s) evaluated, ${failed.length} failed`;

    const [row] = await this.db
      .insert(schema.progressEvaluations)
      .values({
        studentId: dto.studentId,
        programEnrollmentId: dto.programEnrollmentId,
        semesterId: dto.semesterId,
        evaluationStatus,
        evaluationReason,
        resultSummary,
        derivationContext: {
          // The rule as applied, not as documented elsewhere: one failed
          // attempt is still conditional progress; two or more requires a
          // repeat.
          thresholds: { failedForRepeat: 2 },
          failedCount: failed.length,
          attempts: outcomes.map((o) => ({
            courseAttemptId: o.courseAttemptId,
            courseUnitId: o.courseUnitId,
            gradeCode: o.gradeCode,
            resultStatus: o.resultStatus,
          })),
          outcome: evaluationStatus,
          evaluatedBy,
          evaluatedAt: new Date().toISOString(),
        },
        createdBy: evaluatedBy,
        updatedBy: evaluatedBy,
      })
      .returning();

    await this.audit.record({
      action: 'policy.progress_evaluated',
      targetType: 'progress_evaluation',
      targetId: row.id,
      newState: {
        evaluationStatus,
        evaluationReason,
        resultSummary,
        programEnrollmentId: dto.programEnrollmentId,
        semesterId: dto.semesterId,
        attemptsEvaluated: outcomes.length,
      },
    });
    return row;
  }
}
