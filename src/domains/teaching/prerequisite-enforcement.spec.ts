import { CourseRegistrationsService } from './course-registrations.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 1's `Prerequisite` rule, enforced where it matters: registration.
 *
 * A student may not accumulate an attempt for a unit they have not been
 * cleared for, because attempt history is academic truth — an attempt that
 * should never have happened is not a nuisance, it is corruption.
 */
describe('Course registration prerequisite enforcement', () => {
  const semesterRegistration = {
    id: 'semreg-1',
    studentId: 'student-1',
    programEnrollmentId: 'enroll-1',
    semesterId: 'sem-1',
    status: 'approved',
    isRegistered: true,
  };
  const courseUnit = { id: 'unit-2', code: 'NUR202', title: 'Medical Nursing', creditUnits: 4, status: 'active' };

  const academicLifecycle: any = {
    getSemesterRegistrationSummary: jest.fn(async () => semesterRegistration),
  };

  const curriculumWith = (prerequisites: any[]): any => ({
    getCourseUnitSummary: jest.fn(async () => courseUnit),
    getPrerequisitesFor: jest.fn(async () => prerequisites),
  });

  const dto = {
    studentId: 'student-1',
    semesterRegistrationId: 'semreg-1',
    programEnrollmentId: 'enroll-1',
    courseUnitId: 'unit-2',
  };

  beforeEach(() => jest.clearAllMocks());

  it('refuses registration when a mandatory prerequisite has not been passed', async () => {
    const { db } = createFakeDb({
      selects: [[], []], // no duplicate registration, no passed attempt
    });
    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(
      db,
      academicLifecycle,
      curriculumWith([
        {
          courseUnitId: 'unit-2',
          prerequisiteCourseUnitId: 'unit-1',
          prerequisiteCode: 'NUR101',
          prerequisiteTitle: 'Fundamentals',
          prerequisiteType: 'prerequisite',
          minimumGrade: null,
          isMandatory: true,
        },
      ]),
      spy.audit,
      { decide: jest.fn() } as any,
    );

    await expect(service.register(dto as any, 'staff-1')).rejects.toThrow(
      'Prerequisites not satisfied for NUR202: NUR101',
    );
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses registration when the prerequisite attempt is still in progress', async () => {
    const { db } = createFakeDb({
      selects: [
        [],
        [{ courseUnitId: 'unit-1', attemptStatus: 'in_progress' }],
      ],
    });
    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(
      db,
      academicLifecycle,
      curriculumWith([
        {
          courseUnitId: 'unit-2',
          prerequisiteCourseUnitId: 'unit-1',
          prerequisiteCode: 'NUR101',
          prerequisiteTitle: 'Fundamentals',
          prerequisiteType: 'prerequisite',
          minimumGrade: null,
          isMandatory: true,
        },
      ]),
      spy.audit,
      { decide: jest.fn() } as any,
    );

    await expect(service.register(dto as any, 'staff-1')).rejects.toThrow('NUR101');
  });

  it('allows registration once the prerequisite has been passed', async () => {
    const { db } = createFakeDb({
      selects: [
        [],
        [{ courseUnitId: 'unit-1', attemptStatus: 'passed' }],
      ],
      inserts: [
        [{ id: 'reg-1', studentId: 'student-1' }],
        [{ id: 'attempt-1', attemptNumber: 1 }],
      ],
    });
    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(
      db,
      academicLifecycle,
      curriculumWith([
        {
          courseUnitId: 'unit-2',
          prerequisiteCourseUnitId: 'unit-1',
          prerequisiteCode: 'NUR101',
          prerequisiteTitle: 'Fundamentals',
          prerequisiteType: 'prerequisite',
          minimumGrade: null,
          isMandatory: true,
        },
      ]),
      spy.audit,
      { decide: jest.fn() } as any,
    );

    const { registration } = await service.register(dto as any, 'staff-1');
    expect(registration.id).toBe('reg-1');
  });

  it('does not block on a co-requisite, which is taken alongside', async () => {
    const { db } = createFakeDb({
      selects: [[]],
      inserts: [
        [{ id: 'reg-1', studentId: 'student-1' }],
        [{ id: 'attempt-1', attemptNumber: 1 }],
      ],
    });
    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(
      db,
      academicLifecycle,
      curriculumWith([
        {
          courseUnitId: 'unit-2',
          prerequisiteCourseUnitId: 'unit-3',
          prerequisiteCode: 'NUR203',
          prerequisiteTitle: 'Clinical Practice',
          prerequisiteType: 'co_requisite',
          minimumGrade: null,
          isMandatory: true,
        },
      ]),
      spy.audit,
      { decide: jest.fn() } as any,
    );

    const { registration } = await service.register(dto as any, 'staff-1');
    expect(registration.id).toBe('reg-1');
  });

  it('does not block on an advisory (non-mandatory) prerequisite', async () => {
    const { db } = createFakeDb({
      selects: [[]],
      inserts: [
        [{ id: 'reg-1', studentId: 'student-1' }],
        [{ id: 'attempt-1', attemptNumber: 1 }],
      ],
    });
    const spy = createAuditSpy();
    const service = new CourseRegistrationsService(
      db,
      academicLifecycle,
      curriculumWith([
        {
          courseUnitId: 'unit-2',
          prerequisiteCourseUnitId: 'unit-1',
          prerequisiteCode: 'NUR101',
          prerequisiteTitle: 'Fundamentals',
          prerequisiteType: 'prerequisite',
          minimumGrade: null,
          isMandatory: false,
        },
      ]),
      spy.audit,
      { decide: jest.fn() } as any,
    );

    const { registration } = await service.register(dto as any, 'staff-1');
    expect(registration.id).toBe('reg-1');
  });
});
