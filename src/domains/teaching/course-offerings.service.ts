import { Injectable, Inject, NotFoundException, ConflictException } from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CURRICULUM_CONTRACT, CurriculumContract } from '../curriculum/contracts/curriculum.contract';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { STAFF_CONTRACT, StaffContract } from '../../platform/auth/contracts/staff.contract';
import { CourseOfferingSummary, CourseAttemptSummary, TeachingContract, AttemptOutcomeInput } from './contracts/teaching.contract';
import { CreateCourseOfferingDto, CreateTeachingAssignmentDto, CreateTimetableSlotDto } from './dto/teaching.dto';
import { AuditService } from '../../platform/audit/audit.service';

type Db = NodePgDatabase<typeof schema>;

/** `HH:MM` or `HH:MM:SS` → minutes since midnight, for overlap tests. */
function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Two time ranges clash if one starts before the other ends and finishes after
 * it starts. Compared as minutes, because the column may return `HH:MM:SS`
 * while a DTO carries `HH:MM`, and string comparison would treat `09:00` and
 * `09:00:00` as different instants.
 */
function timesOverlap(a: { startTime: string; endTime: string }, b: { startTime: string; endTime: string }): boolean {
  return timeToMinutes(a.startTime) < timeToMinutes(b.endTime) && timeToMinutes(a.endTime) > timeToMinutes(b.startTime);
}

@Injectable()
export class CourseOfferingsService implements TeachingContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(CURRICULUM_CONTRACT) private readonly curriculum: CurriculumContract,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.db.select().from(schema.courseOfferings).where(isNull(schema.courseOfferings.deletedAt));
  }

  async getCourseOfferingSummary(courseOfferingId: string): Promise<CourseOfferingSummary | null> {
    const [row] = await this.db
      .select({ id: schema.courseOfferings.id, courseUnitId: schema.courseOfferings.courseUnitId, semesterId: schema.courseOfferings.semesterId, status: schema.courseOfferings.status })
      .from(schema.courseOfferings)
      .where(eq(schema.courseOfferings.id, courseOfferingId))
      .limit(1);
    return row ?? null;
  }

  async getCourseAttemptSummary(courseAttemptId: string): Promise<CourseAttemptSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.courseAttempts.id,
        studentId: schema.courseAttempts.studentId,
        courseUnitId: schema.courseAttempts.courseUnitId,
        courseOfferingId: schema.courseAttempts.courseOfferingId,
        attemptNumber: schema.courseAttempts.attemptNumber,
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
        attemptNumber: schema.courseAttempts.attemptNumber,
        attemptStatus: schema.courseAttempts.attemptStatus,
      })
      .from(schema.courseAttempts)
      .where(and(eq(schema.courseAttempts.studentId, studentId), eq(schema.courseAttempts.courseUnitId, courseUnitId)));
    if (rows.length === 0) return null;
    return rows.reduce((latest, r) => (r.attemptNumber > latest.attemptNumber ? r : latest));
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
      .where(eq(schema.courseAttempts.id, input.courseAttemptId))
      .returning({
        id: schema.courseAttempts.id,
        studentId: schema.courseAttempts.studentId,
        courseUnitId: schema.courseAttempts.courseUnitId,
        courseOfferingId: schema.courseAttempts.courseOfferingId,
        attemptNumber: schema.courseAttempts.attemptNumber,
        attemptStatus: schema.courseAttempts.attemptStatus,
      });
    if (!row) throw new NotFoundException('Course attempt not found');
    return row;
  }

  async create(dto: CreateCourseOfferingDto, createdBy: string) {
    const courseUnit = await this.curriculum.getCourseUnitSummary(dto.courseUnitId);
    if (!courseUnit) throw new NotFoundException('Course unit not found');

    const semester = await this.academicLifecycle.getSemesterSummary(dto.semesterId);
    if (!semester) throw new NotFoundException('Semester not found');

    const [row] = await this.db
      .insert(schema.courseOfferings)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();

    await this.audit.record({
      action: 'teaching.offering.created',
      targetType: 'course_offering',
      targetId: row.id,
      newState: {
        courseUnitId: dto.courseUnitId,
        semesterId: dto.semesterId,
        status: row.status,
      },
    });
    return row;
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
    const [offering] = await this.db.select().from(schema.courseOfferings).where(eq(schema.courseOfferings.id, dto.courseOfferingId)).limit(1);
    if (!offering) throw new NotFoundException('Course offering not found');

    const staffProfile = await this.staff.getStaffProfileSummary(dto.staffProfileId);
    if (!staffProfile) throw new NotFoundException('Staff profile not found');

    const [row] = await this.db
      .insert(schema.teachingAssignments)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();

    await this.audit.record({
      action: 'teaching.assignment.created',
      targetType: 'teaching_assignment',
      targetId: row.id,
      newState: {
        courseOfferingId: dto.courseOfferingId,
        staffProfileId: dto.staffProfileId,
        assignmentRole: dto.assignmentRole ?? null,
      },
    });
    return row;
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
    if (timeToMinutes(dto.startTime) >= timeToMinutes(dto.endTime)) {
      throw new ConflictException('startTime must be before endTime');
    }

    const [offering] = await this.db.select().from(schema.courseOfferings).where(eq(schema.courseOfferings.id, dto.courseOfferingId)).limit(1);
    if (!offering) throw new NotFoundException('Course offering not found');

    if (dto.venueId) {
      const sameDaySlots = await this.db
        .select({
          id: schema.timetableSlots.id,
          startTime: schema.timetableSlots.startTime,
          endTime: schema.timetableSlots.endTime,
        })
        .from(schema.timetableSlots)
        .where(
          and(
            eq(schema.timetableSlots.venueId, dto.venueId),
            eq(schema.timetableSlots.dayOfWeek, dto.dayOfWeek),
            eq(schema.timetableSlots.status, 'active'),
          ),
        );
      if (sameDaySlots.some((slot) => timesOverlap(dto, slot))) {
        throw new ConflictException('Venue is already booked for an overlapping time on this day');
      }
    }

    const assignments = await this.db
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
      const lecturerSlots = await this.db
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
        .where(
          and(
            inArray(schema.teachingAssignments.staffProfileId, lecturerIds),
            eq(schema.teachingAssignments.assignmentStatus, 'active'),
            eq(schema.timetableSlots.dayOfWeek, dto.dayOfWeek),
            eq(schema.timetableSlots.status, 'active'),
          ),
        );
      if (lecturerSlots.some((slot) => timesOverlap(dto, slot))) {
        throw new ConflictException(
          'A lecturer assigned to this offering is already teaching in an overlapping time slot on this day',
        );
      }
    }

    const [row] = await this.db
      .insert(schema.timetableSlots)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();

    await this.audit.record({
      action: 'teaching.timetable.created',
      targetType: 'timetable_slot',
      targetId: row.id,
      newState: {
        courseOfferingId: dto.courseOfferingId,
        venueId: dto.venueId ?? null,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
      },
    });
    return row;
  }

  listForOffering(courseOfferingId: string) {
    return this.db.select().from(schema.timetableSlots).where(eq(schema.timetableSlots.courseOfferingId, courseOfferingId));
  }
}
