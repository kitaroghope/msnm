import { Global, Module, OnModuleDestroy, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import * as schema from './schema';

export const DRIZZLE = Symbol('DRIZZLE_CLIENT');
export const NEON_POOL = Symbol('NEON_POOL');

/**
 * Neon's plain HTTP driver is lightest on memory but is stateless per
 * request — it cannot support real multi-statement transactions, which we
 * need (e.g. atomic student-number generation, atomic applicant/application
 * writes). The WebSocket-based `neon-serverless` Pool gives us real
 * transactions while still avoiding a traditional always-open TCP pool —
 * Neon's serverless Pool opens connections on demand and closes idle ones.
 */
@Global()
@Module({
  providers: [
    {
      provide: NEON_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new Pool({ connectionString: config.getOrThrow<string>('DATABASE_URL') }),
    },
    {
      provide: DRIZZLE,
      inject: [NEON_POOL],
      useFactory: (pool: Pool) => drizzle(pool, { schema }),
    },
  ],
  exports: [DRIZZLE],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(@Inject(NEON_POOL) private readonly pool: Pool) {}

  async onModuleDestroy() {
    await this.pool.end();
  }
}
