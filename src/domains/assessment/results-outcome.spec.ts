import { ResultsService } from './results.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * `course_attempts.attempt_status` was never written by anything, so an attempt
 * stayed `in_progress` forever and registration's prerequisite check had no
 * pass to read. Assessment now reports the outcome through the Teaching
 * contract, inside the same transaction as the result.
 *
 * These tests pin the hand-off: the attempt status must follow the result, and
 * it must be reported through the contract rather than written directly.
 */
describe('Assessment result approval reports the attempt outcome', () => {
  const attempt = {
    id: 'attempt-1',
    studentId: 'student-1',
    courseUnitId: 'unit-1',
    courseOfferingId: 'offering-1',
    attemptNumber: 1,
    attemptStatus: 'in_progress',
  };

  const teachingWith = () => ({
    getCourseAttemptSummary: jest.fn(async () => attempt),
    recordAttemptOutcome: jest.fn(async (_input: any, _tx?: any) => ({ ...attempt, attemptStatus: 'passed' })),
  });

  const approveDb = () =>
    createFakeDb({
      selects: [
        [], // no existing result
        [{ id: 'mark-1', courseAttemptId: 'attempt-1', assessmentComponentId: 'comp-1', rawMark: 80, adjustedMark: null }],
        [{ id: 'comp-1', maximumMark: 100, weightPercentage: 100 }],
      ],
      inserts: [
        [
          {
            id: 'result-1',
            courseAttemptId: 'attempt-1',
            studentId: 'student-1',
            courseUnitId: 'unit-1',
            resultStatus: 'passed',
            publicationStatus: 'approved',
            finalMark: 80,
            gradeCode: 'A',
          },
        ],
      ],
    });

  const dto = {
    courseAttemptId: 'attempt-1',
    gradingRuleId: 'rule-1',
    gradeCode: 'A',
    gradePoint: 4,
    resultStatus: 'passed',
  };

  beforeEach(() => jest.clearAllMocks());

  it('marks the attempt passed when the result is a pass', async () => {
    const { db } = approveDb();
    const teaching = teachingWith();
    const spy = createAuditSpy();
    const service = new ResultsService(db, teaching as any, spy.audit, { decide: jest.fn() } as any);

    await service.approve(dto as any, 'staff-1');

    expect(teaching.recordAttemptOutcome).toHaveBeenCalledTimes(1);
    expect(teaching.recordAttemptOutcome.mock.calls[0][0]).toMatchObject({
      courseAttemptId: 'attempt-1',
      attemptStatus: 'passed',
    });
    // Reported in the result's transaction so both commit together.
    expect(teaching.recordAttemptOutcome.mock.calls[0][1]).toBe(db);
  });

  it('marks the attempt failed when the result is not a pass', async () => {
    const { db } = approveDb();
    db.insert = jest.fn(() => ({
      values: jest.fn(() => ({
        returning: jest.fn(async () => [
          {
            id: 'result-1',
            courseAttemptId: 'attempt-1',
            studentId: 'student-1',
            courseUnitId: 'unit-1',
            resultStatus: 'failed',
            publicationStatus: 'approved',
            finalMark: 30,
            gradeCode: 'F',
          },
        ]),
      })),
    }));
    const teaching = teachingWith();
    const spy = createAuditSpy();
    const service = new ResultsService(db, teaching as any, spy.audit, { decide: jest.fn() } as any);

    await service.approve({ ...dto, gradeCode: 'F', resultStatus: 'failed' } as any, 'staff-1');

    expect(teaching.recordAttemptOutcome.mock.calls[0][0]).toMatchObject({ attemptStatus: 'failed' });
  });

  /**
   * The approval guards themselves: a result is a high-trust record
   * (AGENTS.md forbids deleting one), so approving twice or approving nothing
   * must fail before anything is written.
   */
  it('refuses a second result for the same attempt', async () => {
    const { db } = createFakeDb({ selects: [[{ id: 'result-existing', courseAttemptId: 'attempt-1' }]] });
    const teaching = teachingWith();
    const spy = createAuditSpy();
    const service = new ResultsService(db, teaching as any, spy.audit, { decide: jest.fn() } as any);

    await expect(service.approve(dto as any, 'staff-1')).rejects.toThrow(
      'A result already exists for this attempt',
    );
    expect(db.insert).not.toHaveBeenCalled();
    expect(teaching.recordAttemptOutcome).not.toHaveBeenCalled();
  });

  it('refuses to approve a result with no marks recorded', async () => {
    const { db } = createFakeDb({ selects: [[], []] }); // no existing result, no marks
    const teaching = teachingWith();
    const spy = createAuditSpy();
    const service = new ResultsService(db, teaching as any, spy.audit, { decide: jest.fn() } as any);

    await expect(service.approve(dto as any, 'staff-1')).rejects.toThrow('no marks recorded');
    expect(db.insert).not.toHaveBeenCalled();
    expect(spy.record).not.toHaveBeenCalled();
  });

  it('refuses to publish a result that has not been approved', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'result-1', courseAttemptId: 'attempt-1', publicationStatus: 'pending' }]],
    });
    const teaching = teachingWith();
    const spy = createAuditSpy();
    const service = new ResultsService(db, teaching as any, spy.audit, { decide: jest.fn() } as any);

    await expect(service.publish('attempt-1', 'staff-1')).rejects.toThrow(
      'must be approved before publishing',
    );
    expect(db.update).not.toHaveBeenCalled();
  });

  it('publishes an approved result and audits the transition in the transaction', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'result-1', courseAttemptId: 'attempt-1', publicationStatus: 'approved' }]],
      updates: [[{ id: 'result-1', publicationStatus: 'published' }]],
    });
    const teaching = teachingWith();
    const spy = createAuditSpy();
    const service = new ResultsService(db, teaching as any, spy.audit, { decide: jest.fn() } as any);

    const row = await service.publish('attempt-1', 'staff-1');

    expect(row.publicationStatus).toBe('published');
    const [event, tx] = spy.record.mock.calls[0];
    expect(event.action).toBe('assessment.result.published');
    expect(event.previousState).toMatchObject({ publicationStatus: 'approved' });
    expect(tx).toBe(db);
  });
});
