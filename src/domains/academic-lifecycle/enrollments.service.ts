import { Injectable, Inject, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AcademicLifecycleContract, ProgramEnrollmentSummary, SemesterRegistrationStatus, SemesterRegistrationSummary, SemesterSummary } from './contracts/academic-lifecycle.contract';
import { CreateProgramEnrollmentDto, CreateSemesterRegistrationDto, SetSemesterStudyPeriodDto } from './dto/academic-lifecycle.dto';
import { AuditService } from '../../platform/audit/audit.service';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';
import { APPROVAL_CONTRACT, ApprovalContract } from '../../platform/approval/contracts/approval.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class EnrollmentsService implements AcademicLifecycleContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
    @Inject(APPROVAL_CONTRACT) private readonly approvals: ApprovalContract,
  ) {}

  async listAdmissionPrograms() {
    return this.db.select({ id: schema.programs.id, code: schema.programs.code, name: schema.programs.name })
      .from(schema.programs)
      .where(and(eq(schema.programs.status, 'active'), isNull(schema.programs.deletedAt)))
      .orderBy(schema.programs.name);
  }

  async getProgramSummary(id: string) {
    const [row] = await this.db.select({ id: schema.programs.id, code: schema.programs.code, name: schema.programs.name })
      .from(schema.programs).where(and(eq(schema.programs.id, id), isNull(schema.programs.deletedAt))).limit(1);
    return row ?? null;
  }

  async getStudentEnrollment(studentNumber: unknown) {
    if (typeof studentNumber !== 'string' || !studentNumber.trim() || studentNumber.trim().length > 40) {
      throw new BadRequestException('Enter a valid student number');
    }
    const student = await this.identity.findStudentByNumber(studentNumber.trim());
    if (!student) throw new NotFoundException('Student not found');
    const { programEnrollments, semesterRegistrations, programs, semesters } = schema;
    const [enrollments, registrations] = await Promise.all([
      this.db.select({
        id: programEnrollments.id, programId: programEnrollments.programId, programName: programs.name,
        status: programEnrollments.status, isCurrent: programEnrollments.isCurrent,
      }).from(programEnrollments).innerJoin(programs, eq(programEnrollments.programId, programs.id))
        .where(eq(programEnrollments.studentId, student.id)).orderBy(desc(programEnrollments.createdAt)),
      this.db.select({
        id: semesterRegistrations.id, programEnrollmentId: semesterRegistrations.programEnrollmentId,
        semesterId: semesters.id, semesterName: semesters.name, status: semesterRegistrations.status,
        studyYear: semesterRegistrations.studyYear, studySemester: semesterRegistrations.studySemester,
      }).from(semesterRegistrations).innerJoin(semesters, eq(semesterRegistrations.semesterId, semesters.id))
        .where(and(eq(semesterRegistrations.studentId, student.id), isNull(semesterRegistrations.deletedAt)))
        .orderBy(desc(semesterRegistrations.createdAt)),
    ]);
    return { student, enrollments, registrations };
  }

  async isProgramAvailableForAdmission(programId: string, tx: unknown): Promise<boolean> {
    const [program] = await (tx as Db).select({ id: schema.programs.id })
      .from(schema.programs)
      .where(and(eq(schema.programs.id, programId), eq(schema.programs.status, 'active'), isNull(schema.programs.deletedAt)))
      .limit(1)
      .for('share');
    return !!program;
  }

  async getSemesterRegistrationSummary(id: string): Promise<SemesterRegistrationSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.semesterRegistrations.id,
        studentId: schema.semesterRegistrations.studentId,
        programEnrollmentId: schema.semesterRegistrations.programEnrollmentId,
        semesterId: schema.semesterRegistrations.semesterId,
        studyYear: schema.semesterRegistrations.studyYear,
        studySemester: schema.semesterRegistrations.studySemester,
        status: schema.semesterRegistrations.status,
      })
      .from(schema.semesterRegistrations)
      .where(and(eq(schema.semesterRegistrations.id, id), isNull(schema.semesterRegistrations.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async getSemesterSummary(id: string): Promise<SemesterSummary | null> {
    const [row] = await this.db
      .select({ id: schema.semesters.id, code: schema.semesters.code, status: schema.semesters.status,
        startDate: schema.semesters.startDate, endDate: schema.semesters.endDate })
      .from(schema.semesters)
      .where(and(eq(schema.semesters.id, id), isNull(schema.semesters.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async getSemesterFeeScope(registrationId: string) {
    const [scope] = await this.db
      .select({
        programId: schema.programEnrollments.programId,
        academicYearId: schema.semesters.academicYearId,
        studyLevel: schema.programs.studyLevel,
      })
      .from(schema.semesterRegistrations)
      .innerJoin(schema.programEnrollments, eq(schema.programEnrollments.id, schema.semesterRegistrations.programEnrollmentId))
      .innerJoin(schema.programs, eq(schema.programs.id, schema.programEnrollments.programId))
      .innerJoin(schema.semesters, eq(schema.semesters.id, schema.semesterRegistrations.semesterId))
      .where(eq(schema.semesterRegistrations.id, registrationId))
      .limit(1);
    return scope ?? null;
  }

  async getProgramEnrollmentSummary(enrollmentId: string): Promise<ProgramEnrollmentSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.programEnrollments.id,
        studentId: schema.programEnrollments.studentId,
        programId: schema.programEnrollments.programId,
        status: schema.programEnrollments.status,
        isCurrent: schema.programEnrollments.isCurrent,
      })
      .from(schema.programEnrollments)
      .where(eq(schema.programEnrollments.id, enrollmentId))
      .limit(1);
    if (!row) return null;
    return row;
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

    // The student id arrives from a client; it must resolve to a real student
    // before it becomes a program enrollment.
    const student = await this.identity.getStudentSummary(dto.studentId);
    if (!student) throw new NotFoundException('Student not found');

    return this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'academic:enrollment:' + dto.studentId}, 0))`);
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

      await this.audit.record(
        {
          action: 'academic.enrollment.created',
          targetType: 'program_enrollment',
          targetId: row.id,
          newState: {
            studentId: dto.studentId,
            programId: dto.programId,
            status: row.status,
            isCurrent: true,
          },
        },
        tx,
      );

      return row;
    });
  }

  /**
   * Phase 2 rule: at most one active semester registration per student per
   * semester per program enrollment.
   */
  async createSemesterRegistration(dto: CreateSemesterRegistrationDto, registeredBy: string) {
    if ((dto.studyYear == null) !== (dto.studySemester == null)) {
      throw new BadRequestException('Enter both the study year and the study semester');
    }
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

    let row: typeof schema.semesterRegistrations.$inferSelect;
    try {
      [row] = await this.db
        .insert(schema.semesterRegistrations)
        .values({
          studentId: dto.studentId,
          programEnrollmentId: dto.programEnrollmentId,
          semesterId: dto.semesterId,
          studyYear: dto.studyYear,
          studySemester: dto.studySemester,
          status: 'pending_approval',
          registeredBy,
          createdBy: registeredBy,
          updatedBy: registeredBy,
        })
        .returning();
    } catch (error) {
      // The partial unique index on (student, semester, enrollment) is what
      // actually stops a duplicate; the check above can be passed by two
      // concurrent requests. Report the collision as the same 400 a sequential
      // duplicate gets rather than leaking a database error as a 500.
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('Student already has a registration for this semester under this enrollment');
      }
      throw error;
    }

    await this.audit.record({
      action: 'academic.semester_registration.created',
      targetType: 'semester_registration',
      targetId: row.id,
      actorId: registeredBy,
      newState: {
        studentId: dto.studentId,
        semesterId: dto.semesterId,
        programEnrollmentId: dto.programEnrollmentId,
        studyYear: row.studyYear,
        studySemester: row.studySemester,
        status: row.status,
      },
    });
    return row;
  }

  async setSemesterStudyPeriod(id: string, period: SetSemesterStudyPeriodDto, actorId: string) {
    const { semesterRegistrations: registrations } = schema;
    return this.db.transaction(async tx => {
      const [row] = await tx.update(registrations)
        .set({ ...period, updatedAt: new Date(), updatedBy: actorId })
        .where(and(eq(registrations.id, id), isNull(registrations.deletedAt),
          isNull(registrations.studyYear), isNull(registrations.studySemester),
          inArray(registrations.status, ['draft', 'pending_approval', 'approved'])))
        .returning();
      if (!row) {
        const [existing] = await tx.select({ id: registrations.id }).from(registrations)
          .where(and(eq(registrations.id, id), isNull(registrations.deletedAt))).limit(1);
        if (!existing) throw new NotFoundException('Semester registration not found');
        throw new ConflictException('The study period can only be recorded on an open registration without a study period');
      }
      await this.audit.record({
        action: 'academic.semester_registration.study_period_recorded',
        targetType: 'semester_registration',
        targetId: id,
        actorId,
        previousState: { studyYear: null, studySemester: null },
        newState: { studyYear: period.studyYear, studySemester: period.studySemester },
      }, tx);
      return row;
    });
  }

  async approveSemesterRegistration(id: string, approvedBy: string) {
    const [existing] = await this.db
      .select()
      .from(schema.semesterRegistrations)
      .where(eq(schema.semesterRegistrations.id, id))
      .limit(1);
    if (!existing) throw new NotFoundException('Semester registration not found');

    const [row] = await this.db
      .update(schema.semesterRegistrations)
      .set({ status: 'approved', approvalStatus: 'approved', approvedBy, approvedAt: new Date(), updatedBy: approvedBy })
      .where(eq(schema.semesterRegistrations.id, id))
      .returning();
    if (!row) throw new NotFoundException('Semester registration not found');

    // Shared approval pattern: the decision is recorded once, in one place,
    // with the same columns every other governed decision uses.
    await this.approvals.decide({
      targetType: 'semester_registration',
      targetId: row.id,
      decision: 'approved',
      decidedBy: approvedBy,
    });

    await this.audit.record({
      action: 'academic.semester_registration.approved',
      targetType: 'semester_registration',
      targetId: row.id,
      previousState: { status: existing.status, approvalStatus: existing.approvalStatus },
      newState: { status: row.status, approvalStatus: row.approvalStatus, studentId: row.studentId, semesterId: row.semesterId },
    });
    return row;
  }
}
