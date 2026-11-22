import { ExamEligibilityService } from './exam-eligibility.service';
import { ProgressEvaluationsService } from './progress-evaluations.service';
import { AcademicStandingService } from './academic-standing.service';
import { GraduationDecisionsService } from './graduation-decisions.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 1's audit foundation requires traceable activity for academic status
 * changes and graduation decisions. Policy was writing none of it, so a
 * graduation decision left no entry in the append-only trail.
 *
 * These tests pin the audit events, not the evaluation outcomes.
 */
describe('Policy audit trail', () => {
  const finance: any = {
    getStudentBalance: jest.fn(async () => ({ totalOutstanding: 0, currencyCode: 'UGX' })),
  };
  const identity: any = {
    getStudentSummary: jest.fn(async () => ({ id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' })),
  };
  const academicLifecycle: any = {
    isStudentActiveInSemester: jest.fn(async () => ({ isRegistered: true, status: 'approved' })),
    getProgramEnrollmentSummary: jest.fn(async () => ({
      id: 'enroll-1',
      studentId: 'student-1',
      programId: 'program-1',
      status: 'active',
      isCurrent: true,
    })),
  };
  const assessment: any = {
    getPublishedResult: jest.fn(async () => ({
      courseAttemptId: 'attempt-1',
      courseUnitId: 'unit-1',
      gradeCode: 'C',
      resultStatus: 'passed',
    })),
  };

  beforeEach(() => jest.clearAllMocks());

  it('records an evaluation event for exam eligibility', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'rule-1', ruleType: 'registration_required' }]],
      inserts: [[{ id: 'elig-1', eligibilityStatus: 'eligible' }]],
    });
    const spy = createAuditSpy();
    const service = new ExamEligibilityService(db, academicLifecycle, finance, spy.audit, identity);

    await service.evaluate(
      { studentId: 'student-1', semesterId: 'sem-1', examAccessRuleId: 'rule-1' },
      'staff-1',
    );

    expect(spy.actions()).toContain('policy.exam_eligibility.evaluated');
    expect(spy.record.mock.calls[0][0]).toMatchObject({
      action: 'policy.exam_eligibility.evaluated',
      targetType: 'exam_eligibility',
      targetId: 'elig-1',
    });
  });

  it('records an override event with the reasoning attached', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'elig-1', eligibilityStatus: 'ineligible', isOverride: false }]],
      updates: [[{ id: 'elig-1', eligibilityStatus: 'overridden', isOverride: true }]],
    });
    const spy = createAuditSpy();
    const service = new ExamEligibilityService(db, academicLifecycle, finance, spy.audit, identity);

    await service.override('elig-1', { overrideReason: 'Sponsorship letter accepted' }, 'staff-1');

    expect(spy.actions()).toContain('policy.exam_eligibility.overridden');
    expect(spy.record.mock.calls[0][0].reason).toBe('Sponsorship letter accepted');
    expect(spy.record.mock.calls[0][0].previousState).toMatchObject({ eligibilityStatus: 'ineligible' });
  });

  it('records an evaluation event for progress evaluations', async () => {
    const { db } = createFakeDb({ inserts: [[{ id: 'progress-1', evaluationStatus: 'progressing' }]] });
    const spy = createAuditSpy();
    const service = new ProgressEvaluationsService(db, assessment, spy.audit, academicLifecycle);

    await service.evaluate(
      {
        studentId: 'student-1',
        programEnrollmentId: 'enroll-1',
        semesterId: 'sem-1',
        courseAttemptIds: ['attempt-1'],
      },
      'staff-1',
    );

    expect(spy.actions()).toContain('policy.progress_evaluated');
  });

  it('records an event when academic standing is derived', async () => {
    const { db } = createFakeDb({
      selects: [
        [
          {
            id: 'progress-1',
            studentId: 'student-1',
            programEnrollmentId: 'enroll-1',
            semesterId: 'sem-1',
            evaluationStatus: 'repeat_required',
          },
        ],
        [],
      ],
      inserts: [[{ id: 'standing-1', standingStatus: 'warning' }]],
    });
    const spy = createAuditSpy();
    const service = new AcademicStandingService(db, spy.audit);

    await service.deriveFromProgressEvaluation('progress-1', 'staff-1');

    expect(spy.actions()).toContain('policy.standing.derived');
  });

  it('records evaluation and approval as separate events for a graduation decision', async () => {
    const evaluateDb = createFakeDb({ inserts: [[{ id: 'grad-1', decisionStatus: 'eligible_for_review' }]] });
    const evaluateSpy = createAuditSpy();
    const standing: any = { getLatestForEnrollment: jest.fn(async () => ({ standingStatus: 'good_standing' })) };
    const evaluateService = new GraduationDecisionsService(
      evaluateDb.db,
      finance,
      evaluateSpy.audit,
      standing,
      academicLifecycle,
      { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any,
    );

    await evaluateService.evaluate(
      { studentId: 'student-1', programEnrollmentId: 'enroll-1' },
      'staff-1',
    );
    expect(evaluateSpy.actions()).toContain('policy.graduation.evaluated');

    const approveDb = createFakeDb({
      selects: [[{ id: 'grad-1', decisionStatus: 'eligible_for_review', decisionReason: null }]],
      updates: [[{ id: 'grad-1', decisionStatus: 'approved', classificationReference: 'first_class' }]],
    });
    const approveSpy = createAuditSpy();
    const approveService = new GraduationDecisionsService(approveDb.db, finance, approveSpy.audit, standing, academicLifecycle, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    await approveService.approve('grad-1', { decisionStatus: 'approved' }, 'board-1');
    expect(approveSpy.actions()).toContain('policy.graduation.approved');
    expect(approveSpy.record.mock.calls[0][0].previousState).toMatchObject({
      decisionStatus: 'eligible_for_review',
    });
  });
});
