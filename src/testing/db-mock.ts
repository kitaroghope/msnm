/**
 * Minimal chainable fake for the Drizzle query builder.
 *
 * The unit suites mock I/O rather than a live database, but the services use
 * Drizzle's fluent chains (`select().from().where().limit()`, `insert().values()
 * .returning()`, `update().set().where().returning()`). This helper queues one
 * result set per chain so a test can say "the next select returns these rows"
 * without a database.
 */

type Rows = any[];

/** A promise that also carries `.limit()`, so both await styles work. */
function resultSet(rows: Rows) {
  const promise = Promise.resolve(rows);
  const handle: any = {
    limit: jest.fn((count: number) => {
      const result = Promise.resolve(rows.slice(0, count)) as Promise<Rows> & { for: () => Promise<Rows> };
      result.for = () => result;
      return result;
    }),
    orderBy: jest.fn(() => handle),
    then: (onFulfilled: any, onRejected: any) => promise.then(onFulfilled, onRejected),
    catch: (onRejected: any) => promise.catch(onRejected),
    finally: (onFinally: any) => promise.finally(onFinally),
  };
  return handle;
}

export interface FakeDbConfig {
  /** One entry per `select()` chain, in call order. */
  selects?: Rows[];
  /** One entry per `insert()` chain, in call order. */
  inserts?: Rows[];
  /** One entry per `update()` chain, in call order. */
  updates?: Rows[];
}

export function createFakeDb(config: FakeDbConfig = {}) {
  const selects = [...(config.selects ?? [])];
  const inserts = [...(config.inserts ?? [])];
  const updates = [...(config.updates ?? [])];

  const take = (queue: Rows[]) => (queue.length > 0 ? queue.shift()! : []);

  const db: any = {
    execute: jest.fn(async () => ({ rows: [] })),
    select: jest.fn(() => ({
      from: jest.fn(() => {
        // Drizzle chains differ: `select().from(t)` awaits the rows directly,
        // while `select().from(t).where(...)` resolves later. Both must consume
        // exactly one queued result set, so the row set is taken once, lazily.
        let rows: Rows | undefined;
        const get = () => (rows ??= take(selects));
        const awaited: any = {
          where: jest.fn(() => resultSet(get())),
          orderBy: jest.fn(() => resultSet(get())),
          innerJoin: jest.fn(() => awaited),
          leftJoin: jest.fn(() => awaited),
          then: (onFulfilled: any, onRejected: any) => Promise.resolve(get()).then(onFulfilled, onRejected),
          catch: (onRejected: any) => Promise.resolve(get()).catch(onRejected),
          finally: (onFinally: any) => Promise.resolve(get()).finally(onFinally),
        };
        return awaited;
      }),
    })),
    insert: jest.fn(() => ({
      values: jest.fn(() => ({
        returning: jest.fn(async () => take(inserts)),
        onConflictDoUpdate: jest.fn(() => ({
          returning: jest.fn(async () => take(inserts)),
        })),
      })),
    })),
    update: jest.fn(() => ({
      set: jest.fn(() => ({
        where: jest.fn(() => ({
          returning: jest.fn(async () => take(updates)),
        })),
      })),
    })),
    delete: jest.fn(() => ({
      where: jest.fn(async () => undefined),
    })),
  };

  // A transaction hands the service the same fake, so writes inside a
  // transaction still hit the same queues.
  db.transaction = jest.fn(async (callback: (tx: any) => Promise<any>) => callback(db));

  return { db, selects, inserts, updates };
}

/** AuditService double that records every event it is asked to write. */
export function createAuditSpy() {
  const record = jest.fn(async (_event: any, _tx?: any) => undefined);
  const recordAfterCommit = jest.fn(async (_event: any) => undefined);
  return {
    audit: { record, recordAfterCommit } as any,
    record,
    recordAfterCommit,
    /** Action names written, in order. */
    actions: () => record.mock.calls.map((call) => call[0].action),
  };
}
