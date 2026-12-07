import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AuditService } from '../../platform/audit/audit.service';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';
import { TEACHING_CONTRACT, TeachingContract } from '../teaching/contracts/teaching.contract';
import { CreateExamSittingDto, CreateExamWindowDto } from './dto/exam-timetable.dto';

type Db = NodePgDatabase<typeof schema>;
const { examWindows: windows, examSittings: sittings, assessmentComponents: components } = schema;

function isDuplicate(error: unknown) {
  const failure = error as { code?: string; cause?: { code?: string } };
  return failure.code === '23505' || failure.cause?.code === '23505';
}

@Injectable()
export class ExamTimetableService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academic: AcademicLifecycleContract,
    @Inject(TEACHING_CONTRACT) private readonly teaching: TeachingContract,
    private readonly audit: AuditService,
  ) {}

  listWindows(semesterId: string) {
    return this.db.select().from(windows).where(eq(windows.semesterId, semesterId)).orderBy(windows.startDate);
  }

  async listSittings(windowId: string) {
    const [window] = await this.db.select().from(windows).where(eq(windows.id, windowId)).limit(1);
    if (!window) throw new NotFoundException('Exam window not found');
    const rows = await this.db.select({
      id: sittings.id, examDate: sittings.examDate, startTime: sittings.startTime, endTime: sittings.endTime,
      venueId: sittings.venueId, componentCode: components.componentCode, componentName: components.name,
    }).from(sittings).innerJoin(components, eq(components.id, sittings.assessmentComponentId))
      .where(eq(sittings.windowId, windowId)).orderBy(sittings.examDate, sittings.startTime);
    const venues = new Map(await Promise.all([...new Set(rows.map(row => row.venueId))]
      .map(async id => [id, (await this.teaching.getExamVenue(id))?.name ?? null] as const)));
    return { window, sittings: rows.map(row => ({ ...row, venueName: venues.get(row.venueId) })) };
  }

  async createWindow(dto: CreateExamWindowDto, actorId: string) {
    const semester = await this.academic.getSemesterSummary(dto.semesterId);
    if (!semester) throw new NotFoundException('Calendar semester not found');
    if (dto.startDate > dto.endDate || dto.startDate < semester.startDate || dto.endDate > semester.endDate) {
      throw new BadRequestException('Exam window dates must be in order and within the calendar semester');
    }
    try {
      return await this.db.transaction(async tx => {
        const [row] = await tx.insert(windows).values({ ...dto, createdBy: actorId }).returning();
        await this.audit.record({
          action: 'assessment.exam_window.created', targetType: 'exam_window', targetId: row.id, actorId, newState: { ...dto },
        }, tx);
        return row;
      });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('This semester already has an exam window of that type');
      throw error;
    }
  }

  async createSitting(windowId: string, dto: CreateExamSittingDto, actorId: string) {
    if (dto.startTime >= dto.endTime) throw new BadRequestException('The exam start time must be before its end time');
    const [component] = await this.db.select().from(components)
      .where(and(eq(components.id, dto.assessmentComponentId), eq(components.status, 'active'))).limit(1);
    if (!component) throw new NotFoundException('Active assessment component not found');
    const [venue, offering] = await Promise.all([
      this.teaching.getExamVenue(dto.venueId), this.teaching.getCourseOfferingSummary(component.courseOfferingId),
    ]);
    if (!venue) throw new NotFoundException('Active exam venue not found');
    if (!offering) throw new NotFoundException('Course offering not found');
    try {
      return await this.db.transaction(async tx => {
        const window = await this.lockDraftWindow(tx, windowId);
        if (dto.examDate < window.startDate || dto.examDate > window.endDate) {
          throw new BadRequestException('The sitting must fall within the exam window');
        }
        if (window.windowType === 'regular' && (offering.semesterId !== window.semesterId || offering.status !== 'active')) {
          throw new BadRequestException('A regular sitting needs an active offering in the same calendar semester');
        }
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'assessment:exam-venue:' + dto.examDate + ':' + venue.id}, 0))`);
        const [overlap] = await tx.select({ id: sittings.id }).from(sittings).where(and(
          eq(sittings.examDate, dto.examDate), eq(sittings.venueId, venue.id),
          lt(sittings.startTime, dto.endTime), gt(sittings.endTime, dto.startTime),
        )).limit(1);
        if (overlap) throw new ConflictException('The venue is already booked for an overlapping exam sitting');
        const [row] = await tx.insert(sittings).values({ ...dto, windowId, createdBy: actorId }).returning();
        await this.audit.record({
          action: 'assessment.exam_sitting.created', targetType: 'exam_sitting', targetId: row.id, actorId,
          newState: { ...dto, windowId },
        }, tx);
        return row;
      }, { isolationLevel: 'read committed' });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('This assessment already has a sitting in the selected window');
      throw error;
    }
  }

  async publish(windowId: string, actorId: string) {
    return this.db.transaction(async tx => {
      await this.lockDraftWindow(tx, windowId);
      const [scheduled] = await tx.select({ id: sittings.id }).from(sittings).where(eq(sittings.windowId, windowId)).limit(1);
      if (!scheduled) throw new BadRequestException('Add a sitting before publishing the timetable');
      const [row] = await tx.update(windows).set({ status: 'published', publishedBy: actorId, publishedAt: new Date() })
        .where(eq(windows.id, windowId)).returning();
      await this.audit.record({
        action: 'assessment.exam_window.published', targetType: 'exam_window', targetId: windowId, actorId,
        previousState: { status: 'draft' }, newState: { status: 'published' },
      }, tx);
      return row;
    });
  }

  private async lockDraftWindow(tx: Db, windowId: string) {
    const [window] = await tx.select().from(windows).where(eq(windows.id, windowId)).limit(1).for('update');
    if (!window) throw new NotFoundException('Exam window not found');
    if (window.status !== 'draft') throw new ConflictException('The exam timetable is already published');
    return window;
  }
}
