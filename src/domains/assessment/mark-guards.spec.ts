import { BadRequestException } from '@nestjs/common';
import { MarksService } from './marks.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 5's mark guards. AGENTS.md asks for unit tests that protect results;
 * marks are the input to every result, and a mark that can silently change
 * after moderation makes the whole grade unverifiable.
 *
 * Pinned here: a mark cannot exceed its component maximum, cannot belong to
 * another offering, cannot be edited once locked, and every change leaves an
 * audit row with the previous value.
 */
describe('Mark guards', () => {
  const attempt = {
    id: 'attempt-1',
    studentId: 'student-1',
    courseUnitId: 'unit-1',
    courseOfferingId: 'offering-1',
    attemptNumber: 1,
    attemptStatus: 'in_progress',
  };
  const component = { id: 'comp-1', courseOfferingId: 'offering-1', maximumMark: 100, weightPercentage: 40 };

  const teaching: any = {
    getCourseAttemptSummary: jest.fn(async () => attempt),
    startAttemptAssessment: jest.fn(async () => undefined),
  };

  const dto = { courseAttemptId: 'attempt-1', assessmentComponentId: 'comp-1', rawMark: 75 };

  beforeEach(() => jest.clearAllMocks());

  it('refuses a mark after the attempt was withdrawn', async () => {
    const { db } = createFakeDb();
    teaching.getCourseAttemptSummary.mockResolvedValueOnce({ ...attempt, attemptStatus: 'withdrawn' });
    const service = new MarksService(db, teaching, createAuditSpy().audit);

    await expect(service.enter(dto, 'staff-1')).rejects.toThrow('withdrawn attempt');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('rejects a mark above the component maximum', async () => {
    const { db } = createFakeDb({ selects: [[component]] });
    const spy = createAuditSpy();
    const service = new MarksService(db, teaching, spy.audit);

    await expect(service.enter({ ...dto, rawMark: 120 } as any, 'staff-1')).rejects.toThrow(
      'cannot exceed the component',
    );
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('rejects a mark for a component of another offering', async () => {
    const { db } = createFakeDb({ selects: [[{ ...component, courseOfferingId: 'offering-other' }]] });
    const spy = createAuditSpy();
    const service = new MarksService(db, teaching, spy.audit);

    await expect(service.enter(dto as any, 'staff-1')).rejects.toThrow(BadRequestException);
  });

  it('refuses to edit a locked mark', async () => {
    const { db } = createFakeDb({
      selects: [[component], [{ id: 'mark-1', assessmentComponentId: 'comp-1', rawMark: 60, markStatus: 'locked' }]],
    });
    const spy = createAuditSpy();
    const service = new MarksService(db, teaching, spy.audit);

    await expect(service.enter(dto as any, 'staff-1')).rejects.toThrow('locked');
    expect(spy.record).not.toHaveBeenCalled();
  });

  it('records a correction with the previous value attached', async () => {
    const { db } = createFakeDb({
      selects: [
        [component],
        [{ id: 'mark-1', assessmentComponentId: 'comp-1', rawMark: 60, remarks: null, markStatus: 'submitted' }],
      ],
      updates: [[{ id: 'mark-1', rawMark: 75, remarks: 'moderated up', markStatus: 'submitted' }]],
    });
    const spy = createAuditSpy();
    const service = new MarksService(db, teaching, spy.audit);

    await service.enter({ ...dto, remarks: 'moderated up' } as any, 'staff-1');

    expect(spy.actions()).toContain('assessment.mark.corrected');
    expect(spy.record.mock.calls[0][0].previousState).toMatchObject({ rawMark: 60 });
    expect(spy.record.mock.calls[0][0].newState).toMatchObject({ rawMark: 75 });
  });

  it('refuses to moderate a locked mark', async () => {
    const { db } = createFakeDb({ selects: [[{ id: 'mark-1', markStatus: 'locked' }]] });
    const spy = createAuditSpy();
    const service = new MarksService(db, teaching, spy.audit);

    await expect(service.moderate('mark-1', { adjustedMark: 80, moderationReason: 'review' } as any, 'staff-2')).rejects.toThrow(
      'locked',
    );
  });

  it('records moderation as its own event with reasoning', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'mark-1', rawMark: 70, adjustedMark: null, markStatus: 'submitted' }]],
      updates: [[{ id: 'mark-1', adjustedMark: 74, markStatus: 'moderated' }]],
    });
    const spy = createAuditSpy();
    const service = new MarksService(db, teaching, spy.audit);

    await service.moderate('mark-1', { adjustedMark: 74, moderationReason: 'Second examiner review' } as any, 'staff-2');

    expect(spy.actions()).toContain('assessment.mark.moderated');
    expect(spy.record.mock.calls[0][0].reason).toBe('Second examiner review');
  });
});
