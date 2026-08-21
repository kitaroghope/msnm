/**
 * Public contract for the Policy domain. Reporting depends on this, never
 * on examEligibility/academicStanding/graduationDecisions tables directly.
 */
export const POLICY_CONTRACT = Symbol('POLICY_CONTRACT');

export interface GraduationStatusSummary {
  studentId: string;
  decisionStatus: string;
  decisionDate: Date;
  classificationReference: string | null;
}

export interface PolicyContract {
  getLatestGraduationDecision(studentId: string, programEnrollmentId: string): Promise<GraduationStatusSummary | null>;
}
