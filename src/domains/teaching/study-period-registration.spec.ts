import { CourseRegistrationsService } from './course-registrations.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

describe('Course registration by study period', () => {
  const period = { studyYear: 2, studySemester: 1 };
  const dto = {
    studentId: 'student', programEnrollmentId: 'enrollment', semesterRegistrationId: 'registration',
    courseUnitId: 'next-semester-unit', courseOfferingId: 'offering',
  };

  function build(studyPeriod: { studyYear: number | null; studySemester: number | null } = period) {
    const enrolledUnit = { id: 'this-semester-unit', code: 'SEM-1', status: 'active', parentCourseUnitId: 'parent' };
    const otherUnit = { id: dto.courseUnitId, code: 'SEM-2', status: 'active', parentCourseUnitId: 'parent' };
    const { db } = createFakeDb({ selects: [[{ id: 'offering', courseUnitId: 'parent', semesterId: 'calendar', status: 'active' }]] });
    const academic = {
      getSemesterRegistrationSummary: jest.fn(async () => ({
        id: dto.semesterRegistrationId, studentId: dto.studentId, programEnrollmentId: dto.programEnrollmentId,
        semesterId: 'calendar', status: 'approved', ...studyPeriod,
      })),
      getCurrentProgramEnrollment: jest.fn(async () => ({ id: dto.programEnrollmentId, programId: 'programme', status: 'active' })),
    };
    const curriculum = {
      getCurrentCurriculumVersionId: jest.fn(async () => 'assigned-version'),
      getRequiredCourseUnits: jest.fn(async () => [{ courseUnitId: enrolledUnit.id }]),
      listSharedCourseUnitIds: jest.fn(async () => ['parent', enrolledUnit.id, otherUnit.id]),
      getCourseUnitSummary: jest.fn(async (id: string) => [enrolledUnit, otherUnit].find(unit => unit.id === id)),
    };
    const service = new CourseRegistrationsService(db, academic as any, curriculum as any, createAuditSpy().audit, {} as any);
    return { db, curriculum, service, enrolledUnit };
  }

  it('lists only the alias planned for the recorded study year and semester', async () => {
    const { curriculum, service, enrolledUnit } = build();

    await expect(service.listEligibleUnits(dto.courseOfferingId, dto.semesterRegistrationId)).resolves.toEqual([enrolledUnit]);
    expect(curriculum.getRequiredCourseUnits).toHaveBeenCalledWith('assigned-version', period);
  });

  it('refuses to register a course from another period even when it shares the class', async () => {
    const { db, service } = build();

    await expect(service.register(dto, 'actor')).rejects.toThrow('outside the student’s registered study period');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('enforces the same rule on a direct registration without a class offering', async () => {
    const { db, service } = build();

    await expect(service.register({ ...dto, courseOfferingId: undefined }, 'actor')).rejects.toThrow('outside the student’s registered study period');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('requires the period to be recorded before listing class choices for an older registration', async () => {
    const { curriculum, service } = build({ studyYear: null, studySemester: null });

    await expect(service.listEligibleUnits(dto.courseOfferingId, dto.semesterRegistrationId)).rejects.toThrow('Record the study year and semester');
    expect(curriculum.getRequiredCourseUnits).not.toHaveBeenCalled();
  });
});
