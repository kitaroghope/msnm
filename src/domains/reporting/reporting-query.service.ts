import { Inject, Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  GeneratedReportSummary,
  IssuedTranscriptSummary,
  ReportingContract,
} from './contracts/reporting.contract';

type Db = NodePgDatabase<typeof schema>;

/**
 * Reporting's contract surface. Same reasoning as the policy facade: the
 * services that generate and issue artifacts keep their write paths, while
 * consumers read the *outputs* through one stable shape instead of the tables.
 */
@Injectable()
export class ReportingQueryService implements ReportingContract {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async listStudentReports(studentId: string): Promise<GeneratedReportSummary[]> {
    const rows = await this.db
      .select({
        id: schema.reports.id,
        reportCode: schema.reports.reportCode,
        name: schema.reports.name,
        reportType: schema.reports.reportType,
        reportScope: schema.reports.reportScope,
        generationStatus: schema.reports.generationStatus,
        generationDate: schema.reports.generationDate,
        approvedBy: schema.reports.approvedBy,
        approvedAt: schema.reports.approvedAt,
        parameterReference: schema.reports.parameterReference,
      })
      .from(schema.reports)
      .orderBy(desc(schema.reports.generationDate));

    // `parameter_reference` is jsonb, so the student scope is filtered in
    // memory: a malformed legacy parameter blob must not break the query for
    // everyone, and a report with no student scope (cohort/institution) is
    // correctly *not* reported as this student's.
    return rows
      .filter((row) => {
        const params = row.parameterReference as { studentId?: unknown } | null;
        return typeof params?.studentId === 'string' && params.studentId === studentId;
      })
      .map(({ parameterReference: _params, ...report }) => report as GeneratedReportSummary);
  }

  async listIssuedTranscripts(studentId: string): Promise<IssuedTranscriptSummary[]> {
    const rows = await this.db
      .select({
        id: schema.transcripts.id,
        studentId: schema.transcripts.studentId,
        programEnrollmentId: schema.transcripts.programEnrollmentId,
        transcriptNumber: schema.transcripts.transcriptNumber,
        issueStatus: schema.transcripts.transcriptStatus,
        issueDate: schema.transcripts.issueDate,
        issuedBy: schema.transcripts.issuedBy,
      })
      .from(schema.transcripts)
      .where(eq(schema.transcripts.studentId, studentId))
      .orderBy(desc(schema.transcripts.generationDate));

    return rows
      .filter((row) => row.issueStatus !== 'draft')
      .map((row) => ({ ...row, issueDate: row.issueDate ?? new Date(0) })) as IssuedTranscriptSummary[];
  }
}
