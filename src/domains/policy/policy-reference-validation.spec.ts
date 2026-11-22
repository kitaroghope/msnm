import { GraduationDecisionsService } from './graduation-decisions.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * A graduation decision is the most consequential record in the system. The
 * program enrollment it names is a cross-domain id, and the enrollment's
 * student must be the student being graduated — otherwise a decision could be
 * recorded against the wrong person entirely.
 */
describe('Policy cross-domain reference validation', () => {
  const finance: any = { getStudentBalance: jest.fn(async () => ({ totalOutstanding: 0, currencyCode: 'UGX' })) };
  const standing: any = {
    getLatestForEnrollment: jest.fn(async () => ({ standingStatus: 'good_standing' })),
  };
  const academicLifecycle = {
    getProgramEnrollmentSummary: jest.fn(async (enrollmentId: string) =>
      enrollmentId === 'enroll-1'
        ? { id: 'enroll-1', studentId: 'student-1', programId: 'program-1', status: 'active', isCurrent: true }
        : null,
    ),
  } as any;

  beforeEach(() => jest.clearAllMocks());

  it('refuses to evaluate a graduation decision for a program enrollment that does not exist', async () => {
    const { db } = createFakeDb();
    const spy = createAuditSpy();
    const service = new GraduationDecisionsService(db, finance, spy.audit, standing, academicLifecycle, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    await expect(
      service.evaluate({ studentId: 'student-1', programEnrollmentId: 'enroll-unknown' }, 'staff-1'),
    ).rejects.toThrow('Program enrollment not found');

    expect(db.insert).not.toHaveBeenCalled();
  });
});
