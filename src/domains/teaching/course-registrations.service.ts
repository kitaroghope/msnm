import { Injectable, Inject, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  ACADEMIC_LIFECYCLE_CONTRACT,
  AcademicLifecycleContract,
  SemesterRegistrationSummary,
} from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { CURRICULUM_CONTRACT, CurriculumContract, StudyPeriod } from '../curriculum/contracts/curriculum.contract';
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

  private async availableOffering(id: string, semesterId: string) {
    const { courseOfferings } = schema;
    const [offering] = await this.db.select().from(courseOfferings)
      .where(and(eq(courseOfferings.id, id), isNull(courseOfferings.deletedAt))).limit(1);
    if (!offering) throw new NotFoundException('Course offering not found');
    if (offering.status !== 'active' || offering.semesterId !== semesterId) {
      throw new BadRequestException('Choose an active offering from the registered semester');
    }
    return offering;
  }

  private requireStudyPeriod({ studyYear, studySemester }: SemesterRegistrationSummary): StudyPeriod {
    if (studyYear == null || studySemester == null) {
      throw new BadRequestException('Record the study year and semester in Student enrollment before choosing courses');
    }
    return { studyYear, studySemester };
  }

  private async plannedUnitIds(studentId: string, programEnrollmentId: string, period?: StudyPeriod) {
    const current = await this.academicLifecycle.getCurrentProgramEnrollment(studentId);
    if (!current || current.status !== 'active' || current.id !== programEnrollmentId) {
      throw new BadRequestException('Use a semester registration under the current programme enrollment');
    }
    const versionId = await this.curriculum.getCurrentCurriculumVersionId(studentId);
    if (!versionId) throw new BadRequestException('Assign a published curriculum before registering this class');
    const units = await this.curriculum.getRequiredCourseUnits(versionId, period);
    return { programId: current.programId, unitIds: new Set(units.map(unit => unit.courseUnitId)) };
  }

  async listEligibleUnits(offeringId: string, semesterRegistrationId: string, includeOtherPeriods = false) {
    const semester = await this.academicLifecycle.getSemesterRegistrationSummary(semesterRegistrationId);
    if (!semester) throw new NotFoundException('Semester registration not found');
    if (semester.status !== 'approved') throw new BadRequestException('Approve semester registration first');
    const offering = await this.availableOffering(offeringId, semester.semesterId);
    const period = this.requireStudyPeriod(semester);
    const { programId, unitIds } = await this.plannedUnitIds(
      semester.studentId, semester.programEnrollmentId, includeOtherPeriods ? undefined : period,
    );
    if (offering.programId && programId !== offering.programId) return [];
    const delivery = await this.curriculum.listSharedCourseUnitIds(offering.courseUnitId);
    const units = await Promise.all(delivery.filter(id => unitIds.has(id)).map(id => this.curriculum.getCourseUnitSummary(id)));
    return units.filter(unit => unit?.status === 'active');
  }

  /**
   * Preconditions from Phase 4: valid, active semester registration for the
   * same student, valid course unit, and no duplicate active registration
   * for the same course in the same semester. On success, also creates the
   * first CourseAttempt — deterministic attempt numbering per student+course.
   */
  async register(dto: CreateCourseRegistrationDto, registeredBy: string) {
    await this.validateRegistration(dto);
    return this.db.transaction(tx => this.insertRegistration(dto, registeredBy, tx), { isolationLevel: 'read committed' });
  }

  async validateRegistration(dto: CreateCourseRegistrationDto, approvedException = false) {
    const semReg = await this.academicLifecycle.getSemesterRegistrationSummary(dto.semesterRegistrationId);
    if (!semReg) throw new NotFoundException('Semester registration not found');
    if (semReg.studentId !== dto.studentId)
      throw new BadRequestException('Semester registration does not belong to this student');
    if (semReg.programEnrollmentId !== dto.programEnrollmentId)
      throw new BadRequestException('Programme enrollment does not match the semester registration');
    if (semReg.status !== 'approved')
      throw new BadRequestException('Semester registration must be approved before course registration');

    const courseUnit = await this.curriculum.getCourseUnitSummary(dto.courseUnitId);
    if (!courseUnit) throw new NotFoundException('Course unit not found');

    const offering = dto.courseOfferingId ? await this.availableOffering(dto.courseOfferingId, semReg.semesterId) : null;
    const normalRegistration = !dto.registrationType || dto.registrationType === 'normal';
    const period = normalRegistration && (offering || semReg.studyYear != null)
      ? this.requireStudyPeriod(semReg) : undefined;
    const plan = period ? await this.plannedUnitIds(dto.studentId, dto.programEnrollmentId, approvedException ? undefined : period) : undefined;
    if (plan && !plan.unitIds.has(dto.courseUnitId)) {
      throw new BadRequestException(approvedException
        ? 'Choose a course from the student’s assigned curriculum'
        : 'This course is outside the student’s registered study period');
    }
    if (plan && courseUnit.status !== 'active') throw new BadRequestException('Choose an active course unit');
    if (offering) {
      if (courseUnit.status !== 'active') throw new BadRequestException('Choose an active course unit');
      if (offering.courseUnitId !== (courseUnit.parentCourseUnitId ?? courseUnit.id)
        && offering.courseUnitId !== courseUnit.id) {
        throw new BadRequestException('Course unit does not belong to this offering');
      }
      const shared = Boolean(courseUnit.parentCourseUnitId)
        || (await this.curriculum.listSharedCourseUnitIds(offering.courseUnitId)).length > 1;
      if (shared) {
        const { programId, unitIds } = plan ?? await this.plannedUnitIds(dto.studentId, dto.programEnrollmentId);
        if (!unitIds.has(dto.courseUnitId) || (offering.programId && offering.programId !== programId)) {
          throw new BadRequestException('Choose the course code in the student’s assigned curriculum');
        }
      } else if (offering.programId) {
        const programId = plan?.programId ?? (await this.academicLifecycle.getProgramEnrollmentSummary(semReg.programEnrollmentId))?.programId;
        if (programId !== offering.programId) {
          throw new BadRequestException('Course offering belongs to a different programme');
        }
      }
    }

    const existing = await this.db
      .select({ id: schema.courseRegistrations.id })
      .from(schema.courseRegistrations)
      .where(
        and(
          eq(schema.courseRegistrations.studentId, dto.studentId),
          eq(schema.courseRegistrations.semesterRegistrationId, dto.semesterRegistrationId),
          eq(schema.courseRegistrations.courseUnitId, dto.courseUnitId),
          eq(schema.courseRegistrations.registrationStatus, 'active'),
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
  }

  async insertRegistration(dto: CreateCourseRegistrationDto, registeredBy: string, tx: Db, approvedBy?: string) {
    try {
      if (dto.courseOfferingId) {
        const { courseRegistrations } = schema;
        // Serialize registration to the shared class across all its course codes.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'teaching:roster:' + dto.courseOfferingId + ':' + dto.studentId}, 0))`);
        const [enrolled] = await tx.select({ id: courseRegistrations.id }).from(courseRegistrations)
          .where(and(eq(courseRegistrations.studentId, dto.studentId),
            eq(courseRegistrations.courseOfferingId, dto.courseOfferingId),
            eq(courseRegistrations.registrationStatus, 'active'))).limit(1);
        if (enrolled) throw new ConflictException('Student is already on this class roster');
      }
      const [registration] = await tx
        .insert(schema.courseRegistrations)
        .values({
          studentId: dto.studentId,
          semesterRegistrationId: dto.semesterRegistrationId,
          programEnrollmentId: dto.programEnrollmentId,
          courseUnitId: dto.courseUnitId,
          courseOfferingId: dto.courseOfferingId,
          registrationType: dto.registrationType ?? 'normal',
          approvalStatus: approvedBy ? 'approved' : 'pending',
          approvedBy,
          approvedAt: approvedBy ? new Date() : undefined,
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
          actorId: registeredBy,
          newState: {
            studentId: dto.studentId,
            courseUnitId: dto.courseUnitId,
            semesterRegistrationId: dto.semesterRegistrationId,
            courseOfferingId: dto.courseOfferingId ?? null,
            registrationType: dto.registrationType ?? 'normal',
            approvalStatus: registration.approvalStatus,
            attemptNumber: nextAttemptNumber,
          },
        },
        tx,
      );

      return { registration, attempt };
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
      .where(and(eq(schema.courseRegistrations.id, id), eq(schema.courseRegistrations.registrationStatus, 'active')))
      .limit(1);
    if (!existing) throw new NotFoundException('Course registration not found');

    const [row] = await this.db
      .update(schema.courseRegistrations)
      .set({ approvalStatus: 'approved', approvedBy, approvedAt: new Date(), updatedBy: approvedBy })
      .where(and(eq(schema.courseRegistrations.id, id), eq(schema.courseRegistrations.registrationStatus, 'active')))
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
