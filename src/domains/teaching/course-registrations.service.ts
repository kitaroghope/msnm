import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { CURRICULUM_CONTRACT, CurriculumContract } from '../curriculum/contracts/curriculum.contract';
import { CreateCourseRegistrationDto } from './dto/teaching.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class CourseRegistrationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
    @Inject(CURRICULUM_CONTRACT) private readonly curriculum: CurriculumContract,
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
    if (semReg.studentId !== dto.studentId) throw new BadRequestException('Semester registration does not belong to this student');
    if (semReg.status !== 'approved') throw new BadRequestException('Semester registration must be approved before course registration');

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
    if (existing.length > 0) throw new BadRequestException('Student already has a registration for this course in this semester');

    return this.db.transaction(async (tx) => {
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
        .where(and(eq(schema.courseAttempts.studentId, dto.studentId), eq(schema.courseAttempts.courseUnitId, dto.courseUnitId)));
      const nextAttemptNumber = priorAttempts.length === 0 ? 1 : Math.max(...priorAttempts.map((a) => a.attemptNumber)) + 1;

      const [attempt] = await tx
        .insert(schema.courseAttempts)
        .values({
          studentId: dto.studentId,
          courseRegistrationId: registration.id,
          courseUnitId: dto.courseUnitId,
          courseOfferingId: dto.courseOfferingId,
          attemptNumber: nextAttemptNumber,
          attemptType: nextAttemptNumber === 1 ? 'first_attempt' : dto.registrationType === 'retake' ? 'retake_attempt' : 'repeat_attempt',
          isRepeat: nextAttemptNumber > 1 && dto.registrationType !== 'retake',
          isRetake: dto.registrationType === 'retake',
          createdBy: registeredBy,
          updatedBy: registeredBy,
        })
        .returning();

      return { registration, attempt };
    });
  }

  async approve(id: string, approvedBy: string) {
    const [row] = await this.db
      .update(schema.courseRegistrations)
      .set({ approvalStatus: 'approved', approvedBy, approvedAt: new Date(), updatedBy: approvedBy })
      .where(eq(schema.courseRegistrations.id, id))
      .returning();
    if (!row) throw new NotFoundException('Course registration not found');
    return row;
  }
}
