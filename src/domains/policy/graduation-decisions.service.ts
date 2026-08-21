import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { FINANCE_CONTRACT, FinanceContract } from '../finance/contracts/finance.contract';
import { AcademicStandingService } from './academic-standing.service';
import { PolicyContract, GraduationStatusSummary } from './contracts/policy.contract';
import { EvaluateGraduationDto, ApproveGraduationDto } from './dto/policy.dto';

type Db = NodePgDatabase<typeof schema>;

/**
 * Phase 7's core distinction: system-detected eligibility for review is not
 * the same as board-approved graduation clearance. evaluate() only ever
 * produces "eligible_for_review" or "pending" — approve() is the separate,
 * explicitly governed institutional action.
 */
@Injectable()
export class GraduationDecisionsService implements PolicyContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(FINANCE_CONTRACT) private readonly finance: FinanceContract,
    private readonly academicStanding: AcademicStandingService,
  ) {}

  async getLatestGraduationDecision(studentId: string, programEnrollmentId: string): Promise<GraduationStatusSummary | null> {
    const rows = await this.db
      .select()
      .from(schema.graduationDecisions)
      .where(eq(schema.graduationDecisions.studentId, studentId));
    const forEnrollment = rows.filter((r) => r.programEnrollmentId === programEnrollmentId);
    if (forEnrollment.length === 0) return null;
    const latest = forEnrollment.reduce((a, b) => (b.decisionDate > a.decisionDate ? b : a));
    return {
      studentId: latest.studentId,
      decisionStatus: latest.decisionStatus,
      decisionDate: latest.decisionDate,
      classificationReference: latest.classificationReference,
    };
  }

  listForStudent(studentId: string) {
    return this.db.select().from(schema.graduationDecisions).where(eq(schema.graduationDecisions.studentId, studentId));
  }

  async evaluate(dto: EvaluateGraduationDto, evaluatedBy: string) {
    const balance = await this.finance.getStudentBalance(dto.studentId);
    const standing = await this.academicStanding.getLatestForEnrollment(dto.studentId, dto.programEnrollmentId);

    const financeCleared = balance.totalOutstanding === 0;
    const standingOk = standing !== null && (standing.standingStatus === 'good_standing' || standing.standingStatus === 'cleared');

    const decisionStatus = financeCleared && standingOk ? 'eligible_for_review' : 'pending';
    const reasons: string[] = [];
    if (!financeCleared) reasons.push(`outstanding balance of ${balance.totalOutstanding}`);
    if (!standingOk) reasons.push(`academic standing is ${standing?.standingStatus ?? 'undetermined'}`);
    const decisionReason = decisionStatus === 'eligible_for_review' ? 'Finance cleared and academic standing is good' : `Blocked by: ${reasons.join(', ')}`;

    const [row] = await this.db
      .insert(schema.graduationDecisions)
      .values({
        studentId: dto.studentId,
        programEnrollmentId: dto.programEnrollmentId,
        decisionStatus,
        decisionReason,
        createdBy: evaluatedBy,
        updatedBy: evaluatedBy,
      })
      .returning();
    return row;
  }

  /** The governed institutional action — separate from evaluate(). */
  async approve(id: string, dto: ApproveGraduationDto, approvedBy: string) {
    const [existing] = await this.db.select().from(schema.graduationDecisions).where(eq(schema.graduationDecisions.id, id)).limit(1);
    if (!existing) throw new NotFoundException('Graduation decision not found');
    if (existing.decisionStatus !== 'eligible_for_review') {
      throw new BadRequestException('Only decisions marked eligible_for_review can be approved');
    }

    const [row] = await this.db
      .update(schema.graduationDecisions)
      .set({
        decisionStatus: dto.decisionStatus,
        decisionReason: dto.decisionReason ?? existing.decisionReason,
        graduationPeriodReference: dto.graduationPeriodReference,
        classificationReference: dto.classificationReference,
        approvedBy,
        approvedAt: new Date(),
        updatedBy: approvedBy,
      })
      .where(eq(schema.graduationDecisions.id, id))
      .returning();
    return row;
  }
}
