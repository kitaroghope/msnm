import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AcademicLifecycleContract, SemesterRegistrationStatus, SemesterRegistrationSummary, SemesterSummary } from './contracts/academic-lifecycle.contract';
import { CreateProgramEnrollmentDto, CreateSemesterRegistrationDto } from './dto/academic-lifecycle.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class EnrollmentsService implements AcademicLifecycleContract {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async getSemesterRegistrationSummary(id: string): Promise<SemesterRegistrationSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.semesterRegistrations.id,
        studentId: schema.semesterRegistrations.studentId,
        programEnrollmentId: schema.semesterRegistrations.programEnrollmentId,
        semesterId: schema.semesterRegistrations.semesterId,
        status: schema.semesterRegistrations.status,
      })
      .from(schema.semesterRegistrations)
      .where(eq(schema.semesterRegistrations.id, id))
      .limit(1);
    return row ?? null;
  }

  async getSemesterSummary(id: string): Promise<SemesterSummary | null> {
    const [row] = await this.db
      .select({ id: schema.semesters.id, code: schema.semesters.code, status: schema.semesters.status })
      .from(schema.semesters)
      .where(eq(schema.semesters.id, id))
      .limit(1);
    return row ?? null;
  }

  async getCurrentProgramEnrollment(studentId: string) {
    const [row] = await this.db
      .select({ id: schema.programEnrollments.id, programId: schema.programEnrollments.programId, status: schema.programEnrollments.status })
      .from(schema.programEnrollments)
      .where(and(eq(schema.programEnrollments.studentId, studentId), eq(schema.programEnrollments.isCurrent, true)))
      .limit(1);
    return row ?? null;
  }

  async isStudentActiveInSemester(studentId: string, semesterId: string): Promise<SemesterRegistrationStatus | null> {
    const [row] = await this.db
      .select()
      .from(schema.semesterRegistrations)
      .where(and(eq(schema.semesterRegistrations.studentId, studentId), eq(schema.semesterRegistrations.semesterId, semesterId)))
      .limit(1);
    if (!row) return null;
    return {
      isRegistered: row.status === 'approved' || row.status === 'completed',
      status: row.status,
      financialClearanceStatus: row.financialClearanceStatus,
      academicClearanceStatus: row.academicClearanceStatus,
    };
  }

  /**
   * Phase 2 rule: only one active current program enrollment per student.
   * A new enrollment un-marks the prior one as current rather than deleting
   * it — history is preserved.
   */
  async createProgramEnrollment(dto: CreateProgramEnrollmentDto, createdBy: string) {
    const [program] = await this.db.select().from(schema.programs).where(eq(schema.programs.id, dto.programId)).limit(1);
    if (!program) throw new NotFoundException('Program not found');

    return this.db.transaction(async (tx) => {
      await tx
        .update(schema.programEnrollments)
        .set({ isCurrent: false, updatedBy: createdBy })
        .where(and(eq(schema.programEnrollments.studentId, dto.studentId), eq(schema.programEnrollments.isCurrent, true)));

      const [row] = await tx
        .insert(schema.programEnrollments)
        .values({
          studentId: dto.studentId,
          programId: dto.programId,
          admissionSemesterId: dto.admissionSemesterId,
          startDate: dto.startDate,
          entryMode: dto.entryMode,
          status: 'active',
          isCurrent: true,
          createdBy,
          updatedBy: createdBy,
        })
        .returning();

      return row;
    });
  }

  /**
   * Phase 2 rule: at most one active semester registration per student per
   * semester per program enrollment.
   */
  async createSemesterRegistration(dto: CreateSemesterRegistrationDto, registeredBy: string) {
    const [enrollment] = await this.db
      .select()
      .from(schema.programEnrollments)
      .where(eq(schema.programEnrollments.id, dto.programEnrollmentId))
      .limit(1);
    if (!enrollment) throw new NotFoundException('Program enrollment not found');
    if (enrollment.studentId !== dto.studentId) throw new BadRequestException('Program enrollment does not belong to this student');

    const [semester] = await this.db.select().from(schema.semesters).where(eq(schema.semesters.id, dto.semesterId)).limit(1);
    if (!semester) throw new NotFoundException('Semester not found');

    const [existing] = await this.db
      .select()
      .from(schema.semesterRegistrations)
      .where(
        and(
          eq(schema.semesterRegistrations.studentId, dto.studentId),
          eq(schema.semesterRegistrations.semesterId, dto.semesterId),
          eq(schema.semesterRegistrations.programEnrollmentId, dto.programEnrollmentId),
        ),
      )
      .limit(1);
    if (existing) throw new BadRequestException('Student already has a registration for this semester under this enrollment');

    const [row] = await this.db
      .insert(schema.semesterRegistrations)
      .values({
        studentId: dto.studentId,
        programEnrollmentId: dto.programEnrollmentId,
        semesterId: dto.semesterId,
        status: 'pending_approval',
        registeredBy,
        createdBy: registeredBy,
        updatedBy: registeredBy,
      })
      .returning();

    return row;
  }

  async approveSemesterRegistration(id: string, approvedBy: string) {
    const [row] = await this.db
      .update(schema.semesterRegistrations)
      .set({ status: 'approved', approvalStatus: 'approved', approvedBy, approvalDate: new Date(), updatedBy: approvedBy })
      .where(eq(schema.semesterRegistrations.id, id))
      .returning();
    if (!row) throw new NotFoundException('Semester registration not found');
    return row;
  }
}
