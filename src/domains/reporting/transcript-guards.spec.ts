import { BadRequestException } from '@nestjs/common';
import { TranscriptsService } from './transcripts.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 8's transcript rules, which the audit called out as untested:
 * issuance requires an approved graduation decision *and* finance clearance,
 * and revocation preserves the record instead of deleting it.
 *
 * These gates are the last thing standing between the institution and an
 * official document that certifies something untrue.
 */
describe('Transcript issue and revoke guards', () => {
  const dto = { studentId: 'student-1', programEnrollmentId: 'enroll-1' };

  const identity: any = {
    getStudentSummary: jest.fn(async () => ({ id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'graduated' })),
  };
  const academicLifecycle: any = {
    getCurrentProgramEnrollment: jest.fn(async () => ({ id: 'enroll-1', programId: 'program-1', status: 'completed', isCurrent: true })),
  };
  const curriculum: any = {
    getCurrentCurriculumVersionId: jest.fn(async () => 'version-1'),
    getCourseUnitSummary: jest.fn(async () => ({ id: 'unit-1', code: 'NUR101', title: 'Fundamentals', creditUnits: 4, status: 'active' })),
  };
  const assessment: any = { listPublishedResultsForStudent: jest.fn(async () => []) };

  const policy = (decisionStatus: string | null) =>
    ({
      getLatestGraduationDecision: jest.fn(async () =>
        decisionStatus ? { studentId: 'student-1', decisionStatus, decisionDate: new Date(), classificationReference: null } : null,
      ),
    }) as any;

  const finance = (totalOutstanding: number) =>
    ({ getStudentBalance: jest.fn(async () => ({ studentId: 'student-1', totalOutstanding, hasOverdueInvoice: totalOutstanding > 0 })) }) as any;

  const numbering: any = { next: jest.fn(async () => 'TRN/2026/000001') };

  const build = (policyMock: any, financeMock: any, dbRows: any[][] = []) => {
    const { db } = createFakeDb({ selects: dbRows, inserts: [[{ id: 'tr-1', transcriptStatus: 'issued' }]] });
    const spy = createAuditSpy();
    const service = new TranscriptsService(
      db,
      identity,
      academicLifecycle,
      curriculum,
      assessment,
      financeMock,
      policyMock,
      numbering,
      spy.audit,
    );
    return { db, spy, service };
  };

  beforeEach(() => jest.clearAllMocks());

  it('refuses issuance without an approved graduation decision', async () => {
    const { db, service } = build(policy('eligible_for_review'), finance(0));

    await expect(service.issue(dto as any, 'staff-1')).rejects.toThrow(
      'requires an approved graduation decision',
    );
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses issuance when graduation was never evaluated', async () => {
    const { service } = build(policy(null), finance(0));

    await expect(service.issue(dto as any, 'staff-1')).rejects.toThrow(BadRequestException);
  });

  it('refuses issuance with an outstanding balance', async () => {
    const { db, service } = build(policy('approved'), finance(250_000));

    await expect(service.issue(dto as any, 'staff-1')).rejects.toThrow('outstanding balance');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('issues a frozen snapshot when graduation is approved and finance is clear', async () => {
    const { spy, service } = build(policy('approved'), finance(0));

    const row = await service.issue(dto as any, 'staff-1');

    expect(row.id).toBe('tr-1');
    expect(spy.actions()).toContain('reporting.transcript.issued');
    // Issuance takes a transcript number from the shared sequence, inside the
    // same transaction as the insert that stores it.
    expect(numbering.next).toHaveBeenCalledWith('transcript', {}, expect.anything());
  });

  it('revokes rather than deletes, keeping the original row', async () => {
    const { db, spy, service } = build(policy('approved'), finance(0), [
      [{ id: 'tr-1', studentId: 'student-1', transcriptStatus: 'issued', transcriptNumber: 'TRN/2026/000001' }],
    ]);
    db.update = jest.fn(() => ({
      set: jest.fn(() => ({
        where: jest.fn(() => ({ returning: jest.fn(async () => [{ id: 'tr-1', transcriptStatus: 'revoked' }]) })),
      })),
    }));

    const row = await service.revoke('tr-1', 'Issued with an incorrect grade', 'staff-2');

    expect(row.transcriptStatus).toBe('revoked');
    expect(spy.actions()).toContain('reporting.transcript.revoked');
    expect(db.delete).not.toHaveBeenCalled();
  });
});
