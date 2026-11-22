import { Injectable, Inject } from '@nestjs/common';
import { eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateDepartmentDto } from './dto/departments.dto';

type Db = NodePgDatabase<typeof schema>;

/**
 * Departments are an Identity-owned object (Phase 1 ownership table), so the
 * service lives here with the `departments` table rather than in Academic
 * Lifecycle, which only references `department_id`.
 */
@Injectable()
export class DepartmentsService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.departments).where(isNull(schema.departments.deletedAt));
  }

  create(dto: CreateDepartmentDto, createdBy: string) {
    return this.db
      .insert(schema.departments)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning()
      .then(([row]) => row);
  }

  // Soft delete only — departments are master data referenced by programs/historical records.
  async softDelete(id: string, deletedBy: string) {
    const [row] = await this.db
      .update(schema.departments)
      .set({ deletedAt: new Date(), updatedBy: deletedBy })
      .where(eq(schema.departments.id, id))
      .returning();
    return row;
  }
}
