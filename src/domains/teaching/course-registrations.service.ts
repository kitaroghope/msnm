import { Injectable, Inject, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  ACADEMIC_LIFECYCLE_CONTRACT,
  AcademicLifecycleContract,
} from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { CURRICULUM_CONTRACT, CurriculumContract } from '../curriculum/contracts/curriculum.contract';
import { CreateCourseRegistrationDto } from './dto/teaching.dto';
import { AuditService } from '../../platform/audit/audit.service';
import { APPROVAL_CONTRACT, ApprovalContract } from '../../platform/approval/contracts/approval.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class CourseRegistrationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
    @Inject(CURRICULUM_CONTRACT) private readonly curriculum: CurriculumContract,
    private readonly audit: AuditService,
    @Inject(APPROVAL_CONTRACT) private readonly approvals: ApprovalContract,
  ) {}

  list() {
    return this.db.select().from(schema.courseRegistrations);
  }

  /**
   * Preconditions from Phase 4: valid, active semester registration for the
   * same student, valid course unit, and no duplicate active registration
   * for the same course in the same semester. On success, also creates the
   * first CourseAttempt — deterministic attempt numbering per student+course.
   */
  async register(dto: CreateCourseRegistrationDto, registeredBy: string) {
    const semReg = await this.academicLifecycle.getSemesterRegistrationSummary(dto.semesterRegistrationId);
    if (!semReg) throw new NotFoundException('Semester registration not found');
    if (semReg.studentId !== dto.studentId)
      throw new BadRequestException('Semester registration does not belong to this student');
    if (semReg.status !== 'approved')
      throw new BadRequestException('Semester registration must be approved before course registration');

    const courseUnit = await this.curriculum.getCourseUnitSummary(dto.courseUnitId);
    if (!courseUnit) throw new NotFoundException('Course unit not found');

    const existing = await this.db
      .select({ id: schema.courseRegistrations.id })
      .from(schema.courseRegistrations)
      .where(
        and(
          eq(schema.courseRegistrations.studentId, dto.studentId),
          eq(schema.courseRegistrations.semesterRegistrationId, dto.semesterRegistrationId),
          eq(schema.courseRegistrations.courseUnitId, dto.courseUnitId),
        ),
      )
      .limit(1);
    if (existing.length > 0)
      throw new BadRequestException('Student already has a registration for this course in this semester');

    // Phase 1's `Prerequisite` rule: a student may not attempt a unit whose
    // prerequisites they have not passed. Co-requisites are taken alongside,
    // so they do not block registration.
    const prerequisites = await this.curriculum.getPrerequisitesFor(dto.courseUnitId);
    const blocking = prerequisites.filter((p) => p.prerequisiteType === 'prerequisite' && p.isMandatory);
    if (blocking.length > 0) {
      const attempts = await this.db
        .select({
          courseUnitId: schema.courseAttempts.courseUnitId,
          attemptStatus: schema.courseAttempts.attemptStatus,
        })
        .from(schema.courseAttempts)
        .where(eq(schema.courseAttempts.studentId, dto.studentId));
      const passedUnits = new Set(attempts.filter((a) => a.attemptStatus === 'passed').map((a) => a.courseUnitId));
      const unmet = blocking.filter((p) => !passedUnits.has(p.prerequisiteCourseUnitId));
      if (unmet.length > 0) {
        throw new BadRequestException(
          `Prerequisites not satisfied for ${courseUnit.code}: ${unmet.map((p) => p.prerequisiteCode).join(', ')}`,
        );
      }
    }

    try {
      return await this.db.transaction(async (tx) => {
        const [registration] = await tx
          .insert(schema.courseRegistrations)
          .values({
            studentId: dto.studentId,
            semesterRegistrationId: dto.semesterRegistrationId,
            programEnrollmentId: dto.programEnrollmentId,
            courseUnitId: dto.courseUnitId,
            courseOfferingId: dto.courseOfferingId,
            registrationType: dto.registrationType ?? 'normal',
            createdBy: registeredBy,
            updatedBy: registeredBy,
          })
          .returning();

        const priorAttempts = await tx
          .select({ attemptNumber: schema.courseAttempts.attemptNumber })
          .from(schema.courseAttempts)
          .where(
            and(
              eq(schema.courseAttempts.studentId, dto.studentId),
              eq(schema.courseAttempts.courseUnitId, dto.courseUnitId),
            ),
          );
        const nextAttemptNumber =
          priorAttempts.length === 0 ? 1 : Math.max(...priorAttempts.map((a) => a.attemptNumber)) + 1;

        const [attempt] = await tx
          .insert(schema.courseAttempts)
          .values({
            studentId: dto.studentId,
            courseRegistrationId: registration.id,
            courseUnitId: dto.courseUnitId,
            courseOfferingId: dto.courseOfferingId,
            attemptNumber: nextAttemptNumber,
            attemptType:
              nextAttemptNumber === 1
                ? 'first_attempt'
                : dto.registrationType === 'retake'
                  ? 'retake_attempt'
                  : 'repeat_attempt',
            isRepeat: nextAttemptNumber > 1 && dto.registrationType !== 'retake',
            isRetake: dto.registrationType === 'retake',
            createdBy: registeredBy,
            updatedBy: registeredBy,
          })
          .returning();

        await this.audit.record(
          {
            action: 'teaching.registration.created',
            targetType: 'course_registration',
            targetId: registration.id,
            newState: {
              studentId: dto.studentId,
              courseUnitId: dto.courseUnitId,
              semesterRegistrationId: dto.semesterRegistrationId,
              courseOfferingId: dto.courseOfferingId ?? null,
              registrationType: dto.registrationType ?? 'normal',
              attemptNumber: nextAttemptNumber,
            },
          },
          tx,
        );

        return { registration, attempt };
      });
    } catch (error) {
      // The unique indexes on (semester_registration, unit) and on
      // (student, unit, attempt number) are what actually stop a duplicate —
      // the guard above can be passed by two concurrent requests. Report the
      // collision as the same 409 a sequential duplicate gets, and let the
      // rollback undo the registration the loser half-created.
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('Student is already registered for this course in this semester');
      }
      throw error;
    }
  }

  async approve(id: string, approvedBy: string) {
    const [existing] = await this.db
      .select()
      .from(schema.courseRegistrations)
      .where(eq(schema.courseRegistrations.id, id))
      .limit(1);
    if (!existing) throw new NotFoundException('Course registration not found');

    const [row] = await this.db
      .update(schema.courseRegistrations)
      .set({ approvalStatus: 'approved', approvedBy, approvedAt: new Date(), updatedBy: approvedBy })
      .where(eq(schema.courseRegistrations.id, id))
      .returning();
    if (!row) throw new NotFoundException('Course registration not found');

    await this.approvals.decide({
      targetType: 'course_registration',
      targetId: row.id,
      decision: 'approved',
      decidedBy: approvedBy,
    });

    await this.audit.record({
      action: 'teaching.registration.approved',
      targetType: 'course_registration',
      targetId: row.id,
      previousState: { approvalStatus: existing.approvalStatus },
      newState: { approvalStatus: row.approvalStatus, studentId: row.studentId, courseUnitId: row.courseUnitId },
    });
    return row;
  }
}
