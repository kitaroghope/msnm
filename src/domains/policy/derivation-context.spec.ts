import { GraduationDecisionsService } from './graduation-decisions.service';
import { ProgressEvaluationsService } from './progress-evaluations.service';
import { ExamEligibilityService } from './exam-eligibility.service';
import { AcademicStandingService } from './academic-standing.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 1: stored derived objects must preserve their generation logic. A
 * graduation decision disputed years later cannot be justified by re-running
 * today's evaluation against data that has since changed — the inputs and the
 * threshold that were actually applied have to be on the row.
 *
 * These tests pin the snapshot, not the outcome.
 */
describe('Derived policy records keep their derivation context', () => {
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
  const finance: any = {
    getStudentBalance: jest.fn(async () => ({ totalOutstanding: 250_000, hasOverdueInvoice: true, currencyCode: 'UGX' })),
  };
  const identity: any = {
    getStudentSummary: jest.fn(async () => ({ id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' })),
  };

  beforeEach(() => jest.clearAllMocks());

  it('records the finance inputs behind an exam-eligibility decision', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'rule-1', code: 'FIN-CLEAR', ruleType: 'finance_clearance', ruleScope: 'institution_wide', status: 'active' }]],
      inserts: [[{ id: 'elig-1', eligibilityStatus: 'ineligible' }]],
    });
    const values = jest.fn((v: any) => {
      captured = v;
      return { returning: jest.fn(async () => [{ id: 'elig-1', eligibilityStatus: 'ineligible' }]) };
    });
    let captured: any;
    db.insert = jest.fn(() => ({ values }));

    const spy = createAuditSpy();
    const service = new ExamEligibilityService(db, academicLifecycle, finance, spy.audit, identity);

    await service.evaluate({ studentId: 'student-1', semesterId: 'sem-1', examAccessRuleId: 'rule-1' }, 'staff-1');

    expect(captured.derivationContext).toMatchObject({
      rule: { code: 'FIN-CLEAR', ruleType: 'finance_clearance' },
      inputs: { totalOutstanding: 250_000, hasOverdueInvoice: true, threshold: 0 },
      outcome: 'ineligible',
    });
  });

  it('records the per-attempt outcomes and threshold behind a progression decision', async () => {
    const outcomes: Record<string, any> = {
      'attempt-1': { courseAttemptId: 'attempt-1', courseUnitId: 'unit-1', gradeCode: 'F', resultStatus: 'failed' },
      'attempt-2': { courseAttemptId: 'attempt-2', courseUnitId: 'unit-2', gradeCode: 'F', resultStatus: 'failed' },
    };
    const assessment: any = { getPublishedResult: jest.fn(async (id: string) => outcomes[id]) };

    let captured: any;
    const { db } = createFakeDb();
    db.insert = jest.fn(() => ({
      values: jest.fn((v: any) => {
        captured = v;
        return { returning: jest.fn(async () => [{ id: 'progress-1', evaluationStatus: 'repeat_required' }]) };
      }),
    }));

    const spy = createAuditSpy();
    const service = new ProgressEvaluationsService(db, assessment, spy.audit, academicLifecycle);

    await service.evaluate(
      {
        studentId: 'student-1',
        programEnrollmentId: 'enroll-1',
        semesterId: 'sem-1',
        courseAttemptIds: ['attempt-1', 'attempt-2'],
      },
      'staff-1',
    );

    expect(captured.derivationContext).toMatchObject({
      thresholds: { failedForRepeat: 2 },
      failedCount: 2,
      outcome: 'repeat_required',
    });
    expect(captured.derivationContext.attempts).toHaveLength(2);
    expect(captured.derivationContext.attempts[0]).toMatchObject({ courseUnitId: 'unit-1', resultStatus: 'failed' });
  });

  it('records the prior standing history that escalated a warning to probation', async () => {
    let captured: any;
    const { db } = createFakeDb({
      selects: [
        [
          {
            id: 'progress-1',
            studentId: 'student-1',
            programEnrollmentId: 'enroll-1',
            semesterId: 'sem-1',
            evaluationStatus: 'repeat_required',
            evaluationDate: new Date('2026-06-01'),
          },
        ],
        [{ id: 'standing-0', standingStatus: 'warning' }],
      ],
    });
    db.insert = jest.fn(() => ({
      values: jest.fn((v: any) => {
        captured = v;
        return { returning: jest.fn(async () => [{ id: 'standing-1', standingStatus: 'probation' }]) };
      }),
    }));

    const spy = createAuditSpy();
    const service = new AcademicStandingService(db, spy.audit);

    await service.deriveFromProgressEvaluation('progress-1', 'staff-1');

    expect(captured.derivationContext).toMatchObject({
      progressEvaluation: { id: 'progress-1', evaluationStatus: 'repeat_required' },
      priorStandingStatuses: ['warning'],
      escalationRule: 'repeat_after_warning_or_probation',
      outcome: 'probation',
    });
  });

  it('records the clearance test and the values behind a graduation decision', async () => {
    const standing: any = {
      getLatestForEnrollment: jest.fn(async () => ({
        id: 'standing-1',
        standingStatus: 'probation',
        effectiveDate: new Date('2026-06-01'),
      })),
    };
    let captured: any;
    const { db } = createFakeDb();
    db.insert = jest.fn(() => ({
      values: jest.fn((v: any) => {
        captured = v;
        return { returning: jest.fn(async () => [{ id: 'grad-1', decisionStatus: 'pending' }]) };
      }),
    }));

    const spy = createAuditSpy();
    const service = new GraduationDecisionsService(db, finance, spy.audit, standing, academicLifecycle, {
      decide: jest.fn(),
    } as any);

    await service.evaluate({ studentId: 'student-1', programEnrollmentId: 'enroll-1' }, 'staff-1');

    expect(captured.derivationContext).toMatchObject({
      rules: { requiresZeroBalance: true, acceptedStanding: ['good_standing', 'cleared'] },
      finance: { totalOutstanding: 250_000, hasOverdueInvoice: true },
      standing: { id: 'standing-1', standingStatus: 'probation' },
      outcome: 'pending',
    });
  });
});
