import { ConflictException } from '@nestjs/common';
import { TimetableSlotsService } from './course-offerings.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 4's timetable conflict policy. The venue check was already there; the
 * lecturer check was not, so one person could be timetabled in two rooms at the
 * same time. That is not a scheduling inconvenience — it means neither class
 * has a teacher.
 *
 * Pinned here: the venue block still works, the lecturer block exists, and it
 * fires for *any* lecturer assigned to the offering (lead or co-lecturer), not
 * just the lead.
 */
describe('Timetable conflict detection', () => {
  const dto = {
    courseOfferingId: 'offering-1',
    venueId: 'venue-1',
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '11:00',
  };

  const build = (selects: any[][]) => {
    const { db } = createFakeDb({ selects, inserts: [[{ id: 'slot-1' }]] });
    const spy = createAuditSpy();
    return { db, spy, service: new TimetableSlotsService(db, spy.audit) };
  };

  beforeEach(() => jest.clearAllMocks());

  it('rejects a slot whose start is not before its end', async () => {
    const { service } = build([]);

    await expect(
      service.create({ ...dto, startTime: '11:00', endTime: '09:00' } as any, 'staff-1'),
    ).rejects.toThrow('startTime must be before endTime');
  });

  it('rejects a venue double-booking in an overlapping window', async () => {
    const { db, service } = build([
      [{ id: 'offering-1' }], // offering lookup
      [{ id: 'slot-existing', startTime: '10:00:00', endTime: '12:00:00' }], // same venue, same day
    ]);

    await expect(service.create(dto as any, 'staff-1')).rejects.toThrow(
      'Venue is already booked for an overlapping time on this day',
    );
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('allows a back-to-back booking in the same venue', async () => {
    const { db, service } = build([
      [{ id: 'offering-1' }],
      [{ id: 'slot-existing', startTime: '07:00:00', endTime: '09:00:00' }], // ends exactly when this starts
      [], // no teaching assignments yet
    ]);

    const row = await service.create(dto as any, 'staff-1');

    expect(row.id).toBe('slot-1');
    expect(db.insert).toHaveBeenCalledTimes(1);
  });

  it('rejects overlapping slots for the same class in different venues', async () => {
    const { db, service } = build([
      [{ id: 'offering-1', semesterId: 'semester-1' }],
      [{ courseOfferingId: 'offering-1', startTime: '08:30:00', endTime: '09:00:01' }],
    ]);

    await expect(service.create(dto, 'staff-1')).rejects.toThrow(
      'This class already has a slot at an overlapping time',
    );
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('does not treat `09:00` and `09:00:00` as different instants', async () => {
    const { db, service } = build([
      [{ id: 'offering-1' }],
      [{ id: 'slot-existing', startTime: '09:00:00', endTime: '11:00:00' }],
    ]);

    await expect(service.create(dto as any, 'staff-1')).rejects.toThrow(ConflictException);
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('rejects a slot that double-books a lecturer in another room at the same time', async () => {
    const { db, service } = build([
      [{ id: 'offering-1' }], // offering lookup
      [], // venue is free
      [{ staffProfileId: 'staff-a' }], // this offering is taught by staff-a
      [
        {
          id: 'slot-elsewhere',
          startTime: '09:30:00',
          endTime: '10:30:00',
          staffProfileId: 'staff-a',
        },
      ],
    ]);

    await expect(service.create(dto as any, 'staff-1')).rejects.toThrow(
      'A lecturer assigned to this offering is already teaching in an overlapping time slot on this day',
    );
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('allows an offering with no assigned lecturer to be timetabled', async () => {
    const { service } = build([
      [{ id: 'offering-1' }],
      [], // venue free
      [], // nothing assigned yet — usually the order for a new offering
    ]);

    const row = await service.create(dto as any, 'staff-1');
    expect(row.id).toBe('slot-1');
  });

  it('checks every assigned lecturer, not only the lead', async () => {
    const { db, service } = build([
      [{ id: 'offering-1' }],
      [],
      [{ staffProfileId: 'staff-lead' }, { staffProfileId: 'staff-co' }],
      [
        { id: 'slot-elsewhere', startTime: '10:00:00', endTime: '11:00:00', staffProfileId: 'staff-co' },
      ],
    ]);

    await expect(service.create(dto as any, 'staff-1')).rejects.toThrow(ConflictException);
    expect(db.insert).not.toHaveBeenCalled();
  });
});
