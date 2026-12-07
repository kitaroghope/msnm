import { RequirementsService } from './requirements.service';
import { CurriculumVersionsService } from './curricula.service';
import { CourseUnitsService } from './course-units.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

describe('curriculum study plan integrity', () => {
  it('refuses to add requirements to published versions', async () => {
    const { db } = createFakeDb({ selects: [[{ id: 'version', status: 'published' }]] });
    const service = new RequirementsService(db, createAuditSpy().audit);
    await expect(service.createRequirement({
      curriculumVersionId: 'version', requirementCategoryId: 'category', code: 'CORE', name: 'Core',
    }, 'staff')).rejects.toThrow('Only draft');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses to add units to a published requirement', async () => {
    const { db } = createFakeDb({ selects: [[{ curriculumVersionId: 'version' }], [{ status: 'published' }]] });
    const service = new RequirementsService(db, createAuditSpy().audit);
    await expect(service.addRequirementUnit({
      curriculumRequirementId: 'requirement', courseUnitId: 'unit', studyYear: 1, studySemester: 2,
    }, 'staff')).rejects.toThrow('Only draft');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('records publication and its actor in the same transaction', async () => {
    const published = { id: 'version', status: 'published' };
    const { db } = createFakeDb({ selects: [[{ ...published, status: 'draft' }]], updates: [[published]] });
    const { audit, record } = createAuditSpy();
    await expect(new CurriculumVersionsService(db, audit).publish('version', 'staff')).resolves.toBe(published);
    expect(record).toHaveBeenCalledWith(expect.objectContaining({
      actorId: 'staff', action: 'curriculum.version.published',
    }), db);
  });

  it('requires the year and semester to be provided together', async () => {
    const { db } = createFakeDb();
    const service = new RequirementsService(db, createAuditSpy().audit);
    await expect(service.addRequirementUnit({
      curriculumRequirementId: 'requirement', courseUnitId: 'unit', studyYear: 1,
    }, 'staff')).rejects.toThrow('both the study year and semester');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses to use a child unit as the scheduling parent', async () => {
    const { db } = createFakeDb({ selects: [[{ id: 'child', parentCourseUnitId: 'root' }]] });
    const service = new CourseUnitsService(db);
    await expect(service.create({
      code: 'UNIT', title: 'A shared course', creditUnits: 3, parentCourseUnitId: 'child',
    }, 'staff')).rejects.toThrow('directly to a parent unit');
    expect(db.insert).not.toHaveBeenCalled();
  });
});
