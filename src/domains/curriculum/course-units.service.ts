import { Injectable, Inject } from '@nestjs/common';
import { isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateCourseUnitDto } from './dto/curriculum.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class CourseUnitsService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.courseUnits).where(isNull(schema.courseUnits.deletedAt));
  }

  create(dto: CreateCourseUnitDto, createdBy: string) {
    return this.db
      .insert(schema.courseUnits)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning()
      .then(([row]) => row);
  }
}
