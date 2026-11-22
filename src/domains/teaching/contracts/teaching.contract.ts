/**
 * Public contract for the Teaching domain. Assessment depends on this,
 * never on courseOfferings/courseRegistrations/courseAttempts tables directly.
 */
export const TEACHING_CONTRACT = Symbol('TEACHING_CONTRACT');

export interface CourseOfferingSummary {
  id: string;
  courseUnitId: string;
  semesterId: string;
  status: string;
}

export interface CourseAttemptSummary {
  id: string;
  studentId: string;
  courseUnitId: string;
  courseOfferingId: string | null;
  attemptNumber: number;
  attemptStatus: string;
}

/**
 * An attempt's outcome. Assessment owns the result that decides it, but
 * `course_attempts` is a Teaching table, so Assessment reports the outcome
 * through this contract instead of writing the table directly.
 */
export interface AttemptOutcomeInput {
  courseAttemptId: string;
  attemptStatus: string; // passed|failed|deferred|incomplete|withdrawn
  notes?: string | null;
  updatedBy: string;
}

export interface TeachingContract {
  getCourseOfferingSummary(courseOfferingId: string): Promise<CourseOfferingSummary | null>;
  getLatestAttempt(studentId: string, courseUnitId: string): Promise<CourseAttemptSummary | null>;
  getCourseAttemptSummary(courseAttemptId: string): Promise<CourseAttemptSummary | null>;
  /**
   * Records the outcome of an attempt. Called by Assessment when a result is
   * approved, so `attempt_status` reflects reality instead of staying
   * `in_progress` forever — registration's prerequisite check depends on it.
   *
   * `tx` lets the caller pass its own transaction so the attempt outcome and
   * the result commit together.
   */
  recordAttemptOutcome(input: AttemptOutcomeInput, tx?: unknown): Promise<CourseAttemptSummary>;
}
