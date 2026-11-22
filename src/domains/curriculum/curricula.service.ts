import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateCurriculumDto, CreateCurriculumVersionDto } from './dto/curriculum.dto';
import { AuditService } from '../../platform/audit/audit.service';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class CurriculaService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.curricula).where(isNull(schema.curricula.deletedAt));
  }

  create(dto: CreateCurriculumDto, createdBy: string) {
    return this.db
      .insert(schema.curricula)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning()
      .then(([row]) => row);
  }
}

@Injectable()
export class CurriculumVersionsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.db.select().from(schema.curriculumVersions).where(isNull(schema.curriculumVersions.deletedAt));
  }

  async create(dto: CreateCurriculumVersionDto, createdBy: string) {
    const [curriculum] = await this.db.select().from(schema.curricula).where(eq(schema.curricula.id, dto.curriculumId)).limit(1);
    if (!curriculum) throw new NotFoundException('Curriculum not found');
    if (dto.effectiveEndDate && dto.effectiveStartDate >= dto.effectiveEndDate) {
      throw new BadRequestException('effectiveStartDate must be before effectiveEndDate');
    }

    const [row] = await this.db
      .insert(schema.curriculumVersions)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();
    return row;
  }

  /**
   * Publication is a distinct governed event (Phase 3's versioning policy) —
   * once published, the version is treated as historically controlled and
   * should not be mutated for students already assigned to it.
   */
  async publish(id: string, publishedBy: string) {
    const [existing] = await this.db
      .select()
      .from(schema.curriculumVersions)
      .where(eq(schema.curriculumVersions.id, id))
      .limit(1);
    if (!existing) throw new NotFoundException('Curriculum version not found');

    const [row] = await this.db
      .update(schema.curriculumVersions)
      .set({ status: 'published', updatedBy: publishedBy })
      .where(eq(schema.curriculumVersions.id, id))
      .returning();
    if (!row) throw new NotFoundException('Curriculum version not found');

    await this.audit.record({
      action: 'curriculum.version.published',
      targetType: 'curriculum_version',
      targetId: row.id,
      previousState: { status: existing.status },
      newState: {
        status: row.status,
        curriculumId: row.curriculumId,
        effectiveStartDate: row.effectiveStartDate,
        effectiveEndDate: row.effectiveEndDate,
      },
    });
    return row;
  }
}
