import { CourseRegistrationsService } from './course-registrations.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Teaching wrote no audit rows at all. Registration state changes are exactly
 * the kind of "academic status change" Phase 1 requires to be explainable, so
 * these tests pin the events for both creating and approving a registration.
 */
describe('Teaching audit trail', () => {
  const academicLifecycle: any = {
    getSemesterRegistrationSummary: jest.fn(async () => ({
      id: 'semreg-1',
      studentId: 'student-1',
      programEnrollmentId: 'enroll-1',
      semesterId: 'sem-1',
      status: 'approved',
      isRegistered: true,
    })),
  };
  const curriculum: any = {
    getCourseUnitSummary: jest.fn(async () => ({ id: 'unit-1', code: 'NUR101', name: 'Fundamentals' })),
    getPrerequisitesFor: jest.fn(async () => []),
  };

  beforeEach(() => jest.clearAllMocks());

  it('records an event when a course registration is created, inside the transaction', async () => {
    const { db } = createFakeDb({
      selects: [[], []],
      inserts: [[{ id: 'reg-1', studentId: 'student-1' }], [{ id: 'attempt-1', attemptNumber: 1 }]],
    });
    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(db, academicLifecycle, curriculum, spy.audit, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    await service.register(
      {
        studentId: 'student-1',
        semesterRegistrationId: 'semreg-1',
        programEnrollmentId: 'enroll-1',
        courseUnitId: 'unit-1',
      },
      'staff-1',
    );

    expect(spy.actions()).toContain('teaching.registration.created');
    // The audit row must commit with the registration, not after it.
    expect(spy.record.mock.calls[0][1]).toBe(db);
  });

  it('records an event when a course registration is approved', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'reg-1', approvalStatus: 'pending' }]],
      updates: [[{ id: 'reg-1', approvalStatus: 'approved' }]],
    });
    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(db, academicLifecycle, curriculum, spy.audit, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    await service.approve('reg-1', 'staff-1');

    expect(spy.actions()).toContain('teaching.registration.approved');
    expect(spy.record.mock.calls[0][0].previousState).toMatchObject({ approvalStatus: 'pending' });
  });
});
