import { Injectable, Inject } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';
import { FINANCE_CONTRACT, FinanceContract } from '../finance/contracts/finance.contract';
import { POLICY_CONTRACT, PolicyContract } from '../policy/contracts/policy.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class ReportsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
    @Inject(FINANCE_CONTRACT) private readonly finance: FinanceContract,
    @Inject(POLICY_CONTRACT) private readonly policy: PolicyContract,
  ) {}

  list() {
    return this.db.select().from(schema.reports);
  }

  /** Operational report — distinct from Transcript's official-output governance; not restricted by finance/graduation state. */
  async generateStudentSummary(studentId: string, programEnrollmentId: string, generatedBy: string) {
    const student = await this.identity.getStudentSummary(studentId);
    const balance = await this.finance.getStudentBalance(studentId);
    const graduation = await this.policy.getLatestGraduationDecision(studentId, programEnrollmentId);

    const resultData = {
      student,
      balance,
      graduationStatus: graduation?.decisionStatus ?? 'not_evaluated',
    };

    const [row] = await this.db
      .insert(schema.reports)
      .values({
        reportCode: 'STUDENT-SUMMARY',
        name: `Academic Summary — ${student?.fullName ?? studentId}`,
        reportType: 'operational',
        reportScope: 'student',
        generationStatus: 'generated',
        generatedBy,
        parameterReference: { studentId, programEnrollmentId },
        resultData,
      })
      .returning();
    return row;
  }
}
