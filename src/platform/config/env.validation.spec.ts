import { validateEnv, EnvironmentValidationError } from './env.validation';

/**
 * These rules exist so a misconfigured deploy fails at boot with a clear
 * message instead of surfacing as an opaque 500 (or, worse, running with a
 * placeholder signing secret).
 */
describe('validateEnv', () => {
  const valid = {
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/msnm',
    JWT_ACCESS_SECRET: 'a'.repeat(48),
  };

  it('accepts a minimal valid configuration and applies defaults', () => {
    const env = validateEnv({ ...valid });

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.DB_POOL_MAX).toBe(5);
    expect(env.JWT_ACCESS_TTL).toBe('15m');
    expect(env.JWT_REFRESH_TTL_DAYS).toBe(30);
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: undefined })).toThrow(EnvironmentValidationError);
  });

  it('rejects a DATABASE_URL with the wrong scheme', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: 'mysql://localhost/db' })).toThrow(/postgres:\/\//);
  });

  it('rejects a JWT secret shorter than 32 characters', () => {
    expect(() => validateEnv({ ...valid, JWT_ACCESS_SECRET: 'short' })).toThrow(/at least 32 characters/);
  });

  it('rejects a placeholder JWT secret in production but allows it locally', () => {
    const placeholder = 'replace-with-a-long-random-secret';

    expect(() => validateEnv({ ...valid, NODE_ENV: 'development', JWT_ACCESS_SECRET: placeholder })).not.toThrow();
    expect(() => validateEnv({ ...valid, NODE_ENV: 'production', JWT_ACCESS_SECRET: placeholder })).toThrow(
      /placeholder/,
    );
  });

  it('requires CORS_ORIGIN in production', () => {
    expect(() => validateEnv({ ...valid, NODE_ENV: 'production' })).toThrow(/CORS_ORIGIN/);
    expect(() =>
      validateEnv({ ...valid, NODE_ENV: 'production', CORS_ORIGIN: 'https://msnm.example.org' }),
    ).not.toThrow();
  });

  it('rejects out-of-range integers and bad durations', () => {
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT must be between/);
    expect(() => validateEnv({ ...valid, DB_POOL_MAX: '0' })).toThrow(/DB_POOL_MAX must be between/);
    expect(() => validateEnv({ ...valid, JWT_ACCESS_TTL: 'fifteen minutes' })).toThrow(/JWT_ACCESS_TTL/);
  });

  it('rejects a REDIS_URL that is not redis/rediss', () => {
    expect(() => validateEnv({ ...valid, REDIS_URL: 'http://redis:6379' })).toThrow(/REDIS_URL/);
    expect(() => validateEnv({ ...valid, REDIS_URL: 'redis://localhost:6379' })).not.toThrow();
  });

  it('reports every problem at once rather than stopping at the first', () => {
    try {
      validateEnv({ NODE_ENV: 'nonsense' });
      throw new Error('expected validateEnv to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(EnvironmentValidationError);
      const problems = (error as EnvironmentValidationError).problems;
      expect(problems.length).toBeGreaterThanOrEqual(3); // NODE_ENV + DATABASE_URL + JWT_ACCESS_SECRET
    }
  });
});
