/**
 * Public contract for the Reporting domain.
 *
 * Reporting is the terminal domain (position 8): it reads from every earlier
 * domain and writes back into none. Phase 1's baseline still requires it to
 * expose "generated views and documents" as a stable surface, so an
 * institution-wide consumer (a portal, an external verifier, a regulator
 * export) can read a generated artifact without reaching into
 * `reports`/`transcripts` tables.
 *
 * Read-only: nothing outside Reporting creates or approves its artifacts.
 */
export const REPORTING_CONTRACT = Symbol('REPORTING_CONTRACT');

export interface GeneratedReportSummary {
  id: string;
  reportCode: string;
  name: string;
  reportType: string;
  reportScope: string;
  generationStatus: string;
  generationDate: Date;
  approvedBy: string | null;
  approvedAt: Date | null;
}

export interface IssuedTranscriptSummary {
  id: string;
  studentId: string;
  programEnrollmentId: string;
  transcriptNumber: string;
  issueStatus: string;
  issueDate: Date;
  issuedBy: string | null;
}

export interface ReportingContract {
  /** The reports generated for a student (operational summaries, statements). */
  listStudentReports(studentId: string): Promise<GeneratedReportSummary[]>;
  /** Transcripts issued to a student, newest first. */
  listIssuedTranscripts(studentId: string): Promise<IssuedTranscriptSummary[]>;
}
