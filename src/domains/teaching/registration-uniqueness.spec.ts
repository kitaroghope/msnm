import { ConflictException } from '@nestjs/common';
import { CourseRegistrationsService } from './course-registrations.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 4's duplicate-registration rule was enforced only by a read-then-write
 * check, which two concurrent requests both pass. Two unique indexes now hold
 * the line:
 *
 * - `course_registrations (semester_registration_id, course_unit_id)`
 * - `course_attempts (student_id, course_unit_id, attempt_number)`
 * - `course_attempts (course_registration_id)`
 *
 * The service must translate the collision into a conflict, not a 500, and the
 * transaction must roll back the registration the loser half-created.
 */
describe('Course registration uniqueness under concurrency', () => {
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
    getCourseUnitSummary: jest.fn(async () => ({ id: 'unit-1', code: 'NUR101', title: 'Fundamentals', creditUnits: 4, status: 'active' })),
    getPrerequisitesFor: jest.fn(async () => []),
  };
  const dto = {
    studentId: 'student-1',
    semesterRegistrationId: 'semreg-1',
    programEnrollmentId: 'enroll-1',
    courseUnitId: 'unit-1',
  };

  beforeEach(() => jest.clearAllMocks());

  it('reports a duplicate registration as a conflict when the unique index rejects it', async () => {
    const { db } = createFakeDb({ selects: [[], []] });
    // Both requests passed the read-then-write guard; the insert is what fails.
    db.insert = jest.fn(() => ({
      values: jest.fn(() => ({
        returning: jest.fn(async () => {
          throw Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' });
        }),
      })),
    }));

    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(db, academicLifecycle, curriculum, spy.audit, { decide: jest.fn() } as any);

    await expect(service.register(dto as any, 'staff-1')).rejects.toThrow(ConflictException);
    // Nothing was audited, because nothing survived the rollback.
    expect(spy.record).not.toHaveBeenCalled();
  });

  it('rethrows an unrelated database failure unchanged', async () => {
    const { db } = createFakeDb({ selects: [[], []] });
    db.insert = jest.fn(() => ({
      values: jest.fn(() => ({
        returning: jest.fn(async () => {
          throw Object.assign(new Error('connection terminated'), { code: '08006' });
        }),
      })),
    }));

    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(db, academicLifecycle, curriculum, spy.audit, { decide: jest.fn() } as any);

    await expect(service.register(dto as any, 'staff-1')).rejects.toThrow('connection terminated');
  });
});
