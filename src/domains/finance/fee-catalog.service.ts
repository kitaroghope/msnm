import { Injectable, Inject, BadRequestException } from '@nestjs/common';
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
    if ((dto.pricingMethod === 'computer_fee') !== Boolean(dto.eligibleCourseUnitIds?.length)) {
      throw new BadRequestException('Eligible course units are required for computer fees only');
    }
    if (dto.effectiveEndDate && dto.effectiveEndDate < dto.effectiveStartDate) {
      throw new BadRequestException('Fee end date must not precede its start date');
    }
    return this.db
      .insert(schema.feeStructures)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning()
      .then(([row]) => row);
  }
}
