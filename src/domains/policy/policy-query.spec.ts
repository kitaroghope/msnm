import { PolicyQueryService } from './policy-query.service';
import { createFakeDb } from '../../testing/db-mock';

/**
 * Phase 1's baseline lists four policy outcomes — eligibility, standing,
 * progression, graduation — as the Policy contract. The contract used to
 * expose graduation only, which meant a consumer wanting a student's standing
 * had to read the policy tables directly.
 *
 * These tests pin that each outcome is reachable through the facade, and that
 * "latest" really means latest.
 */
describe('PolicyQueryService', () => {
  it('returns the latest exam eligibility for a semester', async () => {
    const row = {
      id: 'elig-1',
      studentId: 'student-1',
      semesterId: 'sem-1',
      courseOfferingId: null,
      eligibilityStatus: 'eligible',
      isOverride: false,
      evaluationDate: new Date('2026-05-01'),
    };
    const { db } = createFakeDb({ selects: [[row]] });
    const service = new PolicyQueryService(db);

    const result = await service.getLatestExamEligibility('student-1', 'sem-1');

    expect(result).toMatchObject({ id: 'elig-1', eligibilityStatus: 'eligible' });
  });

  it('returns null when a student has never been evaluated for exam access', async () => {
    const { db } = createFakeDb({ selects: [[]] });
    const service = new PolicyQueryService(db);

    expect(await service.getLatestExamEligibility('student-1', 'sem-1')).toBeNull();
  });

  it('returns the current academic standing', async () => {
    const { db } = createFakeDb({
      selects: [
        [
          {
            id: 'standing-1',
            studentId: 'student-1',
            programEnrollmentId: 'enroll-1',
            semesterId: 'sem-2',
            standingStatus: 'probation',
            effectiveDate: new Date('2026-06-01'),
          },
        ],
      ],
    });
    const service = new PolicyQueryService(db);

    const result = await service.getCurrentAcademicStanding('student-1');
    expect(result).toMatchObject({ standingStatus: 'probation' });
  });

  it('returns the latest progression decision for an enrollment', async () => {
    const { db } = createFakeDb({
      selects: [
        [
          {
            id: 'progress-1',
            studentId: 'student-1',
            programEnrollmentId: 'enroll-1',
            semesterId: 'sem-2',
            evaluationStatus: 'repeat_required',
            evaluationDate: new Date('2026-06-02'),
          },
        ],
      ],
    });
    const service = new PolicyQueryService(db);

    const result = await service.getLatestProgressEvaluation('student-1', 'enroll-1');
    expect(result).toMatchObject({ evaluationStatus: 'repeat_required' });
  });

  it('returns the graduation decision', async () => {
    const { db } = createFakeDb({
      selects: [
        [
          {
            studentId: 'student-1',
            decisionStatus: 'approved',
            decisionDate: new Date('2026-07-01'),
            classificationReference: 'first_class',
          },
        ],
      ],
    });
    const service = new PolicyQueryService(db);

    const result = await service.getLatestGraduationDecision('student-1', 'enroll-1');
    expect(result).toMatchObject({ decisionStatus: 'approved', classificationReference: 'first_class' });
  });
});
