import { ReportingQueryService } from './reporting-query.service';
import { createFakeDb } from '../../testing/db-mock';

/**
 * Reporting exposes nothing today, so "what has been generated or issued for
 * this student" is answerable only by reading its tables. The contract facade
 * gives outside consumers the two artifacts Reporting actually produces:
 * generated reports and issued transcripts.
 *
 * The tests pin the scope filter: a cohort/institution report must not appear
 * as a student's own document.
 */
describe('ReportingQueryService', () => {
  const report = (overrides: Record<string, unknown>) => ({
    id: 'report-1',
    reportCode: 'STUDENT-SUMMARY',
    name: 'Academic Summary — Jane Doe',
    reportType: 'operational',
    reportScope: 'student',
    generationStatus: 'generated',
    generationDate: new Date('2026-03-01'),
    approvedBy: null,
    approvedAt: null,
    parameterReference: { studentId: 'student-1', programEnrollmentId: 'enroll-1' },
    ...overrides,
  });

  it('returns only the reports generated for the requested student', async () => {
    const { db } = createFakeDb({
      selects: [
        [
          report({ id: 'report-1' }),
          report({ id: 'report-2', parameterReference: { studentId: 'student-2' } }),
          report({ id: 'report-3', reportScope: 'institution', parameterReference: null }),
        ],
      ],
    });
    const service = new ReportingQueryService(db);

    const reports = await service.listStudentReports('student-1');

    expect(reports.map((r) => r.id)).toEqual(['report-1']);
    // The jsonb parameter blob is an implementation detail, not contract shape.
    expect(reports[0]).not.toHaveProperty('parameterReference');
  });

  it('returns an empty list for a student with no reports', async () => {
    const { db } = createFakeDb({ selects: [[]] });
    const service = new ReportingQueryService(db);

    expect(await service.listStudentReports('student-1')).toEqual([]);
  });

  it('lists issued transcripts and excludes drafts', async () => {
    const { db } = createFakeDb({
      selects: [
        [
          {
            id: 'tr-1',
            studentId: 'student-1',
            programEnrollmentId: 'enroll-1',
            transcriptNumber: 'TRN/2026/000001',
            issueStatus: 'issued',
            issueDate: new Date('2026-07-02'),
            issuedBy: 'staff-1',
          },
          {
            id: 'tr-2',
            studentId: 'student-1',
            programEnrollmentId: 'enroll-1',
            transcriptNumber: 'TRN/2026/000002',
            issueStatus: 'draft',
            issueDate: null,
            issuedBy: null,
          },
        ],
      ],
    });
    const service = new ReportingQueryService(db);

    const transcripts = await service.listIssuedTranscripts('student-1');

    expect(transcripts).toHaveLength(1);
    expect(transcripts[0]).toMatchObject({ transcriptNumber: 'TRN/2026/000001', issueStatus: 'issued' });
  });
});
