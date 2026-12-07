import { CourseOfferingsService } from './course-offerings.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

describe('Shared course delivery', () => {
  const parent = { id: 'parent', status: 'active', parentCourseUnitId: null };
  const child = { id: 'child', status: 'active', parentCourseUnitId: parent.id };
  const dto = { courseUnitId: child.id, semesterId: 'semester', offeringCode: 'SHARED', groupCode: ' a ' };

  function build(selects: any[][] = []) {
    const db = createFakeDb({ selects, inserts: [[{ id: 'offering', status: 'active' }]] }).db;
    const insertValues = jest.fn(db.insert().values);
    db.insert.mockClear();
    db.insert.mockReturnValue({ values: insertValues });
    const curriculum = {
      getCourseUnitSummary: jest.fn(async id => id === child.id ? child : parent),
      listSharedCourseUnitIds: jest.fn(async () => [parent.id, child.id]),
    };
    const academic = { getSemesterSummary: jest.fn(async () => ({ id: dto.semesterId })) };
    const { audit, record } = createAuditSpy();
    const service = new CourseOfferingsService(db, curriculum as any, academic as any, audit, {} as any);
    return { db, insertValues, record, service };
  }

  it('stores a child-code request as one parent offering with a normalized group', async () => {
    const { db, insertValues, record, service } = build();

    await service.create(dto, 'actor');

    expect(insertValues).toHaveBeenCalledWith(expect.objectContaining({ courseUnitId: parent.id, groupCode: 'A' }));
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ targetId: 'offering', actorId: 'actor' }), db);
  });

  it('refuses to write a second active offering for the shared semester and group', async () => {
    const { db, record, service } = build([[{ id: 'existing' }]]);

    await expect(service.create(dto, 'actor')).rejects.toThrow('This shared class already has an offering');

    expect(db.insert).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('refuses to restrict a shared class to only one programme', async () => {
    const { db, service } = build();

    await expect(service.create({ ...dto, programId: 'programme' }, 'actor')).rejects.toThrow(
      'A shared offering must be open to all participating programme codes',
    );

    expect(db.insert).not.toHaveBeenCalled();
  });
});
