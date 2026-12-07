import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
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

  async create(dto: CreateCourseUnitDto, createdBy: string) {
    return this.db.transaction(async (tx) => {
      if (dto.parentCourseUnitId) {
        const [parent] = await tx.select().from(schema.courseUnits)
          .where(and(eq(schema.courseUnits.id, dto.parentCourseUnitId),
            eq(schema.courseUnits.status, 'active'), isNull(schema.courseUnits.deletedAt))).limit(1);
        if (!parent) throw new NotFoundException('Active parent course unit not found');
        if (parent.parentCourseUnitId) throw new BadRequestException('A shared course must link directly to a parent unit');
      }
      const [row] = await tx.insert(schema.courseUnits)
        .values({ ...dto, createdBy, updatedBy: createdBy }).returning();
      return row;
    });
  }
}
