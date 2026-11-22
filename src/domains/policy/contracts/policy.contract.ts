/**
 * Public contract for the Policy domain. Reporting depends on this, never
 * on examEligibility/academicStanding/graduationDecisions tables directly.
 *
 * Phase 1's baseline lists "eligibility, standing, progression, graduation"
 * as the policy surface; all four are exposed here.
 */
export const POLICY_CONTRACT = Symbol('POLICY_CONTRACT');

export type ExamEligibilityStatus =
  | 'eligible'
  | 'ineligible'
  | 'conditionally_eligible'
  | 'pending'
  | 'overridden';

export interface ExamEligibilitySummary {
  id: string;
  studentId: string;
  semesterId: string;
  courseOfferingId: string | null;
  eligibilityStatus: ExamEligibilityStatus | string;
  isOverride: boolean;
  evaluationDate: Date;
}

export type AcademicStandingStatus =
  | 'good_standing'
  | 'warning'
  | 'probation'
  | 'suspended'
  | 'withdrawn'
  | 'cleared';

export interface AcademicStandingSummary {
  id: string;
  studentId: string;
  programEnrollmentId: string;
  semesterId: string;
  standingStatus: AcademicStandingStatus | string;
  effectiveDate: Date;
}

export type ProgressEvaluationStatus =
  | 'progressing'
  | 'conditional_progress'
  | 'repeat_required'
  | 'probation'
  | 'exclusion_recommended'
  | 'completed';

export interface ProgressEvaluationSummary {
  id: string;
  studentId: string;
  programEnrollmentId: string;
  semesterId: string;
  evaluationStatus: ProgressEvaluationStatus | string;
  evaluationDate: Date;
}

export interface GraduationStatusSummary {
  studentId: string;
  decisionStatus: string;
  decisionDate: Date;
  classificationReference: string | null;
}

export interface PolicyContract {
  /** Exam access for a student in a semester (latest evaluation). */
  getLatestExamEligibility(studentId: string, semesterId: string): Promise<ExamEligibilitySummary | null>;
  /** The student's most recent academic standing. */
  getCurrentAcademicStanding(studentId: string): Promise<AcademicStandingSummary | null>;
  /** The most recent progression decision for an enrollment. */
  getLatestProgressEvaluation(
    studentId: string,
    programEnrollmentId: string,
  ): Promise<ProgressEvaluationSummary | null>;
  /** The board's graduation decision for an enrollment. */
  getLatestGraduationDecision(
    studentId: string,
    programEnrollmentId: string,
  ): Promise<GraduationStatusSummary | null>;
}
