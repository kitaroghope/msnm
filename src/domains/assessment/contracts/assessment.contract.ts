/**
 * Public contract for the Assessment domain. Finance (retake fees), Policy
 * (eligibility/standing), and Reporting depend on this, never on the
 * marks/results tables directly.
 */
export const ASSESSMENT_CONTRACT = Symbol('ASSESSMENT_CONTRACT');

export interface PublishedResultSummary {
  courseAttemptId: string;
  studentId: string;
  courseUnitId: string;
  gradeCode: string;
  gradePoint: number | null;
  resultStatus: string;
}

export interface AssessmentContract {
  getPublishedResult(courseAttemptId: string): Promise<PublishedResultSummary | null>;
  listPublishedResultsForStudent(studentId: string): Promise<PublishedResultSummary[]>;
}
