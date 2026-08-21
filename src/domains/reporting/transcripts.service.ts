import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { CURRICULUM_CONTRACT, CurriculumContract } from '../curriculum/contracts/curriculum.contract';
import { ASSESSMENT_CONTRACT, AssessmentContract } from '../assessment/contracts/assessment.contract';
import { FINANCE_CONTRACT, FinanceContract } from '../finance/contracts/finance.contract';
import { POLICY_CONTRACT, PolicyContract } from '../policy/contracts/policy.contract';
import { GenerateTranscriptDto } from './dto/reporting.dto';

type Db = NodePgDatabase<typeof schema>;

/**
 * Phase 8's core rule: the transcript is an official presentation of
 * academic history, never the ledger itself. Every field here is read
 * through a contract and assembled fresh — nothing is recomputed
 * independently or guessed. Reporting is the terminal domain (position 8);
 * it may read from every earlier domain but writes back into none of them.
 */
@Injectable()
export class TranscriptsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
    @Inject(CURRICULUM_CONTRACT) private readonly curriculum: CurriculumContract,
    @Inject(ASSESSMENT_CONTRACT) private readonly assessment: AssessmentContract,
    @Inject(FINANCE_CONTRACT) private readonly finance: FinanceContract,
    @Inject(POLICY_CONTRACT) private readonly policy: PolicyContract,
  ) {}

  private async assembleContent(studentId: string, programEnrollmentId: string) {
    const student = await this.identity.getStudentSummary(studentId);
    if (!student) throw new NotFoundException('Student not found');

    const enrollment = await this.academicLifecycle.getCurrentProgramEnrollment(studentId);
    const curriculumVersionId = await this.curriculum.getCurrentCurriculumVersionId(studentId);
    const results = await this.assessment.listPublishedResultsForStudent(studentId);
    const graduation = await this.policy.getLatestGraduationDecision(studentId, programEnrollmentId);

    const courseUnits = await Promise.all(
      results.map(async (r) => {
        const unit = await this.curriculum.getCourseUnitSummary(r.courseUnitId);
        return { courseCode: unit?.code ?? r.courseUnitId, courseTitle: unit?.title, creditUnits: unit?.creditUnits, gradeCode: r.gradeCode, gradePoint: r.gradePoint, resultStatus: r.resultStatus };
      }),
    );

    return {
      student: { studentNumber: student.studentNumber, fullName: student.fullName, status: student.status },
      programEnrollment: enrollment,
      curriculumVersionId,
      courseUnits,
      graduation,
      generatedAt: new Date().toISOString(),
    };
  }

  /** Live preview — never persisted, always reflects current source data (Phase 8 guidance). */
  async preview(dto: GenerateTranscriptDto) {
    return this.assembleContent(dto.studentId, dto.programEnrollmentId);
  }

  listForStudent(studentId: string) {
    return this.db.select().from(schema.transcripts).where(eq(schema.transcripts.studentId, studentId));
  }

  /**
   * Official issuance — persisted as a frozen snapshot. Gated on approved
   * graduation and finance clearance (Phase 8's "transcript restrictions"
   * guidance), enforced through policy/finance, not by editing transcript
   * data itself.
   */
  async issue(dto: GenerateTranscriptDto, issuedBy: string) {
    const graduation = await this.policy.getLatestGraduationDecision(dto.studentId, dto.programEnrollmentId);
    if (!graduation || graduation.decisionStatus !== 'approved') {
      throw new BadRequestException('Official transcript issuance requires an approved graduation decision');
    }

    const balance = await this.finance.getStudentBalance(dto.studentId);
    if (balance.totalOutstanding > 0) {
      throw new BadRequestException(`Cannot issue transcript with outstanding balance of ${balance.totalOutstanding}`);
    }

    const content = await this.assembleContent(dto.studentId, dto.programEnrollmentId);
    const transcriptNumber = `TRX-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;

    const [row] = await this.db
      .insert(schema.transcripts)
      .values({
        studentId: dto.studentId,
        programEnrollmentId: dto.programEnrollmentId,
        transcriptNumber,
        issueDate: new Date(),
        transcriptStatus: 'issued',
        generationMode: 'issued_snapshot',
        issuedBy,
        approvedBy: issuedBy,
        approvedAt: new Date(),
        contentSnapshot: content,
        createdBy: issuedBy,
        updatedBy: issuedBy,
      })
      .returning();
    return row;
  }

  /** Revocation preserves the record (never deletes) — Phase 8's reissue/revocation guidance. */
  async revoke(id: string, reason: string, revokedBy: string) {
    const [row] = await this.db
      .update(schema.transcripts)
      .set({ transcriptStatus: 'revoked', remarks: reason, updatedBy: revokedBy })
      .where(eq(schema.transcripts.id, id))
      .returning();
    if (!row) throw new NotFoundException('Transcript not found');
    return row;
  }
}
