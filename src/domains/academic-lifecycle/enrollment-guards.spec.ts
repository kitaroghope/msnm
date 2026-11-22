import { BadRequestException, ConflictException } from '@nestjs/common';
import { EnrollmentsService } from './enrollments.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 2's enrollment guards. Both are "one active X per student, history
 * preserved" rules, and both used to rely on a read-then-write check alone.
 *
 * Pinned here: a new enrollment un-marks the previous current one instead of
 * deleting it, a duplicate semester registration is refused, and a concurrent
 * duplicate that slips past the check is reported as a conflict rather than
 * a 500.
 */
describe('Enrollment guards', () => {
  const identity: any = {
    getStudentSummary: jest.fn(async () => ({ id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' })),
  };
  const approvals: any = { decide: jest.fn() };

  beforeEach(() => jest.clearAllMocks());

  it('un-marks the previous current enrollment rather than deleting it', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'program-1', code: 'DIP-NUR' }]],
      inserts: [[{ id: 'enroll-2', studentId: 'student-1', status: 'active' }]],
    });
    const updateSet = jest.fn(() => ({ where: jest.fn(async () => undefined) }));
    db.update = jest.fn(() => ({ set: updateSet }));

    const spy = createAuditSpy();
    const service = new EnrollmentsService(db, spy.audit, identity, approvals);

    await service.createProgramEnrollment(
      { studentId: 'student-1', programId: 'program-1', admissionSemesterId: 'sem-1', startDate: '2026-01-15' },
      'staff-1',
    );

    // History is preserved: the prior row is updated, never removed.
    expect(updateSet).toHaveBeenCalledWith(expect.objectContaining({ isCurrent: false }));
    expect(db.delete).not.toHaveBeenCalled();
  });

  it('refuses a second semester registration for the same enrollment', async () => {
    const { db } = createFakeDb({
      selects: [
        [{ id: 'enroll-1', studentId: 'student-1' }],
        [{ id: 'sem-1', code: 'S1' }],
        [{ id: 'semreg-1' }],
      ],
    });
    const spy = createAuditSpy();
    const service = new EnrollmentsService(db, spy.audit, identity, approvals);

    await expect(
      service.createSemesterRegistration(
        { studentId: 'student-1', programEnrollmentId: 'enroll-1', semesterId: 'sem-1' },
        'staff-1',
      ),
    ).rejects.toThrow('already has a registration for this semester');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses a semester registration for an enrollment that belongs to another student', async () => {
    const { db } = createFakeDb({ selects: [[{ id: 'enroll-1', studentId: 'student-2' }]] });
    const spy = createAuditSpy();
    const service = new EnrollmentsService(db, spy.audit, identity, approvals);

    await expect(
      service.createSemesterRegistration(
        { studentId: 'student-1', programEnrollmentId: 'enroll-1', semesterId: 'sem-1' },
        'staff-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('reports a concurrent duplicate semester registration as a conflict', async () => {
    const { db } = createFakeDb({
      selects: [
        [{ id: 'enroll-1', studentId: 'student-1' }],
        [{ id: 'sem-1', code: 'S1' }],
        [],
      ],
    });
    db.insert = jest.fn(() => ({
      values: jest.fn(() => ({
        returning: jest.fn(async () => {
          throw Object.assign(new Error('duplicate key'), { code: '23505' });
        }),
      })),
    }));

    const spy = createAuditSpy();
    const service = new EnrollmentsService(db, spy.audit, identity, approvals);

    await expect(
      service.createSemesterRegistration(
        { studentId: 'student-1', programEnrollmentId: 'enroll-1', semesterId: 'sem-1' },
        'staff-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('records the shared approval decision when a registration is approved', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'semreg-1', status: 'pending_approval', approvalStatus: 'pending' }]],
      updates: [[{ id: 'semreg-1', status: 'approved', approvalStatus: 'approved', studentId: 'student-1', semesterId: 'sem-1' }]],
    });
    const spy = createAuditSpy();
    const service = new EnrollmentsService(db, spy.audit, identity, approvals);

    await service.approveSemesterRegistration('semreg-1', 'staff-2');

    expect(approvals.decide).toHaveBeenCalledWith(
      expect.objectContaining({ targetType: 'semester_registration', targetId: 'semreg-1', decision: 'approved' }),
    );
  });
});
