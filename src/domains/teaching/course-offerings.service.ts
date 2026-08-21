import { Injectable, Inject, NotFoundException, ConflictException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CURRICULUM_CONTRACT, CurriculumContract } from '../curriculum/contracts/curriculum.contract';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { STAFF_CONTRACT, StaffContract } from '../../platform/auth/contracts/staff.contract';
import { CourseOfferingSummary, CourseAttemptSummary, TeachingContract } from './contracts/teaching.contract';
import { CreateCourseOfferingDto, CreateTeachingAssignmentDto, CreateTimetableSlotDto } from './dto/teaching.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class CourseOfferingsService implements TeachingContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(CURRICULUM_CONTRACT) private readonly curriculum: CurriculumContract,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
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

  async create(dto: CreateCourseOfferingDto, createdBy: string) {
    const courseUnit = await this.curriculum.getCourseUnitSummary(dto.courseUnitId);
    if (!courseUnit) throw new NotFoundException('Course unit not found');

    const semester = await this.academicLifecycle.getSemesterSummary(dto.semesterId);
    if (!semester) throw new NotFoundException('Semester not found');

    const [row] = await this.db
      .insert(schema.courseOfferings)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();
    return row;
  }
}

@Injectable()
export class TeachingAssignmentsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(STAFF_CONTRACT) private readonly staff: StaffContract,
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
    return row;
  }

  listForOffering(courseOfferingId: string) {
    return this.db.select().from(schema.teachingAssignments).where(eq(schema.teachingAssignments.courseOfferingId, courseOfferingId));
  }
}

@Injectable()
export class TimetableSlotsService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /**
   * Conflict policy (Phase 4): venue double-booking in the same day/time
   * window is a hard block for the first implementation.
   */
  async create(dto: CreateTimetableSlotDto, createdBy: string) {
    if (dto.startTime >= dto.endTime) throw new ConflictException('startTime must be before endTime');

    const [offering] = await this.db.select().from(schema.courseOfferings).where(eq(schema.courseOfferings.id, dto.courseOfferingId)).limit(1);
    if (!offering) throw new NotFoundException('Course offering not found');

    if (dto.venueId) {
      const conflicts = await this.db
        .select({ id: schema.timetableSlots.id })
        .from(schema.timetableSlots)
        .where(
          and(
            eq(schema.timetableSlots.venueId, dto.venueId),
            eq(schema.timetableSlots.dayOfWeek, dto.dayOfWeek),
            eq(schema.timetableSlots.status, 'active'),
          ),
        );
      const hasOverlap = conflicts.length > 0; // simple same-day check; time-range overlap left for a follow-up pass
      if (hasOverlap) {
        const detailed = await this.db
          .select()
          .from(schema.timetableSlots)
          .where(and(eq(schema.timetableSlots.venueId, dto.venueId), eq(schema.timetableSlots.dayOfWeek, dto.dayOfWeek)));
        const overlaps = detailed.some((s) => dto.startTime < s.endTime && dto.endTime > s.startTime);
        if (overlaps) throw new ConflictException('Venue is already booked for an overlapping time on this day');
      }
    }

    const [row] = await this.db
      .insert(schema.timetableSlots)
      .values({ ...dto, createdBy, updatedBy: createdBy })
      .returning();
    return row;
  }

  listForOffering(courseOfferingId: string) {
    return this.db.select().from(schema.timetableSlots).where(eq(schema.timetableSlots.courseOfferingId, courseOfferingId));
  }
}
