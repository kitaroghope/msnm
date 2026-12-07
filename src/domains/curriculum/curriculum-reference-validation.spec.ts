import { StudentCurriculumAssignmentsService } from './student-curriculum-assignments.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * A curriculum assignment names both a student and a program enrollment.
 * Both are cross-domain ids, so both must resolve — and the enrollment must
 * belong to the student, otherwise one student's academic obligation could be
 * attached to another's record.
 */
describe('Curriculum cross-domain reference validation', () => {
  const identity = {
    getStudentSummary: jest.fn(async (studentId: string) =>
      studentId === 'student-1'
        ? { id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' }
        : null,
    ),
  } as any;

  const academicLifecycle = {
    getProgramEnrollmentSummary: jest.fn(async (enrollmentId: string) =>
      enrollmentId === 'enroll-1'
        ? { id: 'enroll-1', studentId: 'student-1', programId: 'program-1', status: 'active', isCurrent: true }
        : null,
    ),
  } as any;

  const version = { id: 'version-1', status: 'published', programId: 'program-1' };

  beforeEach(() => jest.clearAllMocks());

  it('refuses an assignment when the student does not exist', async () => {
    const { db } = createFakeDb({ selects: [[version]] });
    const spy = createAuditSpy();
    const service = new StudentCurriculumAssignmentsService(db, spy.audit, identity, academicLifecycle);

    await expect(
      service.assign(
        { studentId: 'student-unknown', programEnrollmentId: 'enroll-1', curriculumVersionId: 'version-1' },
        'staff-1',
      ),
    ).rejects.toThrow('Student not found');
  });

  it('refuses an assignment when the program enrollment belongs to another student', async () => {
    const { db } = createFakeDb({ selects: [[version]] });
    const spy = createAuditSpy();
    const service = new StudentCurriculumAssignmentsService(db, spy.audit, identity, academicLifecycle);

    await expect(
      service.assign(
        { studentId: 'student-1', programEnrollmentId: 'enroll-other', curriculumVersionId: 'version-1' },
        'staff-1',
      ),
    ).rejects.toThrow('Program enrollment not found');
  });

  it('refuses an assignment to an unpublished curriculum version', async () => {
    const { db } = createFakeDb({ selects: [[{ id: 'version-1', status: 'draft' }]] });
    const spy = createAuditSpy();
    const service = new StudentCurriculumAssignmentsService(db, spy.audit, identity, academicLifecycle);

    await expect(
      service.assign(
        { studentId: 'student-1', programEnrollmentId: 'enroll-1', curriculumVersionId: 'version-1' },
        'staff-1',
      ),
    ).rejects.toThrow('published curriculum version');
  });

  it('refuses a published version from a different programme', async () => {
    const { db } = createFakeDb({ selects: [[{ ...version, programId: 'program-2' }]] });
    const spy = createAuditSpy();
    const service = new StudentCurriculumAssignmentsService(db, spy.audit, identity, academicLifecycle);
    await expect(service.assign({
      studentId: 'student-1', programEnrollmentId: 'enroll-1', curriculumVersionId: 'version-1',
    }, 'staff-1')).rejects.toThrow('Curriculum version must belong to the enrolled programme');
    expect(db.insert).not.toHaveBeenCalled();
  });
});
