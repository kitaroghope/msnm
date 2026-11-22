/**
 * Fail-fast environment validation.
 *
 * Called by ConfigModule before anything else is constructed, so a missing
 * DATABASE_URL or a weak JWT secret stops the process at boot instead of
 * surfacing as a 500 on the first request that needs it. Returning the
 * normalized object means `config.get('PORT')` etc. always sees a concrete
 * value rather than an unset string.
 */

export const APP_ENVIRONMENTS = ['development', 'test', 'staging', 'production'] as const;
export type AppEnvironment = (typeof APP_ENVIRONMENTS)[number];

/** Values that look like secrets but are really placeholders from .env.example. */
const PLACEHOLDER_SECRET =
  /^(replace-with|change-?me|changeme|placeholder|secret|password|test|dev)/i;

const MIN_SECRET_LENGTH = 32;
const DATABASE_URL_SCHEMES = ['postgres://', 'postgresql://'];
const REDIS_URL_SCHEMES = ['redis://', 'rediss://'];
const DURATION = /^\d+(ms|s|m|h|d)$/;

export class EnvironmentValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(
      `Invalid environment configuration:\n  - ${problems.join('\n  - ')}\n` +
        `See .env.example for the expected variables.`,
    );
    this.name = 'EnvironmentValidationError';
  }
}

function readString(env: Record<string, unknown>, key: string): string | undefined {
  const raw = env[key];
  if (raw === undefined || raw === null) return undefined;
  const value = String(raw).trim();
  return value.length === 0 ? undefined : value;
}

function readInt(
  env: Record<string, unknown>,
  key: string,
  problems: string[],
  bounds: { min: number; max: number },
): number | undefined {
  const raw = readString(env, key);
  if (raw === undefined) return undefined;
  if (!/^-?\d+$/.test(raw)) {
    problems.push(`${key} must be an integer (received "${raw}")`);
    return undefined;
  }
  const value = Number(raw);
  if (value < bounds.min || value > bounds.max) {
    problems.push(`${key} must be between ${bounds.min} and ${bounds.max} (received ${value})`);
    return undefined;
  }
  return value;
}

/**
 * Validates and normalizes the process environment. Throws a single error
 * listing every problem, rather than one at a time, so a bad deploy is fixed
 * in one pass.
 */
export function validateEnv(raw: Record<string, unknown>): Record<string, unknown> {
  const problems: string[] = [];
  const env: Record<string, unknown> = { ...raw };

  const nodeEnvRaw = readString(raw, 'NODE_ENV') ?? 'development';
  if (!APP_ENVIRONMENTS.includes(nodeEnvRaw as AppEnvironment)) {
    problems.push(`NODE_ENV must be one of ${APP_ENVIRONMENTS.join(', ')} (received "${nodeEnvRaw}")`);
  }
  const nodeEnv = nodeEnvRaw as AppEnvironment;
  const isProduction = nodeEnv === 'production';
  env.NODE_ENV = nodeEnv;

  const port = readInt(raw, 'PORT', problems, { min: 1, max: 65535 }) ?? 3000;
  env.PORT = port;

  const databaseUrl = readString(raw, 'DATABASE_URL');
  if (!databaseUrl) {
    problems.push('DATABASE_URL is required');
  } else if (!DATABASE_URL_SCHEMES.some((scheme) => databaseUrl.startsWith(scheme))) {
    problems.push('DATABASE_URL must start with postgres:// or postgresql://');
  }
  env.DATABASE_URL = databaseUrl;

  const dbPoolMax = readInt(raw, 'DB_POOL_MAX', problems, { min: 1, max: 100 }) ?? 5;
  env.DB_POOL_MAX = dbPoolMax;

  const jwtSecret = readString(raw, 'JWT_ACCESS_SECRET');
  if (!jwtSecret) {
    problems.push('JWT_ACCESS_SECRET is required');
  } else if (jwtSecret.length < MIN_SECRET_LENGTH) {
    problems.push(
      `JWT_ACCESS_SECRET must be at least ${MIN_SECRET_LENGTH} characters (received ${jwtSecret.length})`,
    );
  } else if (isProduction && PLACEHOLDER_SECRET.test(jwtSecret)) {
    problems.push('JWT_ACCESS_SECRET still looks like a placeholder; set a real random secret for production');
  }
  env.JWT_ACCESS_SECRET = jwtSecret;

  const accessTtl = readString(raw, 'JWT_ACCESS_TTL') ?? '15m';
  if (!DURATION.test(accessTtl)) {
    problems.push(`JWT_ACCESS_TTL must look like 15m, 1h, or 3600s (received "${accessTtl}")`);
  }
  env.JWT_ACCESS_TTL = accessTtl;

  const refreshTtlDays = readInt(raw, 'JWT_REFRESH_TTL_DAYS', problems, { min: 1, max: 3650 }) ?? 30;
  env.JWT_REFRESH_TTL_DAYS = refreshTtlDays;

  const redisUrl = readString(raw, 'REDIS_URL');
  if (redisUrl && !REDIS_URL_SCHEMES.some((scheme) => redisUrl.startsWith(scheme))) {
    problems.push('REDIS_URL must start with redis:// or rediss:// when set');
  }
  env.REDIS_URL = redisUrl;

  // Document storage. Local disk is the only driver implemented today; adding an
  // S3-compatible driver means extending this list, not changing callers.
  const storageDriver = readString(raw, 'DOCUMENT_STORAGE_DRIVER') ?? 'local';
  if (storageDriver !== 'local') {
    problems.push(
      `DOCUMENT_STORAGE_DRIVER must be "local" (received "${storageDriver}"); other drivers are not implemented yet`,
    );
  }
  env.DOCUMENT_STORAGE_DRIVER = storageDriver;

  const storageDir = readString(raw, 'DOCUMENT_STORAGE_DIR') ?? './storage/documents';
  env.DOCUMENT_STORAGE_DIR = storageDir;

  // CORS_ORIGIN is optional. Unset means "reflect request origin" in development
  // only; production must name its origins explicitly.
  const corsOrigin = readString(raw, 'CORS_ORIGIN');
  if (isProduction && !corsOrigin) {
    problems.push('CORS_ORIGIN must list the allowed front-end origins in production');
  }
  env.CORS_ORIGIN = corsOrigin;

  if (problems.length > 0) throw new EnvironmentValidationError(problems);
  return env;
}

/**
 * For standalone scripts (migrate/seed) that run outside the Nest container.
 * Reuses the same rules so a script can never run with config the app would reject.
 */
export function loadValidatedEnv(): Record<string, any> {
  return validateEnv(process.env as Record<string, unknown>);
}
