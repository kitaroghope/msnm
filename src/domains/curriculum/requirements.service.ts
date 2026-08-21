import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateRequirementCategoryDto, CreateCurriculumRequirementDto, AddCurriculumRequirementUnitDto } from './dto/curriculum.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class RequirementsService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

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
    const [version] = await this.db
      .select()
      .from(schema.curriculumVersions)
      .where(eq(schema.curriculumVersions.id, dto.curriculumVersionId))
      .limit(1);
    if (!version) throw new NotFoundException('Curriculum version not found');

    const [category] = await this.db
      .select()
      .from(schema.requirementCategories)
      .where(eq(schema.requirementCategories.id, dto.requirementCategoryId))
      .limit(1);
    if (!category) throw new NotFoundException('Requirement category not found');

    const [row] = await this.db
      .insert(schema.curriculumRequirements)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();
    return row;
  }

  listRequirementUnits(curriculumRequirementId: string) {
    return this.db
      .select()
      .from(schema.curriculumRequirementUnits)
      .where(eq(schema.curriculumRequirementUnits.curriculumRequirementId, curriculumRequirementId));
  }

  async addRequirementUnit(dto: AddCurriculumRequirementUnitDto) {
    const [requirement] = await this.db
      .select()
      .from(schema.curriculumRequirements)
      .where(eq(schema.curriculumRequirements.id, dto.curriculumRequirementId))
      .limit(1);
    if (!requirement) throw new NotFoundException('Curriculum requirement not found');

    const [courseUnit] = await this.db.select().from(schema.courseUnits).where(eq(schema.courseUnits.id, dto.courseUnitId)).limit(1);
    if (!courseUnit) throw new NotFoundException('Course unit not found');

    const [row] = await this.db.insert(schema.curriculumRequirementUnits).values(dto).returning();
    return row;
  }
}
