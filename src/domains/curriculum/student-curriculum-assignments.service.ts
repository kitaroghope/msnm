import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CurriculumContract, CurriculumRequirementSummary, CourseUnitSummary } from './contracts/curriculum.contract';
import { AssignStudentCurriculumDto } from './dto/curriculum.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class StudentCurriculumAssignmentsService implements CurriculumContract {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async getCourseUnitSummary(courseUnitId: string): Promise<CourseUnitSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.courseUnits.id,
        code: schema.courseUnits.code,
        title: schema.courseUnits.title,
        creditUnits: schema.courseUnits.creditUnits,
        status: schema.courseUnits.status,
      })
      .from(schema.courseUnits)
      .where(eq(schema.courseUnits.id, courseUnitId))
      .limit(1);
    return row ?? null;
  }

  async getCurrentCurriculumVersionId(studentId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ curriculumVersionId: schema.studentCurriculumAssignments.curriculumVersionId })
      .from(schema.studentCurriculumAssignments)
      .where(and(eq(schema.studentCurriculumAssignments.studentId, studentId), eq(schema.studentCurriculumAssignments.isCurrent, true)))
      .limit(1);
    return row?.curriculumVersionId ?? null;
  }

  async getRequiredCourseUnits(curriculumVersionId: string): Promise<CurriculumRequirementSummary[]> {
    const rows = await this.db
      .select({
        requirementId: schema.curriculumRequirements.id,
        categoryCode: schema.requirementCategories.code,
        courseUnitId: schema.curriculumRequirementUnits.courseUnitId,
        isMandatory: schema.curriculumRequirementUnits.isMandatory,
      })
      .from(schema.curriculumRequirements)
      .innerJoin(schema.requirementCategories, eq(schema.requirementCategories.id, schema.curriculumRequirements.requirementCategoryId))
      .innerJoin(schema.curriculumRequirementUnits, eq(schema.curriculumRequirementUnits.curriculumRequirementId, schema.curriculumRequirements.id))
      .where(eq(schema.curriculumRequirements.curriculumVersionId, curriculumVersionId));
    return rows;
  }

  /**
   * Phase 3 rule: one current curriculum assignment per active program
   * enrollment. A new assignment supersedes the prior one (isCurrent flips)
   * rather than overwriting it — the student's earlier obligation history
   * stays intact for transcript/audit purposes.
   */
  async assign(dto: AssignStudentCurriculumDto, createdBy: string) {
    const [version] = await this.db
      .select()
      .from(schema.curriculumVersions)
      .where(eq(schema.curriculumVersions.id, dto.curriculumVersionId))
      .limit(1);
    if (!version) throw new NotFoundException('Curriculum version not found');
    if (version.status !== 'published') {
      throw new BadRequestException('Students can only be assigned to a published curriculum version');
    }

    return this.db.transaction(async (tx) => {
      await tx
        .update(schema.studentCurriculumAssignments)
        .set({ isCurrent: false, updatedBy: createdBy })
        .where(
          and(
            eq(schema.studentCurriculumAssignments.programEnrollmentId, dto.programEnrollmentId),
            eq(schema.studentCurriculumAssignments.isCurrent, true),
          ),
        );

      const [row] = await tx
        .insert(schema.studentCurriculumAssignments)
        .values({
          studentId: dto.studentId,
          programEnrollmentId: dto.programEnrollmentId,
          curriculumVersionId: dto.curriculumVersionId,
          assignmentReason: dto.assignmentReason,
          status: 'active',
          isCurrent: true,
          createdBy,
          updatedBy: createdBy,
        })
        .returning();

      return row;
    });
  }
}
