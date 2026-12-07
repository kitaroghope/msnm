import { BadRequestException, ConflictException } from '@nestjs/common';
import { ExamCandidatesService } from './exam-candidates.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

describe('Exam candidate workflow', () => {
  const failedAttempt = {
    id: 'attempt-1',
    studentId: 'student-1',
    courseUnitId: 'unit-1',
    courseOfferingId: 'old-offering',
    courseRegistrationId: 'registration-1',
    attemptNumber: 1,
    attemptType: 'first_attempt',
    attemptStatus: 'failed',
  };

  function build(selects: any[][] = [], updates: any[][] = [], inserts: any[][] = []) {
    const { db } = createFakeDb({ selects, updates, inserts });
    const teaching = {
      getCourseAttemptSummary: jest.fn(async () => failedAttempt),
      isAttemptCompatibleWithOffering: jest.fn(async () => true),
      getExamVenue: jest.fn(async () => ({ id: 'venue', name: 'Hall', capacity: 2 })),
      listStudentAttempts: jest.fn(async () => []),
      createExamRetakeAttempt: jest.fn(async () => ({ ...failedAttempt, id: 'attempt-2', attemptNumber: 2 })),
      assignExamAttemptOffering: jest.fn(async () => undefined),
    };
    const identity = { getStudentSummary: jest.fn(async () => ({ studentNumber: 'S1', fullName: 'Student One' })) };
    const approvals = { request: jest.fn(async () => ({})), decide: jest.fn(async () => ({})) };
    const spy = createAuditSpy();
    const service = new ExamCandidatesService(db, teaching as any, identity as any, approvals as any, spy.audit);
    return { db, teaching, approvals, spy, service };
  }

  it('refuses a retake request unless the prior attempt failed', async () => {
    const { db, teaching, service } = build();
    teaching.getCourseAttemptSummary.mockResolvedValueOnce({ ...failedAttempt, attemptStatus: 'passed' });

    await expect(service.request({
      candidateType: 'retake', originalAttemptId: failedAttempt.id, reason: 'Repeat the paper',
    }, 'staff')).rejects.toThrow('failed prior attempt');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses a special candidate in a regular sitting', async () => {
    const sitting = {
      sitting: { id: 'sitting', venueId: 'venue', examDate: '2026-12-01', startTime: '09:00', endTime: '11:00' },
      window: { id: 'window', windowType: 'regular', status: 'published' },
      courseOfferingId: 'current-offering',
    };
    const { db, teaching, service } = build([[sitting]]);
    teaching.getCourseAttemptSummary.mockResolvedValueOnce({ ...failedAttempt, attemptStatus: 'deferred' });

    await expect(service.request({
      candidateType: 'special', originalAttemptId: failedAttempt.id, examSittingId: 'sitting', reason: 'Approved absence',
    }, 'staff')).rejects.toThrow(BadRequestException);
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('creates a linked retake attempt when approval is granted without a sitting', async () => {
    const request = {
      id: 'candidate-1', candidateType: 'retake', studentId: failedAttempt.studentId,
      originalAttemptId: failedAttempt.id, examSittingId: null, status: 'pending', requestedBy: 'requester',
    };
    const claimed = { ...request, status: 'approved_pending_placement' };
    const { db, teaching, approvals, spy, service } = build([[request]], [[claimed]]);

    await expect(service.decide(request.id, { decision: 'approved' }, 'reviewer')).resolves.toMatchObject({
      status: 'approved_pending_placement',
      courseAttemptId: 'attempt-2',
    });
    expect(teaching.createExamRetakeAttempt).toHaveBeenCalledWith(failedAttempt.id, 'reviewer', db);
    expect(approvals.decide).toHaveBeenCalledWith(expect.objectContaining({
      targetType: 'exam_candidate', requirePending: true,
    }), db);
    expect(spy.record).toHaveBeenCalledWith(expect.objectContaining({
      action: 'assessment.exam_candidate.approved_pending_placement',
    }), db);
  });

  it('requires a rejection reason before changing candidate state', async () => {
    const { db, approvals, service } = build();

    await expect(service.decide('candidate-1', {
      decision: 'rejected', decisionReason: ' ',
    }, 'reviewer')).rejects.toThrow('A rejection must state its reason');
    expect(db.update).not.toHaveBeenCalled();
    expect(approvals.decide).not.toHaveBeenCalled();
  });

  it('refuses placement when the sitting is already at venue capacity', async () => {
    const candidate = {
      id: 'candidate-1', candidateType: 'retake', studentId: failedAttempt.studentId,
      originalAttemptId: failedAttempt.id, courseAttemptId: 'attempt-2',
      status: 'approved_pending_placement',
    };
    const context = {
      sitting: { id: 'sitting', venueId: 'venue', examDate: '2026-12-01', startTime: '09:00', endTime: '11:00' },
      window: { id: 'window', windowType: 'regular', status: 'published' },
      courseOfferingId: 'current-offering',
    };
    const { db, service } = build([[candidate], [context], [{ id: 'one' }, { id: 'two' }]]);

    await expect(service.place(candidate.id, { examSittingId: 'sitting' }, 'reviewer'))
      .rejects.toThrow(ConflictException);
    expect(db.update).not.toHaveBeenCalled();
  });
});
