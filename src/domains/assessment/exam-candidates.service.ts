import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gt, inArray, lt, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { APPROVAL_CONTRACT, ApprovalContract } from '../../platform/approval/contracts/approval.contract';
import { AuditService } from '../../platform/audit/audit.service';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';
import { TEACHING_CONTRACT, TeachingContract } from '../teaching/contracts/teaching.contract';
import { DecideExamCandidateDto, PlaceExamCandidateDto, RequestExamCandidateDto } from './dto/exam-timetable.dto';

type Db = NodePgDatabase<typeof schema>;
const {
  examCandidates: candidates,
  examSittings: sittings,
  examWindows: windows,
  assessmentComponents: components,
} = schema;
const targetType = 'exam_candidate';

function duplicate(error: unknown) {
  const failure = error as { code?: string; cause?: { code?: string } };
  return failure.code === '23505' || failure.cause?.code === '23505';
}

@Injectable()
export class ExamCandidatesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(TEACHING_CONTRACT) private readonly teaching: TeachingContract,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
    @Inject(APPROVAL_CONTRACT) private readonly approvals: ApprovalContract,
    private readonly audit: AuditService,
  ) {}

  async request(dto: RequestExamCandidateDto, actorId: string) {
    const attempt = await this.requireEligibleAttempt(dto.originalAttemptId, dto.candidateType);
    if (dto.examSittingId) await this.validatePlacement(attempt.studentId, attempt.id, dto.candidateType, dto.examSittingId);
    try {
      return await this.db.transaction(async tx => {
        const [row] = await tx.insert(candidates).values({
          candidateType: dto.candidateType,
          studentId: attempt.studentId,
          originalAttemptId: attempt.id,
          examSittingId: dto.examSittingId,
          reason: dto.reason.trim(),
          requestedBy: actorId,
        }).returning();
        await this.approvals.request({
          targetType, targetId: row.id, requestedBy: actorId, reason: row.reason,
        }, tx);
        await this.audit.record({
          action: 'assessment.exam_candidate.requested',
          targetType,
          targetId: row.id,
          actorId,
          reason: row.reason,
          newState: {
            candidateType: row.candidateType,
            originalAttemptId: row.originalAttemptId,
            examSittingId: row.examSittingId,
            status: row.status,
          },
        }, tx);
        return row;
      });
    } catch (error) {
      if (duplicate(error)) throw new ConflictException('An active exam request already exists for this attempt');
      throw error;
    }
  }

  async list(windowId?: string) {
    const rows = windowId
      ? await this.db.select({ candidate: candidates }).from(candidates)
          .innerJoin(sittings, eq(sittings.id, candidates.examSittingId))
          .where(eq(sittings.windowId, windowId)).orderBy(candidates.requestedAt)
      : (await this.db.select().from(candidates)
          .where(inArray(candidates.status, ['pending', 'approved_pending_placement']))
          .orderBy(candidates.requestedAt)).map(candidate => ({ candidate }));
    return Promise.all(rows.map(async ({ candidate }) => {
      const [student, attempts] = await Promise.all([
        this.identity.getStudentSummary(candidate.studentId),
        this.teaching.listStudentAttempts(candidate.studentId),
      ]);
      const attempt = attempts.find(row => row.id === candidate.originalAttemptId);
      return {
        ...candidate,
        studentNumber: student?.studentNumber ?? null,
        fullName: student?.fullName ?? null,
        courseCode: attempt?.courseCode ?? null,
        courseTitle: attempt?.courseTitle ?? null,
        originalAttemptNumber: attempt?.attemptNumber ?? null,
      };
    }));
  }

  async decide(id: string, dto: DecideExamCandidateDto, actorId: string) {
    const reason = dto.decisionReason?.trim();
    if (dto.decision === 'rejected' && !reason) throw new BadRequestException('A rejection must state its reason');
    const [request] = await this.db.select().from(candidates).where(eq(candidates.id, id)).limit(1);
    if (!request) throw new NotFoundException('Exam candidate request not found');
    if (request.status !== 'pending') throw new ConflictException('This exam candidate request has already been decided');
    const attempt = await this.requireEligibleAttempt(request.originalAttemptId, request.candidateType as 'retake' | 'special');
    return this.db.transaction(async tx => {
      if (dto.decision === 'approved' && request.examSittingId) {
        await this.lockCandidateSchedule(tx, attempt.studentId, request.examSittingId);
        await this.validatePlacement(attempt.studentId, attempt.id, request.candidateType, request.examSittingId, tx);
      }
      const [claimed] = await tx.update(candidates).set({
        status: dto.decision === 'approved'
          ? request.examSittingId ? 'booked' : 'approved_pending_placement'
          : 'rejected',
        decidedBy: actorId,
        decidedAt: new Date(),
        updatedAt: new Date(),
      }).where(and(eq(candidates.id, id), eq(candidates.status, 'pending'))).returning();
      if (!claimed) throw new ConflictException('This exam candidate request has already been decided');
      let courseAttemptId = request.originalAttemptId;
      if (dto.decision === 'approved' && request.candidateType === 'retake') {
        const retake = await this.teaching.createExamRetakeAttempt(request.originalAttemptId, actorId, tx);
        courseAttemptId = retake.id;
      }
      if (dto.decision === 'approved' && request.examSittingId) {
        await this.placeAttempt(courseAttemptId, request.examSittingId, actorId, tx);
      }
      await tx.update(candidates).set({ courseAttemptId }).where(eq(candidates.id, id));
      await this.approvals.decide({
        targetType,
        targetId: id,
        decision: dto.decision,
        decidedBy: actorId,
        decisionReason: reason,
        requirePending: true,
      }, tx);
      await this.audit.record({
        action: 'assessment.exam_candidate.' + claimed.status,
        targetType,
        targetId: id,
        actorId,
        reason,
        previousState: { status: 'pending' },
        newState: {
          status: claimed.status,
          candidateType: claimed.candidateType,
          courseAttemptId,
          examSittingId: claimed.examSittingId,
        },
      }, tx);
      return { ...claimed, courseAttemptId };
    });
  }

  async place(id: string, dto: PlaceExamCandidateDto, actorId: string) {
    const [candidate] = await this.db.select().from(candidates).where(eq(candidates.id, id)).limit(1);
    if (!candidate) throw new NotFoundException('Exam candidate request not found');
    if (candidate.status !== 'approved_pending_placement' || !candidate.courseAttemptId) {
      throw new ConflictException('Only an approved candidate awaiting placement can be booked');
    }
    return this.db.transaction(async tx => {
      await this.lockCandidateSchedule(tx, candidate.studentId, dto.examSittingId);
      await this.validatePlacement(
        candidate.studentId, candidate.originalAttemptId, candidate.candidateType, dto.examSittingId, tx,
      );
      const [claimed] = await tx.update(candidates).set({
        examSittingId: dto.examSittingId,
        status: 'booked',
        updatedAt: new Date(),
      }).where(and(eq(candidates.id, id), eq(candidates.status, 'approved_pending_placement'))).returning();
      if (!claimed) throw new ConflictException('The candidate is no longer awaiting placement');
      await this.placeAttempt(candidate.courseAttemptId!, dto.examSittingId, actorId, tx);
      await this.audit.record({
        action: 'assessment.exam_candidate.placed',
        targetType,
        targetId: id,
        actorId,
        previousState: { status: 'approved_pending_placement', examSittingId: null },
        newState: { status: 'booked', examSittingId: dto.examSittingId },
      }, tx);
      return claimed;
    });
  }

  private async requireEligibleAttempt(id: string, candidateType: 'retake' | 'special') {
    const attempt = await this.teaching.getCourseAttemptSummary(id);
    if (!attempt) throw new NotFoundException('Original course attempt not found');
    if (candidateType === 'retake' && attempt.attemptStatus !== 'failed') {
      throw new BadRequestException('A retake request requires a failed prior attempt');
    }
    if (candidateType === 'special' && !['in_progress', 'deferred', 'incomplete'].includes(attempt.attemptStatus)) {
      throw new BadRequestException('A special exam requires an incomplete, deferred, or in-progress original attempt');
    }
    return attempt;
  }

  private async sittingContext(id: string, db: Db = this.db) {
    const [row] = await db.select({
      sitting: sittings,
      window: windows,
      courseOfferingId: components.courseOfferingId,
    }).from(sittings)
      .innerJoin(windows, eq(windows.id, sittings.windowId))
      .innerJoin(components, eq(components.id, sittings.assessmentComponentId))
      .where(eq(sittings.id, id)).limit(1);
    if (!row) throw new NotFoundException('Exam sitting not found');
    if (row.window.status !== 'published') throw new BadRequestException('Candidates can only be booked into a published timetable');
    return row;
  }

  private async validatePlacement(
    studentId: string,
    originalAttemptId: string,
    candidateType: string,
    sittingId: string,
    db: Db = this.db,
  ) {
    const context = await this.sittingContext(sittingId, db);
    const requiredWindow = candidateType === 'retake' ? 'regular' : 'special';
    if (context.window.windowType !== requiredWindow) {
      throw new BadRequestException(candidateType === 'retake'
        ? 'Retake candidates must join a regular exam sitting'
        : 'Missed or special candidates must use a special exam sitting');
    }
    if (!await this.teaching.isAttemptCompatibleWithOffering(originalAttemptId, context.courseOfferingId)) {
      throw new BadRequestException('The exam sitting does not match the candidate’s course attempt');
    }
    const venue = await this.teaching.getExamVenue(context.sitting.venueId);
    if (venue?.capacity != null) {
      const booked = await db.select({ id: candidates.id }).from(candidates)
        .where(and(eq(candidates.examSittingId, sittingId), eq(candidates.status, 'booked')));
      if (booked.length >= venue.capacity) throw new ConflictException('The exam venue has reached its candidate capacity');
    }
    const [clash] = await db.select({ id: candidates.id }).from(candidates)
      .innerJoin(sittings, eq(sittings.id, candidates.examSittingId))
      .where(and(
        eq(candidates.studentId, studentId),
        eq(candidates.status, 'booked'),
        eq(sittings.examDate, context.sitting.examDate),
        lt(sittings.startTime, context.sitting.endTime),
        gt(sittings.endTime, context.sitting.startTime),
      )).limit(1);
    if (clash) throw new ConflictException('The student already has an overlapping exam booking');
  }

  private async placeAttempt(courseAttemptId: string, sittingId: string, actorId: string, tx: Db) {
    const context = await this.sittingContext(sittingId, tx);
    await this.teaching.assignExamAttemptOffering(courseAttemptId, context.courseOfferingId, actorId, tx);
  }

  private async lockCandidateSchedule(tx: Db, studentId: string, sittingId: string) {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'assessment:exam-student:' + studentId}, 0))`);
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'assessment:exam-sitting:' + sittingId}, 0))`);
  }
}
