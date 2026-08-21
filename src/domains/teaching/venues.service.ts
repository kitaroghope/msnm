import { Injectable, Inject } from '@nestjs/common';
import { isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NeonDatabase } from 'drizzle-orm/neon-serverless';
import { CreateVenueDto } from './dto/teaching.dto';

type Db = NeonDatabase<typeof schema>;

@Injectable()
export class VenuesService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.venues).where(isNull(schema.venues.deletedAt));
  }

  create(dto: CreateVenueDto) {
    return this.db
      .insert(schema.venues)
      .values(dto)
      .returning()
      .then(([row]) => row);
  }
}
