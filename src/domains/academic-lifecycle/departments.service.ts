import { Injectable, Inject } from '@nestjs/common';
import { eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateDepartmentDto, CreateProgramDto } from './dto/academic-lifecycle.dto';

type Db = NodePgDatabase<typeof schema>;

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

@Injectable()
export class ProgramsService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.programs).where(isNull(schema.programs.deletedAt));
  }

  create(dto: CreateProgramDto, createdBy: string) {
    return this.db
      .insert(schema.programs)
      .values({ ...dto, status: 'active', createdBy, updatedBy: createdBy })
      .returning()
      .then(([row]) => row);
  }

  async softDelete(id: string, deletedBy: string) {
    const [row] = await this.db
      .update(schema.programs)
      .set({ deletedAt: new Date(), updatedBy: deletedBy })
      .where(eq(schema.programs.id, id))
      .returning();
    return row;
  }
}
