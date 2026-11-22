import { AuditService } from './audit.service';
import { requestContextStorage } from './request-context';

/**
 * The audit trail is only trustworthy if it captures *who* and *which request*
 * alongside the change. These tests cover that enrichment plus the
 * post-commit failure policy.
 */
describe('AuditService', () => {
  function buildDb() {
    const returning = jest.fn().mockImplementation(async () => [{ id: 'audit-1' }]);
    const values = jest.fn(() => ({ returning }));
    const insert = jest.fn(() => ({ values }));
    return { db: { insert } as any, insert, values, returning };
  }

  it('records actor, action, target and state snapshots', async () => {
    const { db, values } = buildDb();
    const service = new AuditService(db);

    await service.record({
      action: 'finance.payment.posted',
      targetType: 'payment',
      targetId: 'pay-1',
      actorId: 'user-1',
      previousState: { paymentExisted: false },
      newState: { amount: 500_000 },
      reason: 'cash at counter',
    });

    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        actorType: 'user',
        actorId: 'user-1',
        action: 'finance.payment.posted',
        targetType: 'payment',
        targetId: 'pay-1',
        previousState: { paymentExisted: false },
        newState: { amount: 500_000 },
        reason: 'cash at counter',
      }),
    );
  });

  it('picks up request id, client IP and user agent from the request context', async () => {
    const { db, values } = buildDb();
    const service = new AuditService(db);

    await requestContextStorage.run(
      { requestId: 'req-42', ipAddress: '203.0.113.7', userAgent: 'JestAgent/1.0' },
      () => service.record({ action: 'assessment.result.published', targetType: 'result', targetId: 'r-1' }),
    );

    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: 'req-42',
        ipAddress: '203.0.113.7',
        userAgent: 'JestAgent/1.0',
      }),
    );
  });

  it('leaves request metadata null outside an HTTP request', async () => {
    const { db, values } = buildDb();
    const service = new AuditService(db);

    await service.record({ action: 'x.y', targetType: 'z' });

    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: null, ipAddress: null, userAgent: null }),
    );
  });

  it('attributes background jobs by job name, not a fake user id', async () => {
    const { db, values } = buildDb();
    const service = new AuditService(db);

    await service.recordJob({ jobName: 'invoice-generation', action: 'finance.invoice.generated', targetType: 'invoice' });

    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({ actorType: 'job', actorId: null, actorLabel: 'invoice-generation' }),
    );
  });

  it('does not throw when a post-commit audit write fails', async () => {
    const { db } = buildDb();
    (db.insert as jest.Mock).mockImplementation(() => {
      throw new Error('db down');
    });
    const service = new AuditService(db);

    await expect(
      service.recordAfterCommit({ action: 'admission.applicant.converted', targetType: 'student' }),
    ).resolves.toBeUndefined();
  });

  it('does throw when an in-transaction audit write fails, so the write rolls back', async () => {
    const { db } = buildDb();
    (db.insert as jest.Mock).mockImplementation(() => {
      throw new Error('db down');
    });
    const service = new AuditService(db);

    await expect(service.record({ action: 'finance.payment.posted', targetType: 'payment' })).rejects.toThrow('db down');
  });

  it('exposes no mutation API beyond append', () => {
    const service = new AuditService({} as any);
    const methodNames = Object.getOwnPropertyNames(Object.getPrototypeOf(service));

    // record/recordAfterCommit/recordJob/recordSystem/query are the whole surface.
    expect(methodNames).not.toEqual(expect.arrayContaining(['update', 'delete', 'remove', 'purge']));
  });
});
