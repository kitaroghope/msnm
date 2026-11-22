import { ApprovalService } from './approval.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * The shared approval pattern (Phase 1 §2). These tests pin the behaviour
 * every governed decision now shares: one pending request per target, a
 * recorded decision, and an audit event.
 */
describe('ApprovalService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reuses an existing pending request instead of raising a second one', async () => {
    const pending = {
      id: 'approval-1',
      targetType: 'semester_registration',
      targetId: 'semreg-1',
      action: 'approve',
      status: 'pending',
    };
    const { db } = createFakeDb({ selects: [[pending]] });
    const spy = createAuditSpy();
    const service = new ApprovalService(db, spy.audit);

    const record = await service.request({
      targetType: 'semester_registration',
      targetId: 'semreg-1',
      requestedBy: 'staff-1',
    });

    expect(record.id).toBe('approval-1');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('raises a pending request when none exists', async () => {
    const { db } = createFakeDb({
      selects: [[]],
      inserts: [[{ id: 'approval-2', status: 'pending' }]],
    });
    const spy = createAuditSpy();
    const service = new ApprovalService(db, spy.audit);

    const record = await service.request({
      targetType: 'course_registration',
      targetId: 'reg-1',
      requestedBy: 'staff-1',
    });

    expect(record.status).toBe('pending');
    expect(spy.actions()).toContain('platform.approval.requested');
  });

  it('records the decision on the pending request', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'approval-1', status: 'pending' }]],
      updates: [[{ id: 'approval-1', status: 'approved', decidedBy: 'staff-2' }]],
    });
    const spy = createAuditSpy();
    const service = new ApprovalService(db, spy.audit);

    const record = await service.decide({
      targetType: 'semester_registration',
      targetId: 'semreg-1',
      decision: 'approved',
      decidedBy: 'staff-2',
    });

    expect(record.status).toBe('approved');
    expect(spy.actions()).toContain('platform.approval.approved');
  });

  it('refuses a rejection without a reason', async () => {
    const { db } = createFakeDb();
    const spy = createAuditSpy();
    const service = new ApprovalService(db, spy.audit);

    await expect(
      service.decide({
        targetType: 'graduation_decision',
        targetId: 'grad-1',
        decision: 'rejected',
        decidedBy: 'staff-2',
      }),
    ).rejects.toThrow('rejection must state its reason');
  });

  it('returns the winner when a concurrent request hits the one-pending index', async () => {
    const { db } = createFakeDb({
      selects: [
        [], // no pending request seen by this caller
        [{ id: 'approval-9', status: 'pending', targetId: 'reg-1' }], // the winner's row
      ],
    });
    db.insert = jest.fn(() => ({
      values: jest.fn(() => ({
        returning: jest.fn(async () => {
          throw new Error('duplicate key value violates unique constraint "approval_requests_one_pending_idx"');
        }),
      })),
    }));
    const spy = createAuditSpy();
    const service = new ApprovalService(db, spy.audit);

    const record = await service.request({
      targetType: 'course_registration',
      targetId: 'reg-1',
      requestedBy: 'staff-1',
    });

    expect(record.id).toBe('approval-9');
    expect(spy.record).not.toHaveBeenCalled();
  });

  it('records a single-step approval when no request was ever raised', async () => {
    const { db } = createFakeDb({
      selects: [[], []], // no pending request, then the request it creates
      inserts: [[{ id: 'approval-3', status: 'pending' }]],
      updates: [[{ id: 'approval-3', status: 'approved' }]],
    });
    const spy = createAuditSpy();
    const service = new ApprovalService(db, spy.audit);

    const record = await service.decide({
      targetType: 'result',
      targetId: 'result-1',
      decision: 'approved',
      decidedBy: 'staff-2',
    });

    expect(record.status).toBe('approved');
    expect(spy.actions()).toEqual(
      expect.arrayContaining(['platform.approval.requested', 'platform.approval.approved']),
    );
  });
});
