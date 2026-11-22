import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateProgramDto } from './dto/academic-lifecycle.dto';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
@Injectable()
export class ProgramsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
  ) {}

  list() {
    return this.db.select().from(schema.programs).where(isNull(schema.programs.deletedAt));
  }

  async create(dto: CreateProgramDto, createdBy: string) {
    // Departments are Identity-owned; the id must resolve before a program
    // points at it, otherwise the program carries a dangling reference.
    const department = await this.identity.getDepartmentSummary(dto.departmentId);
    if (!department) throw new NotFoundException('Department not found');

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
