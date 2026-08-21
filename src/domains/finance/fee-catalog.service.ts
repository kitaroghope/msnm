import { Injectable, Inject } from '@nestjs/common';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateFeeTypeDto, CreateFeeStructureDto } from './dto/finance.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class FeeTypesService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.feeTypes);
  }

  create(dto: CreateFeeTypeDto, createdBy: string) {
    return this.db
      .insert(schema.feeTypes)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning()
      .then(([row]) => row);
  }
}

@Injectable()
export class FeeStructuresService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.feeStructures);
  }

  create(dto: CreateFeeStructureDto, createdBy: string) {
    return this.db
      .insert(schema.feeStructures)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning()
      .then(([row]) => row);
  }
}
