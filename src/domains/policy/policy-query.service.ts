import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  AcademicStandingSummary,
  ExamEligibilitySummary,
  GraduationStatusSummary,
  PolicyContract,
  ProgressEvaluationSummary,
} from './contracts/policy.contract';

type Db = NodePgDatabase<typeof schema>;

/**
 * The Policy contract's read surface.
 *
 * Phase 1's baseline lists "eligibility, standing, progression, graduation" as
 * the policy contract. The services that *produce* those outcomes each own
 * their write path; this facade is what other domains read them through, so
 * Reporting never imports policy tables and Policy keeps one public shape.
 *
 * Read-only by design: nothing outside Policy decides policy.
 */
@Injectable()
export class PolicyQueryService implements PolicyContract {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async getLatestExamEligibility(
    studentId: string,
    semesterId: string,
  ): Promise<ExamEligibilitySummary | null> {
    const [row] = await this.db
      .select({
        id: schema.examEligibility.id,
        studentId: schema.examEligibility.studentId,
        semesterId: schema.examEligibility.semesterId,
        courseOfferingId: schema.examEligibility.courseOfferingId,
        eligibilityStatus: schema.examEligibility.eligibilityStatus,
        isOverride: schema.examEligibility.isOverride,
        evaluationDate: schema.examEligibility.evaluationDate,
      })
      .from(schema.examEligibility)
      .where(
        and(
          eq(schema.examEligibility.studentId, studentId),
          eq(schema.examEligibility.semesterId, semesterId),
        ),
      )
      .orderBy(desc(schema.examEligibility.evaluationDate))
      .limit(1);
    return row ?? null;
  }

  async getCurrentAcademicStanding(studentId: string): Promise<AcademicStandingSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.academicStanding.id,
        studentId: schema.academicStanding.studentId,
        programEnrollmentId: schema.academicStanding.programEnrollmentId,
        semesterId: schema.academicStanding.semesterId,
        standingStatus: schema.academicStanding.standingStatus,
        effectiveDate: schema.academicStanding.effectiveDate,
      })
      .from(schema.academicStanding)
      .where(eq(schema.academicStanding.studentId, studentId))
      .orderBy(desc(schema.academicStanding.effectiveDate))
      .limit(1);
    return row ?? null;
  }

  async getLatestProgressEvaluation(
    studentId: string,
    programEnrollmentId: string,
  ): Promise<ProgressEvaluationSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.progressEvaluations.id,
        studentId: schema.progressEvaluations.studentId,
        programEnrollmentId: schema.progressEvaluations.programEnrollmentId,
        semesterId: schema.progressEvaluations.semesterId,
        evaluationStatus: schema.progressEvaluations.evaluationStatus,
        evaluationDate: schema.progressEvaluations.evaluationDate,
      })
      .from(schema.progressEvaluations)
      .where(
        and(
          eq(schema.progressEvaluations.studentId, studentId),
          eq(schema.progressEvaluations.programEnrollmentId, programEnrollmentId),
        ),
      )
      .orderBy(desc(schema.progressEvaluations.evaluationDate))
      .limit(1);
    return row ?? null;
  }

  async getLatestGraduationDecision(
    studentId: string,
    programEnrollmentId: string,
  ): Promise<GraduationStatusSummary | null> {
    const [row] = await this.db
      .select({
        studentId: schema.graduationDecisions.studentId,
        decisionStatus: schema.graduationDecisions.decisionStatus,
        decisionDate: schema.graduationDecisions.decisionDate,
        classificationReference: schema.graduationDecisions.classificationReference,
      })
      .from(schema.graduationDecisions)
      .where(
        and(
          eq(schema.graduationDecisions.studentId, studentId),
          eq(schema.graduationDecisions.programEnrollmentId, programEnrollmentId),
        ),
      )
      .orderBy(desc(schema.graduationDecisions.decisionDate))
      .limit(1);
    return row ?? null;
  }
}
