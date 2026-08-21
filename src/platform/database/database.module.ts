import { Global, Module, OnModuleDestroy, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

export const DRIZZLE = Symbol('DRIZZLE_CLIENT');
export const PG_POOL = Symbol('PG_POOL');

/**
 * Standard node-postgres driver — speaks plain Postgres wire protocol, so
 * DATABASE_URL can point at Neon, localhost, RDS, Supabase, or any other
 * Postgres host interchangeably (the Neon-specific WebSocket driver tried
 * first could not). Pool size is capped small to keep memory bounded on
 * resource-constrained shared hosting; on localhost the cap is irrelevant.
 */
@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new Pool({
          connectionString: config.getOrThrow<string>('DATABASE_URL'),
          max: Number(config.get('DB_POOL_MAX') ?? 5),
        }),
    },
    {
      provide: DRIZZLE,
      inject: [PG_POOL],
      useFactory: (pool: Pool) => drizzle(pool, { schema }),
    },
  ],
  exports: [DRIZZLE],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async onModuleDestroy() {
    await this.pool.end();
  }
}
