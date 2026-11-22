import { EnrollmentsService } from './enrollments.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Academic Lifecycle wrote no audit rows. Program attachment and semester
 * activation are academic status changes, so Phase 1 expects them to be
 * explainable: who enrolled or approved the registration, and when.
 */
describe('Academic Lifecycle audit trail', () => {
  beforeEach(() => jest.clearAllMocks());

  it('records an event when a program enrollment is created', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'program-1', code: 'BSN' }]],
      inserts: [[{ id: 'enroll-1', studentId: 'student-1', status: 'active' }]],
    });
    const spy = createAuditSpy();
    const identity: any = { getStudentSummary: jest.fn(async () => ({ id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' })) };
    const service = new EnrollmentsService(db, spy.audit, identity, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    await service.createProgramEnrollment(
      {
        studentId: 'student-1',
        programId: 'program-1',
        admissionSemesterId: 'sem-1',
        startDate: '2026-01-15',
      },
      'staff-1',
    );

    expect(spy.actions()).toContain('academic.enrollment.created');
    expect(spy.record.mock.calls[0][1]).toBe(db);
  });

  it('records an event when a semester registration is created', async () => {
    const { db } = createFakeDb({
      selects: [
        [{ id: 'enroll-1', studentId: 'student-1' }],
        [{ id: 'sem-1', code: 'S1' }],
        [],
      ],
      inserts: [[{ id: 'semreg-1', status: 'pending_approval' }]],
    });
    const spy = createAuditSpy();
    const identity: any = { getStudentSummary: jest.fn(async () => ({ id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' })) };
    const service = new EnrollmentsService(db, spy.audit, identity, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    await service.createSemesterRegistration(
      { studentId: 'student-1', programEnrollmentId: 'enroll-1', semesterId: 'sem-1' },
      'staff-1',
    );

    expect(spy.actions()).toContain('academic.semester_registration.created');
  });

  it('records an event when a semester registration is approved', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'semreg-1', status: 'pending_approval', approvalStatus: 'pending' }]],
      updates: [[{ id: 'semreg-1', status: 'approved', approvalStatus: 'approved' }]],
    });
    const spy = createAuditSpy();
    const identity: any = { getStudentSummary: jest.fn(async () => ({ id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' })) };
    const service = new EnrollmentsService(db, spy.audit, identity, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    await service.approveSemesterRegistration('semreg-1', 'staff-1');

    expect(spy.actions()).toContain('academic.semester_registration.approved');
    expect(spy.record.mock.calls[0][0].previousState).toMatchObject({ status: 'pending_approval' });
  });
});
