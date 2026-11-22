import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import { AuditService } from '../../platform/audit/audit.service';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CurriculumContract, CurriculumRequirementSummary, CourseUnitSummary, PrerequisiteRule } from './contracts/curriculum.contract';
import { AssignStudentCurriculumDto } from './dto/curriculum.dto';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class StudentCurriculumAssignmentsService implements CurriculumContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
  ) {}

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

  async getPrerequisitesFor(courseUnitId: string): Promise<PrerequisiteRule[]> {
    const rows = await this.db
      .select({
        courseUnitId: schema.courseUnitPrerequisites.courseUnitId,
        prerequisiteCourseUnitId: schema.courseUnitPrerequisites.prerequisiteCourseUnitId,
        prerequisiteCode: schema.courseUnits.code,
        prerequisiteTitle: schema.courseUnits.title,
        prerequisiteType: schema.courseUnitPrerequisites.prerequisiteType,
        minimumGrade: schema.courseUnitPrerequisites.minimumGrade,
        isMandatory: schema.courseUnitPrerequisites.isMandatory,
      })
      .from(schema.courseUnitPrerequisites)
      .innerJoin(
        schema.courseUnits,
        eq(schema.courseUnits.id, schema.courseUnitPrerequisites.prerequisiteCourseUnitId),
      )
      .where(eq(schema.courseUnitPrerequisites.courseUnitId, courseUnitId));
    return rows as PrerequisiteRule[];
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

    const student = await this.identity.getStudentSummary(dto.studentId);
    if (!student) throw new NotFoundException('Student not found');

    // The enrollment is a cross-domain id: confirm it exists and belongs to
    // this student, so a curriculum cannot be attached to someone else's record.
    const enrollment = await this.academicLifecycle.getProgramEnrollmentSummary(dto.programEnrollmentId);
    if (!enrollment) throw new NotFoundException('Program enrollment not found');
    if (enrollment.studentId !== dto.studentId) {
      throw new BadRequestException('Program enrollment does not belong to this student');
    }

    return this.db.transaction(async (tx) => {
      const [previous] = await tx
        .select()
        .from(schema.studentCurriculumAssignments)
        .where(
          and(
            eq(schema.studentCurriculumAssignments.programEnrollmentId, dto.programEnrollmentId),
            eq(schema.studentCurriculumAssignments.isCurrent, true),
          ),
        )
        .limit(1);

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

      // A curriculum transition is a governance event: the superseded version
      // must stay explainable, not just silently flipped to isCurrent = false.
      await this.audit.record(
        {
          action: 'curriculum.assignment.transitioned',
          targetType: 'student_curriculum_assignment',
          targetId: row.id,
          actorId: createdBy,
          previousState: previous
            ? {
                assignmentId: previous.id,
                curriculumVersionId: previous.curriculumVersionId,
                isCurrent: previous.isCurrent,
              }
            : { assignmentExisted: false },
          newState: {
            studentId: row.studentId,
            programEnrollmentId: row.programEnrollmentId,
            curriculumVersionId: row.curriculumVersionId,
            isCurrent: row.isCurrent,
          },
          reason: dto.assignmentReason,
        },
        tx,
      );

      return row;
    });
  }
}
