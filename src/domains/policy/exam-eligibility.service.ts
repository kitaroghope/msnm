import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { FINANCE_CONTRACT, FinanceContract } from '../finance/contracts/finance.contract';
import { AuditService } from '../../platform/audit/audit.service';
import { EvaluateExamEligibilityDto, OverrideExamEligibilityDto } from './dto/policy.dto';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';

type Db = NodePgDatabase<typeof schema>;

/**
 * Phase 7 rule: policy consumes source records, it never mutates them.
 * Finance and Academic Lifecycle stay the source of truth for balance and
 * registration status — this only reads through their contracts and stores
 * its own evaluated outcome, with the reasoning preserved, not hidden.
 */
@Injectable()
export class ExamEligibilityService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
    @Inject(FINANCE_CONTRACT) private readonly finance: FinanceContract,
    private readonly audit: AuditService,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
  ) {}

  listForStudent(studentId: string) {
    return this.db.select().from(schema.examEligibility).where(eq(schema.examEligibility.studentId, studentId));
  }

  async evaluate(dto: EvaluateExamEligibilityDto, evaluatedBy: string) {
    const [rule] = await this.db.select().from(schema.examAccessRules).where(eq(schema.examAccessRules.id, dto.examAccessRuleId)).limit(1);
    if (!rule) throw new NotFoundException('Exam access rule not found');

    const student = await this.identity.getStudentSummary(dto.studentId);
    if (!student) throw new NotFoundException('Student not found');

    let eligibilityStatus: string;
    let evaluationReason: string;
    // What the rule actually read, recorded alongside the outcome so the
    // decision does not depend on today's data to be explained.
    const inputs: Record<string, unknown> = {};

    if (rule.ruleType === 'finance_clearance') {
      const balance = await this.finance.getStudentBalance(dto.studentId);
      inputs.totalOutstanding = balance.totalOutstanding;
      inputs.hasOverdueInvoice = balance.hasOverdueInvoice;
      inputs.threshold = 0;
      if (balance.totalOutstanding > 0) {
        eligibilityStatus = 'ineligible';
        evaluationReason = `Outstanding balance of ${balance.totalOutstanding} exceeds finance clearance requirement`;
      } else {
        eligibilityStatus = 'eligible';
        evaluationReason = 'No outstanding balance';
      }
    } else if (rule.ruleType === 'registration_required') {
      const regStatus = await this.academicLifecycle.isStudentActiveInSemester(dto.studentId, dto.semesterId);
      inputs.isRegistered = regStatus?.isRegistered ?? false;
      inputs.registrationStatus = regStatus?.status ?? null;
      if (!regStatus || !regStatus.isRegistered) {
        eligibilityStatus = 'ineligible';
        evaluationReason = `No approved semester registration found (status: ${regStatus?.status ?? 'none'})`;
      } else {
        eligibilityStatus = 'eligible';
        evaluationReason = 'Approved semester registration on file';
      }
    } else {
      eligibilityStatus = 'pending';
      evaluationReason = `Rule type "${rule.ruleType}" requires manual evaluation`;
    }

    const [row] = await this.db
      .insert(schema.examEligibility)
      .values({
        studentId: dto.studentId,
        semesterId: dto.semesterId,
        courseOfferingId: dto.courseOfferingId,
        examAccessRuleId: dto.examAccessRuleId,
        eligibilityStatus,
        evaluationReason,
        derivationContext: {
          rule: { id: rule.id, code: rule.code, ruleType: rule.ruleType, ruleScope: rule.ruleScope },
          inputs,
          outcome: eligibilityStatus,
          evaluatedBy,
          evaluatedAt: new Date().toISOString(),
        },
        createdBy: evaluatedBy,
        updatedBy: evaluatedBy,
      })
      .returning();

    await this.audit.record({
      action: 'policy.exam_eligibility.evaluated',
      targetType: 'exam_eligibility',
      targetId: row.id,
      newState: {
        eligibilityStatus,
        evaluationReason,
        examAccessRuleId: dto.examAccessRuleId,
        semesterId: dto.semesterId,
        courseOfferingId: dto.courseOfferingId ?? null,
      },
    });
    return row;
  }

  /** Overrides must be explicitly reasoned and auditable (Phase 7) — never a silent status flip. */
  async override(id: string, dto: OverrideExamEligibilityDto, approvedBy: string) {
    const [existing] = await this.db
      .select()
      .from(schema.examEligibility)
      .where(eq(schema.examEligibility.id, id))
      .limit(1);
    if (!existing) throw new NotFoundException('Exam eligibility record not found');

    const [row] = await this.db
      .update(schema.examEligibility)
      .set({
        eligibilityStatus: 'overridden',
        isOverride: true,
        overrideReason: dto.overrideReason,
        approvedBy,
        approvedAt: new Date(),
        updatedBy: approvedBy,
      })
      .where(eq(schema.examEligibility.id, id))
      .returning();
    if (!row) throw new NotFoundException('Exam eligibility record not found');

    await this.audit.record({
      action: 'policy.exam_eligibility.overridden',
      targetType: 'exam_eligibility',
      targetId: row.id,
      previousState: { eligibilityStatus: existing.eligibilityStatus, isOverride: existing.isOverride },
      newState: { eligibilityStatus: row.eligibilityStatus, overrideReason: dto.overrideReason },
      reason: dto.overrideReason,
    });
    return row;
  }
}
