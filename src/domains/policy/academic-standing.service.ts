import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import { AuditService } from '../../platform/audit/audit.service';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class AcademicStandingService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  listForStudent(studentId: string) {
    return this.db.select().from(schema.academicStanding).where(eq(schema.academicStanding.studentId, studentId));
  }

  /**
   * Derives standing from a specific ProgressEvaluation plus this student's
   * own prior standing history (same-domain query — no contract needed
   * since both tables are Policy-owned). A repeated "repeat_required"
   * outcome escalates from warning to probation rather than resetting.
   */
  async deriveFromProgressEvaluation(progressEvaluationId: string, decidedBy: string) {
    const [evaluation] = await this.db
      .select()
      .from(schema.progressEvaluations)
      .where(eq(schema.progressEvaluations.id, progressEvaluationId))
      .limit(1);
    if (!evaluation) throw new NotFoundException('Progress evaluation not found');

    const priorStandings = await this.db
      .select()
      .from(schema.academicStanding)
      .where(and(eq(schema.academicStanding.studentId, evaluation.studentId), eq(schema.academicStanding.programEnrollmentId, evaluation.programEnrollmentId)));
    const hasPriorWarningOrProbation = priorStandings.some((s) => s.standingStatus === 'warning' || s.standingStatus === 'probation');

    let standingStatus: string;
    let evaluationReason: string;
    if (evaluation.evaluationStatus === 'progressing' || evaluation.evaluationStatus === 'completed') {
      standingStatus = 'good_standing';
      evaluationReason = `Derived from progress evaluation: ${evaluation.evaluationStatus}`;
    } else if (evaluation.evaluationStatus === 'repeat_required' || evaluation.evaluationStatus === 'exclusion_recommended') {
      standingStatus = hasPriorWarningOrProbation ? 'probation' : 'warning';
      evaluationReason = hasPriorWarningOrProbation
        ? 'Repeat progression issue following a prior warning/probation — escalated to probation'
        : 'First progression issue on record — set to warning';
    } else {
      standingStatus = 'good_standing';
      evaluationReason = `Derived from progress evaluation: ${evaluation.evaluationStatus} (conditional)`;
    }

    const [row] = await this.db
      .insert(schema.academicStanding)
      .values({
        studentId: evaluation.studentId,
        programEnrollmentId: evaluation.programEnrollmentId,
        semesterId: evaluation.semesterId,
        standingStatus,
        evaluationReference: evaluation.id,
        evaluationReason,
        derivationContext: {
          progressEvaluation: {
            id: evaluation.id,
            evaluationStatus: evaluation.evaluationStatus,
            evaluationDate: evaluation.evaluationDate,
          },
          priorStandingStatuses: priorStandings.map((s) => s.standingStatus),
          escalationRule:
            evaluation.evaluationStatus === 'repeat_required' || evaluation.evaluationStatus === 'exclusion_recommended'
              ? hasPriorWarningOrProbation
                ? 'repeat_after_warning_or_probation'
                : 'first_progression_issue'
              : 'no_progression_issue',
          outcome: standingStatus,
          decidedBy,
          decidedAt: new Date().toISOString(),
        },
        createdBy: decidedBy,
        updatedBy: decidedBy,
      })
      .returning();

    await this.audit.record({
      action: 'policy.standing.derived',
      targetType: 'academic_standing',
      targetId: row.id,
      newState: {
        standingStatus,
        evaluationReason,
        progressEvaluationId: evaluation.id,
        programEnrollmentId: evaluation.programEnrollmentId,
      },
    });
    return row;
  }

  async getLatestForEnrollment(studentId: string, programEnrollmentId: string) {
    const rows = await this.db
      .select()
      .from(schema.academicStanding)
      .where(and(eq(schema.academicStanding.studentId, studentId), eq(schema.academicStanding.programEnrollmentId, programEnrollmentId)));
    if (rows.length === 0) return null;
    return rows.reduce((latest, r) => (r.effectiveDate > latest.effectiveDate ? r : latest));
  }
}
