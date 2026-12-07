import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AuthService } from '../src/platform/auth/auth.service';
import * as schema from '../src/platform/database/schema';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

describeWithDatabase('concurrent refresh token rotation', () => {
  let pool: Pool;
  let userId: string;

  beforeAll(async () => {
    if (testDatabaseUrl === process.env.DATABASE_URL) {
      throw new Error('TEST_DATABASE_URL must point at a dedicated test database');
    }
    pool = new Pool({ connectionString: testDatabaseUrl });
    const suffix = randomUUID();
    const result = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
      [suffix, `${suffix}@example.test`, 'unused'],
    );
    userId = result.rows[0].id;
  });

  afterAll(async () => {
    if (pool) {
      if (userId) {
        await pool.query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
        await pool.query('DELETE FROM users WHERE id = $1', [userId]);
      }
      await pool.end();
    }
  });

  it('allows one rotation and revokes its family when the token is reused concurrently', async () => {
    const db = drizzle(pool, { schema });
    const jwt = { sign: () => 'access' } as any;
    const config = { getOrThrow: () => 'secret', get: () => undefined } as any;
    const auth = new AuthService(db, jwt, config);
    const original = await auth.issueTokenPair(userId);

    const results = await Promise.allSettled([
      auth.refresh(original.refreshToken),
      auth.refresh(original.refreshToken),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const tokens = await pool.query('SELECT revoked FROM refresh_tokens WHERE user_id = $1', [userId]);
    expect(tokens.rows).toHaveLength(2);
    expect(tokens.rows.every((row) => row.revoked)).toBe(true);
  });
});
