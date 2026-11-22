import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { FINANCE_CONTRACT, FinanceContract } from '../finance/contracts/finance.contract';
import { AuditService } from '../../platform/audit/audit.service';
import { AcademicStandingService } from './academic-standing.service';
import { GraduationStatusSummary } from './contracts/policy.contract';
import { EvaluateGraduationDto, ApproveGraduationDto } from './dto/policy.dto';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { APPROVAL_CONTRACT, ApprovalContract } from '../../platform/approval/contracts/approval.contract';

type Db = NodePgDatabase<typeof schema>;

/**
 * Phase 7's core distinction: system-detected eligibility for review is not
 * the same as board-approved graduation clearance. evaluate() only ever
 * produces "eligible_for_review" or "pending" — approve() is the separate,
 * explicitly governed institutional action.
 */
@Injectable()
export class GraduationDecisionsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(FINANCE_CONTRACT) private readonly finance: FinanceContract,
    private readonly audit: AuditService,
    private readonly academicStanding: AcademicStandingService,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
    @Inject(APPROVAL_CONTRACT) private readonly approvals: ApprovalContract,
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
    // The program enrollment is a cross-domain id: confirm it exists and
    // belongs to this student before a graduation decision is evaluated.
    const enrollment = await this.academicLifecycle.getProgramEnrollmentSummary(dto.programEnrollmentId);
    if (!enrollment) throw new NotFoundException('Program enrollment not found');
    if (enrollment.studentId !== dto.studentId) {
      throw new BadRequestException('Program enrollment does not belong to this student');
    }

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
        derivationContext: {
          // The clearance test as applied: zero balance and a good/cleared
          // standing. Recorded with the values, so a disputed decision can be
          // re-read rather than re-guessed.
          rules: { requiresZeroBalance: true, acceptedStanding: ['good_standing', 'cleared'] },
          finance: {
            totalOutstanding: balance.totalOutstanding,
            hasOverdueInvoice: balance.hasOverdueInvoice,
          },
          standing: standing
            ? {
                id: standing.id,
                standingStatus: standing.standingStatus,
                effectiveDate: standing.effectiveDate,
              }
            : null,
          outcome: decisionStatus,
          evaluatedBy,
          evaluatedAt: new Date().toISOString(),
        },
        createdBy: evaluatedBy,
        updatedBy: evaluatedBy,
      })
      .returning();

    await this.audit.record({
      action: 'policy.graduation.evaluated',
      targetType: 'graduation_decision',
      targetId: row.id,
      newState: {
        decisionStatus,
        decisionReason,
        studentId: dto.studentId,
        programEnrollmentId: dto.programEnrollmentId,
      },
    });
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

    await this.approvals.decide({
      targetType: 'graduation_decision',
      targetId: row.id,
      decision: dto.decisionStatus === 'approved' || dto.decisionStatus === 'conditionally_approved' ? 'approved' : 'rejected',
      decidedBy: approvedBy,
      decisionReason: dto.decisionReason ?? null,
    });

    await this.audit.record({
      action: 'policy.graduation.approved',
      targetType: 'graduation_decision',
      targetId: row.id,
      previousState: { decisionStatus: existing.decisionStatus },
      newState: {
        decisionStatus: row.decisionStatus,
        graduationPeriodReference: row.graduationPeriodReference,
        classificationReference: row.classificationReference,
      },
      reason: dto.decisionReason ?? null,
    });
    return row;
  }
}
