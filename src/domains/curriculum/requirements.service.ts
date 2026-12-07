import { Injectable, Inject, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateRequirementCategoryDto, CreateCurriculumRequirementDto, AddCurriculumRequirementUnitDto } from './dto/curriculum.dto';
import { AuditService } from '../../platform/audit/audit.service';
import { lockDraftCurriculumVersion } from './curriculum-version-lock';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class RequirementsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  listCategories() {
    return this.db.select().from(schema.requirementCategories);
  }

  createCategory(dto: CreateRequirementCategoryDto) {
    return this.db
      .insert(schema.requirementCategories)
      .values(dto)
      .returning()
      .then(([row]) => row);
  }

  listRequirements(curriculumVersionId: string) {
    return this.db.select().from(schema.curriculumRequirements).where(eq(schema.curriculumRequirements.curriculumVersionId, curriculumVersionId));
  }

  async createRequirement(dto: CreateCurriculumRequirementDto, createdBy: string) {
    if ((dto.selectionRuleType === 'choose_n_units' && !dto.minUnitsRequired)
      || (dto.selectionRuleType === 'choose_n_credits' && !dto.minCreditUnitsRequired)) {
      throw new BadRequestException('Enter the minimum units or credits for this selection rule');
    }
    return this.db.transaction(async (tx) => {
      await lockDraftCurriculumVersion(tx, dto.curriculumVersionId);
      const [category] = await tx.select().from(schema.requirementCategories)
        .where(eq(schema.requirementCategories.id, dto.requirementCategoryId)).limit(1);
      if (!category) throw new NotFoundException('Requirement category not found');

      const [row] = await tx.insert(schema.curriculumRequirements)
        .values({ ...dto, createdBy, updatedBy: createdBy }).returning();
      await this.audit.record({
        action: 'curriculum.requirement.created',
        targetType: 'curriculum_requirement',
        targetId: row.id,
        actorId: createdBy,
        newState: {
          curriculumVersionId: dto.curriculumVersionId,
          requirementCategoryId: dto.requirementCategoryId,
          minUnitsRequired: dto.minUnitsRequired ?? null,
          minCreditUnitsRequired: dto.minCreditUnitsRequired ?? null,
        },
      }, tx);
      return row;
    }, { isolationLevel: 'read committed' });
  }

  listRequirementUnits(curriculumRequirementId: string) {
    return this.db
      .select()
      .from(schema.curriculumRequirementUnits)
      .where(eq(schema.curriculumRequirementUnits.curriculumRequirementId, curriculumRequirementId));
  }

  async addRequirementUnit(dto: AddCurriculumRequirementUnitDto, actorId?: string) {
    if ((dto.studyYear == null) !== (dto.studySemester == null)) {
      throw new BadRequestException('Enter both the study year and semester');
    }
    return this.db.transaction(async (tx) => {
      const [requirement] = await tx.select().from(schema.curriculumRequirements)
        .where(eq(schema.curriculumRequirements.id, dto.curriculumRequirementId)).limit(1);
      if (!requirement) throw new NotFoundException('Curriculum requirement not found');
      await lockDraftCurriculumVersion(tx, requirement.curriculumVersionId);

      const [courseUnit] = await tx.select().from(schema.courseUnits)
        .where(and(eq(schema.courseUnits.id, dto.courseUnitId), isNull(schema.courseUnits.deletedAt))).limit(1);
      if (!courseUnit) throw new NotFoundException('Course unit not found');
      const [duplicate] = await tx.select({ id: schema.curriculumRequirementUnits.id })
        .from(schema.curriculumRequirementUnits).where(and(
          eq(schema.curriculumRequirementUnits.curriculumRequirementId, dto.curriculumRequirementId),
          eq(schema.curriculumRequirementUnits.courseUnitId, dto.courseUnitId),
        )).limit(1);
      if (duplicate) throw new ConflictException('This course unit is already linked to the requirement');

      const [row] = await tx.insert(schema.curriculumRequirementUnits).values(dto).returning();
      await this.audit.record({
        action: 'curriculum.requirement_unit.added',
        targetType: 'curriculum_requirement_unit',
        targetId: row.id,
        actorId,
        newState: {
          curriculumRequirementId: dto.curriculumRequirementId,
          courseUnitId: dto.courseUnitId,
          isMandatory: dto.isMandatory ?? null,
          minimumGrade: dto.minimumGrade ?? null,
          studyYear: row.studyYear,
          studySemester: row.studySemester,
        },
      }, tx);
      return row;
    }, { isolationLevel: 'read committed' });
  }

  async getStudyPlan(versionId: string) {
    const { curriculumVersions, curriculumRequirements, curriculumRequirementUnits, courseUnits, requirementCategories } = schema;
    const [version] = await this.db.select().from(curriculumVersions)
      .where(and(eq(curriculumVersions.id, versionId), isNull(curriculumVersions.deletedAt))).limit(1);
    if (!version) throw new NotFoundException('Curriculum version not found');
    const units = await this.db.select({
      id: curriculumRequirementUnits.id,
      studyYear: curriculumRequirementUnits.studyYear,
      studySemester: curriculumRequirementUnits.studySemester,
      isMandatory: curriculumRequirementUnits.isMandatory,
      category: requirementCategories.name,
      requirement: curriculumRequirements.name,
      code: courseUnits.code,
      title: courseUnits.title,
      creditUnits: courseUnits.creditUnits,
      parentCourseUnitId: courseUnits.parentCourseUnitId,
    }).from(curriculumRequirementUnits)
      .innerJoin(curriculumRequirements, eq(curriculumRequirements.id, curriculumRequirementUnits.curriculumRequirementId))
      .innerJoin(requirementCategories, eq(requirementCategories.id, curriculumRequirements.requirementCategoryId))
      .innerJoin(courseUnits, eq(courseUnits.id, curriculumRequirementUnits.courseUnitId))
      .where(and(eq(curriculumRequirements.curriculumVersionId, versionId),
        eq(curriculumRequirements.status, 'active'), eq(curriculumRequirementUnits.status, 'active')))
      .orderBy(curriculumRequirementUnits.studyYear, curriculumRequirementUnits.studySemester, courseUnits.code);
    return { version, units };
  }
}
