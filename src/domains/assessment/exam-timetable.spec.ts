import { ExamTimetableService } from './exam-timetable.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

describe('Exam timetable integrity', () => {
  const window = { id: 'window', semesterId: 'semester', windowType: 'regular', status: 'draft',
    startDate: '2026-12-01', endDate: '2026-12-10' };
  const component = { id: 'component', courseOfferingId: 'offering' };
  const sitting = { assessmentComponentId: component.id, venueId: 'venue',
    examDate: '2026-12-03', startTime: '09:00', endTime: '11:00' };

  function build(selects: any[][], offeringSemester = window.semesterId) {
    const { db } = createFakeDb({ selects, updates: [[{ ...window, status: 'published' }]],
      inserts: [[{ id: 'sitting' }]] });
    const spy = createAuditSpy();
    const academic = { getSemesterSummary: jest.fn(async () => ({
      id: window.semesterId, startDate: '2026-09-01', endDate: '2026-12-31',
    })) };
    const teaching = {
      getExamVenue: jest.fn(async () => ({ id: sitting.venueId })),
      getCourseOfferingSummary: jest.fn(async () => ({ semesterId: offeringSemester, status: 'active' })),
    };
    return { db, spy, service: new ExamTimetableService(db, academic as any, teaching as any, spy.audit) };
  }

  it('refuses a window outside the academic calendar', async () => {
    const { db, service } = build([]);
    await expect(service.createWindow({
      semesterId: window.semesterId, windowType: 'special', startDate: '2026-08-31', endDate: '2026-09-15',
    }, 'staff')).rejects.toThrow('within the calendar semester');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses a regular sitting for a component from another semester', async () => {
    const { db, service } = build([[component], [window]], 'earlier-semester');
    await expect(service.createSitting(window.id, sitting, 'staff')).rejects.toThrow('same calendar semester');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('can schedule a special sitting for a component from another semester', async () => {
    const { db, service, spy } = build([[component], [{ ...window, windowType: 'special' }], []], 'earlier-semester');
    await expect(service.createSitting(window.id, sitting, 'staff')).resolves.toMatchObject({ id: 'sitting' });
    expect(spy.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'assessment.exam_sitting.created' }), db);
  });

  it('refuses a venue already booked during a sitting', async () => {
    const { db, service } = build([[component], [window], [{ id: 'another-sitting' }]]);
    await expect(service.createSitting(window.id, sitting, 'staff')).rejects.toThrow('overlapping exam sitting');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses to publish an empty timetable', async () => {
    const { db, service } = build([[window], []]);
    await expect(service.publish(window.id, 'staff')).rejects.toThrow('Add a sitting');
    expect(db.update).not.toHaveBeenCalled();
  });

  it('refuses edits to a published timetable', async () => {
    const { db, service } = build([[component], [{ ...window, status: 'published' }]]);
    await expect(service.createSitting(window.id, sitting, 'staff')).rejects.toThrow('already published');
    expect(db.insert).not.toHaveBeenCalled();
  });
});
