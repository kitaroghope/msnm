import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AuditService } from '../../platform/audit/audit.service';

import { CreatePrerequisiteDto } from './dto/curriculum.dto';

type Db = NodePgDatabase<typeof schema>;

/**
 * Phase 1's `Prerequisite` object. Curriculum owns it — it is a rule about the
 * curriculum, not about delivery. Teaching reads it through
 * `CurriculumContract.getPrerequisitesFor` when a student registers.
 *
 * Rules are hard-deleted rather than soft-deleted: they are configuration, and
 * a withdrawn rule should stop applying immediately. The audit row preserves
 * that it existed.
 */
@Injectable()
export class PrerequisitesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  listForCourseUnit(courseUnitId: string) {
    return this.db
      .select()
      .from(schema.courseUnitPrerequisites)
      .where(eq(schema.courseUnitPrerequisites.courseUnitId, courseUnitId));
  }

  async create(dto: CreatePrerequisiteDto, createdBy: string) {
    if (dto.courseUnitId === dto.prerequisiteCourseUnitId) {
      throw new BadRequestException('A course unit cannot be its own prerequisite');
    }

    const [unit] = await this.db
      .select()
      .from(schema.courseUnits)
      .where(eq(schema.courseUnits.id, dto.courseUnitId))
      .limit(1);
    if (!unit) throw new NotFoundException('Course unit not found');

    const [prerequisiteUnit] = await this.db
      .select()
      .from(schema.courseUnits)
      .where(eq(schema.courseUnits.id, dto.prerequisiteCourseUnitId))
      .limit(1);
    if (!prerequisiteUnit) throw new NotFoundException('Prerequisite course unit not found');

    const [existing] = await this.db
      .select()
      .from(schema.courseUnitPrerequisites)
      .where(
        and(
          eq(schema.courseUnitPrerequisites.courseUnitId, dto.courseUnitId),
          eq(schema.courseUnitPrerequisites.prerequisiteCourseUnitId, dto.prerequisiteCourseUnitId),
        ),
      )
      .limit(1);
    if (existing) {
      throw new BadRequestException(`${prerequisiteUnit.code} is already a prerequisite of ${unit.code}`);
    }

    const [row] = await this.db
      .insert(schema.courseUnitPrerequisites)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();

    await this.audit.record({
      action: 'curriculum.prerequisite.created',
      targetType: 'course_unit_prerequisite',
      targetId: row.id,
      newState: {
        courseUnitId: dto.courseUnitId,
        courseUnitCode: unit.code,
        prerequisiteCourseUnitId: dto.prerequisiteCourseUnitId,
        prerequisiteCourseUnitCode: prerequisiteUnit.code,
        prerequisiteType: row.prerequisiteType,
        minimumGrade: row.minimumGrade,
        isMandatory: row.isMandatory,
      },
    });

    return row;
  }

  async remove(id: string, removedBy: string) {
    const [existing] = await this.db
      .select()
      .from(schema.courseUnitPrerequisites)
      .where(eq(schema.courseUnitPrerequisites.id, id))
      .limit(1);
    if (!existing) throw new NotFoundException('Prerequisite not found');

    await this.db.delete(schema.courseUnitPrerequisites).where(eq(schema.courseUnitPrerequisites.id, id));

    await this.audit.record({
      action: 'curriculum.prerequisite.removed',
      targetType: 'course_unit_prerequisite',
      targetId: id,
      actorId: removedBy,
      previousState: {
        courseUnitId: existing.courseUnitId,
        prerequisiteCourseUnitId: existing.prerequisiteCourseUnitId,
        prerequisiteType: existing.prerequisiteType,
        isMandatory: existing.isMandatory,
      },
    });

    return { id };
  }
}
