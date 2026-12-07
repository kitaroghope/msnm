import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateCurriculumDto, CreateCurriculumVersionDto } from './dto/curriculum.dto';
import { AuditService } from '../../platform/audit/audit.service';
import { lockCurriculumVersion } from './curriculum-version-lock';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class CurriculaService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
  ) {}

  list() {
    return this.db.select().from(schema.curricula).where(isNull(schema.curricula.deletedAt));
  }

  async create(dto: CreateCurriculumDto, createdBy: string) {
    if (!await this.academicLifecycle.getProgramSummary(dto.programId)) throw new NotFoundException('Programme not found');
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(schema.curricula).values({ ...dto, createdBy, updatedBy: createdBy }).returning();
      return row;
    });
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
    if (dto.effectiveEndDate && dto.effectiveStartDate >= dto.effectiveEndDate) {
      throw new BadRequestException('effectiveStartDate must be before effectiveEndDate');
    }

    return this.db.transaction(async (tx) => {
      const [curriculum] = await tx.select().from(schema.curricula)
        .where(and(eq(schema.curricula.id, dto.curriculumId), isNull(schema.curricula.deletedAt))).limit(1);
      if (!curriculum) throw new NotFoundException('Curriculum not found');
      const [row] = await tx.insert(schema.curriculumVersions)
        .values({ ...dto, createdBy, updatedBy: createdBy }).returning();
      return row;
    });
  }

  /**
   * Publication is a distinct governed event (Phase 3's versioning policy) —
   * once published, the version is treated as historically controlled and
   * should not be mutated for students already assigned to it.
   */
  async publish(id: string, publishedBy: string) {
    return this.db.transaction(async (tx) => {
      const existing = await lockCurriculumVersion(tx, id);
      if (existing.status === 'published') return existing;
      if (!['draft', 'approved'].includes(existing.status)) {
        throw new BadRequestException('Only draft or approved curriculum versions can be published');
      }
      const [row] = await tx.update(schema.curriculumVersions)
        .set({ status: 'published', updatedBy: publishedBy, updatedAt: new Date() })
        .where(eq(schema.curriculumVersions.id, id)).returning();

      await this.audit.record({
        action: 'curriculum.version.published',
        targetType: 'curriculum_version',
        targetId: row.id,
        actorId: publishedBy,
        previousState: { status: existing.status },
        newState: {
          status: row.status,
          curriculumId: row.curriculumId,
          effectiveStartDate: row.effectiveStartDate,
          effectiveEndDate: row.effectiveEndDate,
        },
      }, tx);
      return row;
    });
  }
}
