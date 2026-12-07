import { Injectable, Inject, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { and, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CURRICULUM_CONTRACT, CurriculumContract } from '../curriculum/contracts/curriculum.contract';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { STAFF_CONTRACT, StaffContract } from '../../platform/auth/contracts/staff.contract';
import { CourseOfferingSummary, CourseAttemptSummary, TeachingContract, AttemptOutcomeInput } from './contracts/teaching.contract';
import { CreateCourseOfferingDto, CreateTeachingAssignmentDto, CreateTimetableSlotDto } from './dto/teaching.dto';
import { AuditService } from '../../platform/audit/audit.service';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';

type Db = NodePgDatabase<typeof schema>;

/** Convert HH:MM or HH:MM:SS to seconds since midnight. */
function timeToSeconds(value: string): number {
  const [hours, minutes, seconds = 0] = value.split(':').map(Number);
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Two time ranges clash if one starts before the other ends and finishes after
 * it starts. Compared as seconds, because the column may return `HH:MM:SS`
 * while a DTO carries `HH:MM`, and string comparison would treat `09:00` and
 * `09:00:00` as different instants.
 */
function timesOverlap(a: { startTime: string; endTime: string }, b: { startTime: string; endTime: string }): boolean {
  return timeToSeconds(a.startTime) < timeToSeconds(b.endTime) && timeToSeconds(a.endTime) > timeToSeconds(b.startTime);
}

async function lockSemesterTimetable(tx: Db, semesterId: string) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'teaching:timetable:' + semesterId}, 0))`);
}

@Injectable()
export class CourseOfferingsService implements TeachingContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(CURRICULUM_CONTRACT) private readonly curriculum: CurriculumContract,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
    private readonly audit: AuditService,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
  ) {}

  list() {
    return this.db.select().from(schema.courseOfferings).where(isNull(schema.courseOfferings.deletedAt));
  }

  async listRoster(offeringId: string) {
    if (!await this.getCourseOfferingSummary(offeringId)) {
      throw new NotFoundException('Course offering not found');
    }
    const { courseRegistrations } = schema;
    const registrations = await this.db.select({
      id: courseRegistrations.id,
      studentId: courseRegistrations.studentId,
      courseUnitId: courseRegistrations.courseUnitId,
      approvalStatus: courseRegistrations.approvalStatus,
    }).from(courseRegistrations).where(and(
      eq(courseRegistrations.courseOfferingId, offeringId),
      eq(courseRegistrations.registrationStatus, 'active'),
    ));
    return Promise.all(registrations.map(async ({ studentId, courseUnitId, ...record }) => {
      const [student, unit] = await Promise.all([
        this.identity.getStudentSummary(studentId),
        this.curriculum.getCourseUnitSummary(courseUnitId),
      ]);
      return {
        ...record, studentNumber: student?.studentNumber ?? null, fullName: student?.fullName ?? null,
        courseCode: unit?.code ?? null, courseTitle: unit?.title ?? null,
      };
    }));
  }

  async listBillableCourseUnits(semesterRegistrationId: string, studentId: string) {
    const { courseRegistrations } = schema;
    const registrations = await this.db.select({ courseUnitId: courseRegistrations.courseUnitId })
      .from(courseRegistrations)
      .where(and(
        eq(courseRegistrations.semesterRegistrationId, semesterRegistrationId),
        eq(courseRegistrations.studentId, studentId),
        eq(courseRegistrations.registrationStatus, 'active'),
        eq(courseRegistrations.approvalStatus, 'approved'),
      ));

    return Promise.all(registrations.map(async ({ courseUnitId }) => {
      const unit = await this.curriculum.getCourseUnitSummary(courseUnitId);
      if (!unit) throw new NotFoundException('A registered course unit was not found');
      return { courseUnitId, creditUnits: unit.creditUnits };
    }));
  }

  async getCourseOfferingSummary(courseOfferingId: string): Promise<CourseOfferingSummary | null> {
    const [row] = await this.db
      .select({ id: schema.courseOfferings.id, courseUnitId: schema.courseOfferings.courseUnitId, semesterId: schema.courseOfferings.semesterId, status: schema.courseOfferings.status })
      .from(schema.courseOfferings)
      .where(and(eq(schema.courseOfferings.id, courseOfferingId), isNull(schema.courseOfferings.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async getExamVenue(venueId: string) {
    const { venues } = schema;
    const [row] = await this.db.select({ id: venues.id, name: venues.name, capacity: venues.capacity }).from(venues)
      .where(and(eq(venues.id, venueId), eq(venues.status, 'active'), isNull(venues.deletedAt))).limit(1);
    return row ?? null;
  }

  async getCourseAttemptSummary(courseAttemptId: string): Promise<CourseAttemptSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.courseAttempts.id,
        studentId: schema.courseAttempts.studentId,
        courseUnitId: schema.courseAttempts.courseUnitId,
        courseOfferingId: schema.courseAttempts.courseOfferingId,
        courseRegistrationId: schema.courseAttempts.courseRegistrationId,
        attemptNumber: schema.courseAttempts.attemptNumber,
        attemptType: schema.courseAttempts.attemptType,
        attemptStatus: schema.courseAttempts.attemptStatus,
      })
      .from(schema.courseAttempts)
      .where(eq(schema.courseAttempts.id, courseAttemptId))
      .limit(1);
    return row ?? null;
  }

  async getLatestAttempt(studentId: string, courseUnitId: string): Promise<CourseAttemptSummary | null> {
    const rows = await this.db
      .select({
        id: schema.courseAttempts.id,
        studentId: schema.courseAttempts.studentId,
        courseUnitId: schema.courseAttempts.courseUnitId,
        courseOfferingId: schema.courseAttempts.courseOfferingId,
        courseRegistrationId: schema.courseAttempts.courseRegistrationId,
        attemptNumber: schema.courseAttempts.attemptNumber,
        attemptType: schema.courseAttempts.attemptType,
        attemptStatus: schema.courseAttempts.attemptStatus,
      })
      .from(schema.courseAttempts)
      .where(and(eq(schema.courseAttempts.studentId, studentId), eq(schema.courseAttempts.courseUnitId, courseUnitId)));
    if (rows.length === 0) return null;
    return rows.reduce((latest, r) => (r.attemptNumber > latest.attemptNumber ? r : latest));
  }

  async listStudentAttempts(studentId: string) {
    const attempts = await this.db.select({
      id: schema.courseAttempts.id,
      studentId: schema.courseAttempts.studentId,
      courseUnitId: schema.courseAttempts.courseUnitId,
      courseOfferingId: schema.courseAttempts.courseOfferingId,
      courseRegistrationId: schema.courseAttempts.courseRegistrationId,
      attemptNumber: schema.courseAttempts.attemptNumber,
      attemptType: schema.courseAttempts.attemptType,
      attemptStatus: schema.courseAttempts.attemptStatus,
    }).from(schema.courseAttempts).where(eq(schema.courseAttempts.studentId, studentId));
    return Promise.all(attempts.map(async attempt => {
      const unit = await this.curriculum.getCourseUnitSummary(attempt.courseUnitId);
      return { ...attempt, courseCode: unit?.code ?? null, courseTitle: unit?.title ?? null };
    }));
  }

  async isAttemptCompatibleWithOffering(courseAttemptId: string, courseOfferingId: string) {
    const [attempt, offering] = await Promise.all([
      this.getCourseAttemptSummary(courseAttemptId), this.getCourseOfferingSummary(courseOfferingId),
    ]);
    if (!attempt || !offering) return false;
    const unit = await this.curriculum.getCourseUnitSummary(attempt.courseUnitId);
    return !!unit && offering.courseUnitId === (unit.parentCourseUnitId ?? unit.id);
  }

  async createExamRetakeAttempt(priorAttemptId: string, actorId: string, transaction: unknown) {
    const tx = transaction as Db;
    const prior = await this.getCourseAttemptSummary(priorAttemptId);
    if (!prior) throw new NotFoundException('Original course attempt not found');
    if (prior.attemptStatus !== 'failed') throw new BadRequestException('Only a failed attempt can be approved for a retake');
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'teaching:attempt:' + prior.studentId + ':' + prior.courseUnitId}, 0))`);
    const priorAttempts = await tx.select({ attemptNumber: schema.courseAttempts.attemptNumber })
      .from(schema.courseAttempts).where(and(
        eq(schema.courseAttempts.studentId, prior.studentId),
        eq(schema.courseAttempts.courseUnitId, prior.courseUnitId),
      ));
    const nextAttemptNumber = Math.max(...priorAttempts.map(row => row.attemptNumber)) + 1;
    const [row] = await tx.insert(schema.courseAttempts).values({
      studentId: prior.studentId,
      courseRegistrationId: prior.courseRegistrationId,
      courseUnitId: prior.courseUnitId,
      attemptNumber: nextAttemptNumber,
      attemptType: 'retake_attempt',
      isRetake: true,
      supersedesAttemptId: prior.id,
      createdBy: actorId,
      updatedBy: actorId,
    }).returning();
    return row;
  }

  async assignExamAttemptOffering(courseAttemptId: string, courseOfferingId: string, actorId: string, transaction: unknown) {
    const tx = transaction as Db;
    const [row] = await tx.update(schema.courseAttempts).set({
      courseOfferingId, updatedBy: actorId, updatedAt: new Date(),
    }).where(and(eq(schema.courseAttempts.id, courseAttemptId),
      inArray(schema.courseAttempts.attemptStatus, ['in_progress', 'deferred', 'incomplete'])))
      .returning({ id: schema.courseAttempts.id });
    if (!row) throw new ConflictException('The exam attempt is no longer available for placement');
  }

  async startAttemptAssessment(courseAttemptId: string, transaction: unknown) {
    const tx = transaction as Db;
    const { courseAttempts } = schema;
    const [attempt] = await tx.update(courseAttempts)
      .set({ assessmentStartedAt: sql`coalesce(${courseAttempts.assessmentStartedAt}, now())` })
      .where(and(eq(courseAttempts.id, courseAttemptId), ne(courseAttempts.attemptStatus, 'withdrawn')))
      .returning({ id: courseAttempts.id });
    if (!attempt) throw new ConflictException('Assessment cannot start for a withdrawn attempt');
  }

  /**
   * Records the outcome of an attempt. Assessment calls this when a result is
   * approved, passing its transaction so the two commit together. Without it
   * `attempt_status` never leaves `in_progress`, which would make the
   * prerequisite check at registration unable to see a pass.
   */
  async recordAttemptOutcome(input: AttemptOutcomeInput, tx?: unknown): Promise<CourseAttemptSummary> {
    const db = (tx as Db) ?? this.db;

    const [row] = await db
      .update(schema.courseAttempts)
      .set({
        attemptStatus: input.attemptStatus,
        notes: input.notes ?? undefined,
        updatedBy: input.updatedBy,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.courseAttempts.id, input.courseAttemptId), ne(schema.courseAttempts.attemptStatus, 'withdrawn')))
      .returning({
        id: schema.courseAttempts.id,
        studentId: schema.courseAttempts.studentId,
        courseUnitId: schema.courseAttempts.courseUnitId,
        courseOfferingId: schema.courseAttempts.courseOfferingId,
        courseRegistrationId: schema.courseAttempts.courseRegistrationId,
        attemptNumber: schema.courseAttempts.attemptNumber,
        attemptType: schema.courseAttempts.attemptType,
        attemptStatus: schema.courseAttempts.attemptStatus,
      });
    if (!row) throw new NotFoundException('Course attempt not found');
    return row;
  }

  async create(dto: CreateCourseOfferingDto, createdBy: string) {
    const courseUnit = await this.curriculum.getCourseUnitSummary(dto.courseUnitId);
    if (!courseUnit) throw new NotFoundException('Course unit not found');
    if (courseUnit.status !== 'active') throw new BadRequestException('Only active course units can be offered');
    const parent = courseUnit.parentCourseUnitId
      ? await this.curriculum.getCourseUnitSummary(courseUnit.parentCourseUnitId) : courseUnit;
    if (!parent || parent.status !== 'active' || parent.parentCourseUnitId) {
      throw new BadRequestException('Shared teaching requires an active parent course unit');
    }

    const semester = await this.academicLifecycle.getSemesterSummary(dto.semesterId);
    if (!semester) throw new NotFoundException('Semester not found');
    const deliveryUnitIds = await this.curriculum.listSharedCourseUnitIds(parent.id);
    const shared = parent.id !== courseUnit.id || deliveryUnitIds.length > 1;
    if (shared && dto.programId) {
      throw new BadRequestException('A shared offering must be open to all participating programme codes');
    }
    const groupCode = dto.groupCode?.trim().toUpperCase() || null;

    return this.db.transaction(async (tx) => {
      const { courseOfferings } = schema;
      if (shared) {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'teaching:offering:' + semester.id + ':' + parent.id}, 0))`);
        const [existing] = await tx.select({ id: courseOfferings.id }).from(courseOfferings).where(and(
          inArray(courseOfferings.courseUnitId, deliveryUnitIds),
          eq(courseOfferings.semesterId, semester.id),
          eq(courseOfferings.status, 'active'),
          isNull(courseOfferings.deletedAt),
          groupCode
            ? sql`upper(trim(${courseOfferings.groupCode})) = ${groupCode}`
            : or(isNull(courseOfferings.groupCode), sql`trim(${courseOfferings.groupCode}) = ''`),
        )).limit(1);
        if (existing) throw new ConflictException('This shared class already has an offering for that semester and group');
      }
      const [row] = await tx.insert(courseOfferings).values({
        ...dto, courseUnitId: parent.id, groupCode, createdBy, updatedBy: createdBy,
      }).returning();

      await this.audit.record({
        action: 'teaching.offering.created',
        targetType: 'course_offering',
        targetId: row.id,
        actorId: createdBy,
        newState: {
          courseUnitId: parent.id, semesterId: dto.semesterId, groupCode, status: row.status,
        },
      }, tx);
      return row;
    }, { isolationLevel: 'read committed' });
  }
}

@Injectable()
export class TeachingAssignmentsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(STAFF_CONTRACT) private readonly staff: StaffContract,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateTeachingAssignmentDto, createdBy: string) {
    const { courseOfferings, teachingAssignments, timetableSlots } = schema;
    const [offering] = await this.db.select().from(courseOfferings)
      .where(and(eq(courseOfferings.id, dto.courseOfferingId), isNull(courseOfferings.deletedAt))).limit(1);
    if (!offering) throw new NotFoundException('Course offering not found');

    const staffProfile = await this.staff.getStaffProfileSummary(dto.staffProfileId);
    if (!staffProfile) throw new NotFoundException('Staff profile not found');

    return this.db.transaction(async (tx) => {
      await lockSemesterTimetable(tx, offering.semesterId);
      const [duplicate] = await tx.select({ id: teachingAssignments.id }).from(teachingAssignments)
        .where(and(eq(teachingAssignments.courseOfferingId, offering.id),
          eq(teachingAssignments.staffProfileId, dto.staffProfileId),
          eq(teachingAssignments.assignmentStatus, 'active'))).limit(1);
      if (duplicate) throw new ConflictException('This staff member is already assigned to the offering');

      const slots = await tx.select().from(timetableSlots)
        .where(and(eq(timetableSlots.courseOfferingId, offering.id), eq(timetableSlots.status, 'active')));
      if (slots.length) {
        const booked = await tx.select({
          dayOfWeek: timetableSlots.dayOfWeek, startTime: timetableSlots.startTime, endTime: timetableSlots.endTime,
        }).from(timetableSlots)
          .innerJoin(teachingAssignments, eq(teachingAssignments.courseOfferingId, timetableSlots.courseOfferingId))
          .innerJoin(courseOfferings, eq(courseOfferings.id, timetableSlots.courseOfferingId))
          .where(and(eq(teachingAssignments.staffProfileId, dto.staffProfileId),
            eq(teachingAssignments.assignmentStatus, 'active'), eq(timetableSlots.status, 'active'),
            eq(courseOfferings.semesterId, offering.semesterId), eq(courseOfferings.status, 'active'),
            isNull(courseOfferings.deletedAt)));
        if (slots.some(slot => booked.some(other => slot.dayOfWeek === other.dayOfWeek && timesOverlap(slot, other)))) {
          throw new ConflictException('The lecturer already teaches at an overlapping time');
        }
      }
      const [row] = await tx.insert(teachingAssignments)
        .values({ ...dto, createdBy, updatedBy: createdBy }).returning();
      await this.audit.record({
        action: 'teaching.assignment.created',
        targetType: 'teaching_assignment',
        targetId: row.id,
        actorId: createdBy,
        newState: {
          courseOfferingId: dto.courseOfferingId,
          staffProfileId: dto.staffProfileId,
          assignmentRole: dto.assignmentRole ?? null,
        },
      }, tx);
      return row;
    }, { isolationLevel: 'read committed' });
  }

  listForOffering(courseOfferingId: string) {
    return this.db.select().from(schema.teachingAssignments).where(eq(schema.teachingAssignments.courseOfferingId, courseOfferingId));
  }
}

@Injectable()
export class TimetableSlotsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  /**
   * Conflict policy (Phase 4). Two hard blocks, because both are the same
   * failure for students:
   *
   * - the venue is already booked in an overlapping window, and
   * - a lecturer assigned to this offering is already teaching elsewhere then.
   *
   * The second one used to be missing, so one person could be timetabled in two
   * rooms at once. Lecturers are derived from `teaching_assignments`, not from
   * a column on the slot — an offering may have a lead and a co-lecturer, and
   * every one of them is unavailable at the same time.
   */
  async create(dto: CreateTimetableSlotDto, createdBy: string) {
    if (timeToSeconds(dto.startTime) >= timeToSeconds(dto.endTime)) {
      throw new ConflictException('startTime must be before endTime');
    }

    const [offering] = await this.db.select().from(schema.courseOfferings)
      .where(and(eq(schema.courseOfferings.id, dto.courseOfferingId), isNull(schema.courseOfferings.deletedAt))).limit(1);
    if (!offering) throw new NotFoundException('Course offering not found');

    return this.db.transaction(async (tx) => {
      await lockSemesterTimetable(tx, offering.semesterId);
      const sameDaySlots = await tx
        .select({
          id: schema.timetableSlots.id,
          courseOfferingId: schema.timetableSlots.courseOfferingId,
          startTime: schema.timetableSlots.startTime,
          endTime: schema.timetableSlots.endTime,
        })
        .from(schema.timetableSlots)
        .innerJoin(schema.courseOfferings, eq(schema.courseOfferings.id, schema.timetableSlots.courseOfferingId))
        .where(
          and(
            dto.venueId ? or(eq(schema.timetableSlots.venueId, dto.venueId),
              eq(schema.timetableSlots.courseOfferingId, offering.id))
              : eq(schema.timetableSlots.courseOfferingId, offering.id),
            eq(schema.courseOfferings.semesterId, offering.semesterId),
            eq(schema.courseOfferings.status, 'active'),
            isNull(schema.courseOfferings.deletedAt),
            eq(schema.timetableSlots.dayOfWeek, dto.dayOfWeek),
            eq(schema.timetableSlots.status, 'active'),
          ),
        );
      const overlapping = sameDaySlots.filter(slot => timesOverlap(dto, slot));
      if (overlapping.some(slot => slot.courseOfferingId === offering.id)) {
        throw new ConflictException('This class already has a slot at an overlapping time');
      }
      if (overlapping.length) {
        throw new ConflictException('Venue is already booked for an overlapping time on this day');
      }
      const assignments = await tx
        .select({ staffProfileId: schema.teachingAssignments.staffProfileId })
        .from(schema.teachingAssignments)
        .where(
          and(
            eq(schema.teachingAssignments.courseOfferingId, dto.courseOfferingId),
            eq(schema.teachingAssignments.assignmentStatus, 'active'),
          ),
        );
      const lecturerIds = assignments.map((a) => a.staffProfileId);

      if (lecturerIds.length > 0) {
        const lecturerSlots = await tx
          .select({
            id: schema.timetableSlots.id,
            startTime: schema.timetableSlots.startTime,
            endTime: schema.timetableSlots.endTime,
            staffProfileId: schema.teachingAssignments.staffProfileId,
          })
          .from(schema.timetableSlots)
          .innerJoin(
            schema.teachingAssignments,
            eq(schema.teachingAssignments.courseOfferingId, schema.timetableSlots.courseOfferingId),
          )
          .innerJoin(schema.courseOfferings, eq(schema.courseOfferings.id, schema.timetableSlots.courseOfferingId))
          .where(
            and(
              inArray(schema.teachingAssignments.staffProfileId, lecturerIds),
              eq(schema.teachingAssignments.assignmentStatus, 'active'),
              eq(schema.timetableSlots.dayOfWeek, dto.dayOfWeek),
              eq(schema.timetableSlots.status, 'active'),
              eq(schema.courseOfferings.semesterId, offering.semesterId),
              eq(schema.courseOfferings.status, 'active'),
              isNull(schema.courseOfferings.deletedAt),
            ),
          );
        if (lecturerSlots.some((slot) => timesOverlap(dto, slot))) {
          throw new ConflictException(
            'A lecturer assigned to this offering is already teaching in an overlapping time slot on this day',
          );
        }
      }

      const [row] = await tx
        .insert(schema.timetableSlots)
        .values({ ...dto, createdBy, updatedBy: createdBy })
        .returning();

      await this.audit.record({
        action: 'teaching.timetable.created',
        targetType: 'timetable_slot',
        targetId: row.id,
        actorId: createdBy,
        newState: {
          courseOfferingId: dto.courseOfferingId,
          venueId: dto.venueId ?? null,
          dayOfWeek: dto.dayOfWeek,
          startTime: dto.startTime,
          endTime: dto.endTime,
        },
      }, tx);
      return row;
    }, { isolationLevel: 'read committed' });
  }

  listForOffering(courseOfferingId: string) {
    return this.db.select().from(schema.timetableSlots).where(eq(schema.timetableSlots.courseOfferingId, courseOfferingId));
  }
}
