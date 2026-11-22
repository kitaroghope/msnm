import { PrerequisitesService } from './prerequisites.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Prerequisite catalogue rules. The interesting part is not the happy path but
 * the two configurations that would make progression unprovable: a unit that
 * requires itself, and two rows for the same pair.
 */
describe('PrerequisitesService', () => {
  const unit = { id: 'unit-2', code: 'NUR202', title: 'Medical Nursing' };
  const prerequisiteUnit = { id: 'unit-1', code: 'NUR101', title: 'Fundamentals' };

  beforeEach(() => jest.clearAllMocks());

  it('refuses a unit that is its own prerequisite', async () => {
    const { db } = createFakeDb();
    const spy = createAuditSpy();
    const service = new PrerequisitesService(db, spy.audit);

    await expect(
      service.create({ courseUnitId: 'unit-1', prerequisiteCourseUnitId: 'unit-1' }, 'staff-1'),
    ).rejects.toThrow('cannot be its own prerequisite');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses an unknown course unit', async () => {
    const { db } = createFakeDb({ selects: [[]] });
    const spy = createAuditSpy();
    const service = new PrerequisitesService(db, spy.audit);

    await expect(
      service.create({ courseUnitId: 'unit-missing', prerequisiteCourseUnitId: 'unit-1' }, 'staff-1'),
    ).rejects.toThrow('Course unit not found');
  });

  it('refuses an unknown prerequisite unit', async () => {
    const { db } = createFakeDb({ selects: [[unit], []] });
    const spy = createAuditSpy();
    const service = new PrerequisitesService(db, spy.audit);

    await expect(
      service.create({ courseUnitId: 'unit-2', prerequisiteCourseUnitId: 'unit-missing' }, 'staff-1'),
    ).rejects.toThrow('Prerequisite course unit not found');
  });

  it('refuses a duplicate rule for the same pair', async () => {
    const { db } = createFakeDb({
      selects: [[unit], [prerequisiteUnit], [{ id: 'prereq-1' }]],
    });
    const spy = createAuditSpy();
    const service = new PrerequisitesService(db, spy.audit);

    await expect(
      service.create({ courseUnitId: 'unit-2', prerequisiteCourseUnitId: 'unit-1' }, 'staff-1'),
    ).rejects.toThrow('already a prerequisite');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('creates the rule and audits both codes', async () => {
    const { db } = createFakeDb({
      selects: [[unit], [prerequisiteUnit], []],
      inserts: [[{ id: 'prereq-1', prerequisiteType: 'prerequisite', minimumGrade: null, isMandatory: true }]],
    });
    const spy = createAuditSpy();
    const service = new PrerequisitesService(db, spy.audit);

    const row = await service.create(
      { courseUnitId: 'unit-2', prerequisiteCourseUnitId: 'unit-1' },
      'staff-1',
    );

    expect(row.id).toBe('prereq-1');
    expect(spy.actions()).toContain('curriculum.prerequisite.created');
    expect(spy.record.mock.calls[0][0].newState).toMatchObject({
      courseUnitCode: 'NUR202',
      prerequisiteCourseUnitCode: 'NUR101',
    });
  });

  it('audits a removal with the rule that was withdrawn', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'prereq-1', courseUnitId: 'unit-2', prerequisiteCourseUnitId: 'unit-1', prerequisiteType: 'prerequisite', isMandatory: true }]],
    });
    const spy = createAuditSpy();
    const service = new PrerequisitesService(db, spy.audit);

    await service.remove('prereq-1', 'staff-1');

    expect(spy.actions()).toContain('curriculum.prerequisite.removed');
    expect(spy.record.mock.calls[0][0].previousState).toMatchObject({
      courseUnitId: 'unit-2',
      prerequisiteCourseUnitId: 'unit-1',
    });
  });

  it('refuses to remove a rule that does not exist', async () => {
    const { db } = createFakeDb({ selects: [[]] });
    const spy = createAuditSpy();
    const service = new PrerequisitesService(db, spy.audit);

    await expect(service.remove('prereq-missing', 'staff-1')).rejects.toThrow('Prerequisite not found');
  });
});
