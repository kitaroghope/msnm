import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { APPROVAL_CONTRACT, ApprovalContract } from '../../platform/approval/contracts/approval.contract';
import { AuditService } from '../../platform/audit/audit.service';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { CURRICULUM_CONTRACT, CurriculumContract } from '../curriculum/contracts/curriculum.contract';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';
import { CourseRegistrationsService } from './course-registrations.service';
import { DecideCourseChangeDto, RequestCourseAddDto } from './dto/teaching.dto';

type Db = NodePgDatabase<typeof schema>;
const { courseRegistrationChanges: changes, courseRegistrations: registrations, courseAttempts: attempts } = schema;
const targetType = 'course_registration_change';

@Injectable()
export class CourseRegistrationChangesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academic: AcademicLifecycleContract,
    @Inject(CURRICULUM_CONTRACT) private readonly curriculum: CurriculumContract,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
    @Inject(APPROVAL_CONTRACT) private readonly approvals: ApprovalContract,
    private readonly courses: CourseRegistrationsService,
    private readonly audit: AuditService,
  ) {}

  async requestAdd(dto: RequestCourseAddDto, actorId: string) {
    const semester = await this.approvedSemester(dto.semesterRegistrationId);
    const input = {
      semesterRegistrationId: semester.id, studentId: semester.studentId, programEnrollmentId: semester.programEnrollmentId,
      courseUnitId: dto.courseUnitId, courseOfferingId: dto.courseOfferingId,
    };
    await this.courses.validateRegistration(input, true);
    return this.submit({ ...input, changeType: 'add', createdBy: actorId }, dto.reason);
  }

  async requestDrop(registrationId: string, reason: string, actorId: string) {
    const registration = await this.droppableRegistration(registrationId);
    await this.approvedSemester(registration.semesterRegistrationId);
    const { studentId, programEnrollmentId, semesterRegistrationId, courseUnitId, courseOfferingId } = registration;
    return this.submit({ studentId, programEnrollmentId, semesterRegistrationId, courseUnitId, courseOfferingId,
      courseRegistrationId: registrationId, changeType: 'drop', createdBy: actorId }, reason);
  }

  async listPending(offeringId: string) {
    const rows = await this.db.select().from(changes)
      .where(and(eq(changes.courseOfferingId, offeringId), eq(changes.status, 'pending'))).orderBy(changes.createdAt);
    if (!rows.length) return [];
    const approvalsById = new Map((await this.approvals.listPending(targetType)).map(row => [row.targetId, row]));
    return Promise.all(rows.filter(row => approvalsById.has(row.id)).map(async row => {
      const [student, unit] = await Promise.all([
        this.identity.getStudentSummary(row.studentId), this.curriculum.getCourseUnitSummary(row.courseUnitId),
      ]);
      return { id: row.id, changeType: row.changeType, reason: approvalsById.get(row.id)?.reason,
        studentNumber: student?.studentNumber, fullName: student?.fullName, courseCode: unit?.code };
    }));
  }

  async decide(id: string, dto: DecideCourseChangeDto, actorId: string) {
    const reason = dto.decisionReason?.trim();
    if (dto.decision === 'rejected' && !reason) throw new BadRequestException('A rejection must state its reason');
    const [request] = await this.db.select().from(changes).where(eq(changes.id, id)).limit(1);
    if (!request) throw new NotFoundException('Course change request not found');
    if (request.status !== 'pending') throw new ConflictException('This course change has already been decided');
    const registrationInput = {
      semesterRegistrationId: request.semesterRegistrationId, programEnrollmentId: request.programEnrollmentId,
      studentId: request.studentId, courseUnitId: request.courseUnitId,
      courseOfferingId: request.courseOfferingId ?? undefined,
    };
    const isApproved = dto.decision === 'approved';
    const isAdd = request.changeType === 'add';
    if (isApproved) {
      if (isAdd) await this.courses.validateRegistration(registrationInput, true);
      else await this.approvedSemester(request.semesterRegistrationId);
    }
    return this.db.transaction(async tx => {
      const [claimed] = await tx.update(changes).set({ status: isApproved ? 'applied' : 'rejected' })
        .where(and(eq(changes.id, id), eq(changes.status, 'pending'))).returning();
      if (!claimed) throw new ConflictException('This course change has already been decided');
      let courseRegistrationId = claimed.courseRegistrationId;
      if (isApproved && isAdd) {
        const applied = await this.courses.insertRegistration(registrationInput, request.createdBy, tx, actorId);
        courseRegistrationId = applied.registration.id;
        await tx.update(changes).set({ courseRegistrationId }).where(eq(changes.id, id));
      }
      if (isApproved && !isAdd) await this.applyDrop(courseRegistrationId!, actorId, tx);
      await this.approvals.decide({ targetType, targetId: id, decision: dto.decision,
        decidedBy: actorId, decisionReason: reason, requirePending: true }, tx);
      await this.audit.record({
        action: 'teaching.course_change.' + claimed.status, targetType, targetId: id, actorId, reason,
        previousState: { status: 'pending' },
        newState: { status: claimed.status, changeType: claimed.changeType, courseRegistrationId },
      }, tx);
      return { ...claimed, courseRegistrationId };
    });
  }

  private async submit(input: typeof changes.$inferInsert, reason: string) {
    try {
      return await this.db.transaction(async tx => {
        const [row] = await tx.insert(changes).values(input).returning();
        await this.approvals.request({ targetType, targetId: row.id, requestedBy: input.createdBy, reason: reason.trim() }, tx);
        await this.audit.record({
          action: 'teaching.course_change.requested', targetType, targetId: row.id, actorId: input.createdBy,
          reason: reason.trim(), newState: { changeType: row.changeType, courseUnitId: row.courseUnitId,
            semesterRegistrationId: row.semesterRegistrationId },
        }, tx);
        return row;
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('There is already a pending change for this course and semester');
      }
      throw error;
    }
  }

  private async approvedSemester(id: string) {
    const semester = await this.academic.getSemesterRegistrationSummary(id);
    if (!semester) throw new NotFoundException('Semester registration not found');
    if (semester.status !== 'approved') throw new BadRequestException('Approve semester registration before changing courses');
    return semester;
  }

  private async droppableRegistration(id: string, db = this.db) {
    const [registration] = await db.select().from(registrations).where(eq(registrations.id, id)).limit(1);
    if (!registration) throw new NotFoundException('Course registration not found');
    if (registration.registrationStatus !== 'active' || registration.approvalStatus !== 'approved') {
      throw new ConflictException('Only an active approved course registration can be dropped');
    }
    return registration;
  }

  private async applyDrop(id: string, actorId: string, tx: Db) {
    const current = await this.droppableRegistration(id, tx);
    const all = await tx.select({ id: attempts.id }).from(attempts).where(eq(attempts.courseRegistrationId, id));
    const closed = await tx.update(attempts).set({
      attemptStatus: 'withdrawn', isCountableForGpa: false, updatedBy: actorId, updatedAt: new Date(),
    }).where(and(eq(attempts.courseRegistrationId, id), eq(attempts.attemptStatus, 'in_progress'),
      isNull(attempts.assessmentStartedAt))).returning({ id: attempts.id });
    if (all.length !== closed.length) {
      throw new ConflictException('A course with assessment activity or a completed attempt cannot be dropped');
    }
    const [dropped] = await tx.update(registrations).set({
      registrationStatus: 'dropped', updatedBy: actorId, updatedAt: new Date(),
    }).where(and(eq(registrations.id, current.id), eq(registrations.registrationStatus, 'active')))
      .returning({ id: registrations.id });
    if (!dropped) throw new ConflictException('The registration is no longer active');
  }
}
