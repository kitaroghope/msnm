import { NotFoundException } from '@nestjs/common';
import { CourseRegistrationsService } from './course-registrations.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 4's course-registration approval chain: a registration is created
 * `pending` and only an explicit approval makes it count. The audit flagged
 * this chain as untested.
 *
 * Pinned here: the approval records the shared decision (so it joins the
 * institution-wide queue instead of inventing a second workflow), and the
 * audit row carries the previous approval state rather than only the new one.
 */
describe('Course registration approval', () => {
  const academicLifecycle: any = { getSemesterRegistrationSummary: jest.fn() };
  const curriculum: any = { getCourseUnitSummary: jest.fn(), getPrerequisitesFor: jest.fn(async () => []) };

  const service = (db: any, spy: ReturnType<typeof createAuditSpy>, approvals: any) =>
    new CourseRegistrationsService(db, academicLifecycle, curriculum, spy.audit, approvals);

  beforeEach(() => jest.clearAllMocks());

  it('refuses to approve a registration that does not exist', async () => {
    const { db } = createFakeDb({ selects: [[]] });
    const spy = createAuditSpy();
    const approvals = { decide: jest.fn() };

    await expect(service(db, spy, approvals).approve('reg-missing', 'staff-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(approvals.decide).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it('records the shared approval decision and the previous state', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'reg-1', approvalStatus: 'pending', studentId: 'student-1' }]],
      updates: [
        [{ id: 'reg-1', approvalStatus: 'approved', studentId: 'student-1', courseUnitId: 'unit-1' }],
      ],
    });
    const spy = createAuditSpy();
    const approvals = { decide: jest.fn() };

    const row = await service(db, spy, approvals).approve('reg-1', 'staff-2');

    expect(row.approvalStatus).toBe('approved');
    expect(approvals.decide).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: 'course_registration',
        targetId: 'reg-1',
        decision: 'approved',
        decidedBy: 'staff-2',
      }),
    );
    const event = spy.record.mock.calls[0][0];
    expect(event.action).toBe('teaching.registration.approved');
    expect(event.previousState).toMatchObject({ approvalStatus: 'pending' });
    expect(event.newState).toMatchObject({ approvalStatus: 'approved' });
  });

  it('refuses to approve a registration that the update could not resolve', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'reg-1', approvalStatus: 'pending' }]],
      updates: [[]],
    });
    const spy = createAuditSpy();
    const approvals = { decide: jest.fn() };

    await expect(service(db, spy, approvals).approve('reg-1', 'staff-2')).rejects.toThrow(
      NotFoundException,
    );
    expect(approvals.decide).not.toHaveBeenCalled();
  });
});
