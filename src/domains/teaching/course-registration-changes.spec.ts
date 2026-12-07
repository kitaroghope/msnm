import { CourseRegistrationChangesService } from './course-registration-changes.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

describe('Course change approvals', () => {
  const record = {
    id: 'change', studentId: 'student', programEnrollmentId: 'enrollment',
    semesterRegistrationId: 'semester-registration', courseUnitId: 'course', courseOfferingId: 'offering',
    courseRegistrationId: 'registration', changeType: 'drop', status: 'pending', createdBy: 'requester',
  };
  const active = { id: 'registration', registrationStatus: 'active', approvalStatus: 'approved' };

  function build(selects: any[][], updates: any[][] = []) {
    const { db } = createFakeDb({ selects, updates });
    const academic = { getSemesterRegistrationSummary: jest.fn(async () => ({ status: 'approved' })) };
    const approvals = { decide: jest.fn() };
    const courses = {
      validateRegistration: jest.fn(),
      insertRegistration: jest.fn(async () => ({ registration: { id: 'new-registration' } })),
    };
    const spy = createAuditSpy();
    const service = new CourseRegistrationChangesService(db, academic as any, {} as any, {} as any,
      approvals as any, courses as any, spy.audit);
    return { db, approvals, courses, spy, service };
  }

  it('applies an approved add using the ordinary registration writer in the decision transaction', async () => {
    const request = { ...record, changeType: 'add', courseRegistrationId: null };
    const { db, approvals, courses, service } = build([[request]], [[{ ...request, status: 'applied' }]]);

    await expect(service.decide(request.id, { decision: 'approved' }, 'reviewer')).resolves.toMatchObject({
      status: 'applied', courseRegistrationId: 'new-registration',
    });
    expect(courses.validateRegistration).toHaveBeenCalledWith(expect.objectContaining({ courseUnitId: 'course' }), true);
    expect(courses.insertRegistration).toHaveBeenCalledWith(expect.any(Object), 'requester', db, 'reviewer');
    expect(approvals.decide).toHaveBeenCalledWith(expect.objectContaining({ requirePending: true, decidedBy: 'reviewer' }), db);
  });

  it('refuses an approved drop when an attempt has assessment activity', async () => {
    const { approvals, spy, service } = build([[record], [active], [{ id: 'marked-attempt' }]], [
      [{ ...record, status: 'applied' }], [],
    ]);

    await expect(service.decide(record.id, { decision: 'approved' }, 'reviewer')).rejects.toThrow('assessment activity');
    expect(approvals.decide).not.toHaveBeenCalled();
    expect(spy.record).not.toHaveBeenCalled();
  });

  it('requires a reason for rejection before writing anything', async () => {
    const { db, approvals, service } = build([]);

    await expect(service.decide(record.id, { decision: 'rejected', decisionReason: '  ' }, 'reviewer'))
      .rejects.toThrow('A rejection must state its reason');
    expect(db.transaction).not.toHaveBeenCalled();
    expect(approvals.decide).not.toHaveBeenCalled();
  });

  it('refuses a second decision without applying another registration change', async () => {
    const { db, courses, service } = build([[{ ...record, status: 'applied' }]]);

    await expect(service.decide(record.id, { decision: 'approved' }, 'reviewer')).rejects.toThrow('already been decided');
    expect(db.transaction).not.toHaveBeenCalled();
    expect(courses.insertRegistration).not.toHaveBeenCalled();
  });
});
