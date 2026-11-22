import { Pool, PoolClient } from 'pg';

/**
 * Integration coverage for the audit table's immutability guarantee.
 *
 * Requires a *separate* migrated database — never the development or
 * production one — because these tests attempt writes that are expected to
 * fail and must not be pointed at real data:
 *
 *   TEST_DATABASE_URL=postgresql://localhost:5432/msnm_test npm run test:e2e
 *
 * Every test runs inside a transaction that is rolled back, so no audit rows
 * are left behind (TRUNCATE is rejected precisely so the trail cannot be
 * wiped between runs).
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

describeWithDatabase('audit_logs append-only guarantee', () => {
  let pool: Pool;

  beforeAll(() => {
    if (testDatabaseUrl === process.env.DATABASE_URL) {
      throw new Error('TEST_DATABASE_URL must not equal DATABASE_URL — point it at a dedicated test database');
    }
    pool = new Pool({ connectionString: testDatabaseUrl });
  });

  afterAll(async () => {
    await pool.end();
  });

  async function withRollback(fn: (client: PoolClient) => Promise<void>) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await fn(client);
    } finally {
      await client.query('ROLLBACK').catch(() => undefined);
      client.release();
    }
  }

  async function insertRow(client: PoolClient, targetId: string) {
    const result = await client.query(
      `INSERT INTO audit_logs (action, target_type, target_id, new_state)
       VALUES ('test.action', 'test_target', $1, '{"seeded":true}'::jsonb)
       RETURNING id`,
      [targetId],
    );
    return result.rows[0].id as string;
  }

  it('accepts an append', async () => {
    await withRollback(async (client) => {
      const id = await insertRow(client, `e2e-${Date.now()}`);
      expect(id).toBeTruthy();
    });
  });

  it('rejects UPDATE', async () => {
    await withRollback(async (client) => {
      const id = await insertRow(client, `e2e-update-${Date.now()}`);
      await expect(
        client.query(`UPDATE audit_logs SET action = 'tampered' WHERE id = $1`, [id]),
      ).rejects.toThrow(/append-only/);
    });
  });

  it('rejects DELETE', async () => {
    await withRollback(async (client) => {
      const id = await insertRow(client, `e2e-delete-${Date.now()}`);
      await expect(client.query(`DELETE FROM audit_logs WHERE id = $1`, [id])).rejects.toThrow(/append-only/);
    });
  });

  it('rejects TRUNCATE', async () => {
    await withRollback(async (client) => {
      await expect(client.query('TRUNCATE audit_logs')).rejects.toThrow(/append-only/);
    });
  });
});
