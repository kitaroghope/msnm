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
  courseRegistrationId: string;
  attemptType: string;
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
  listBillableCourseUnits(semesterRegistrationId: string, studentId: string): Promise<{
    courseUnitId: string;
    creditUnits: number;
  }[]>;
  getCourseOfferingSummary(courseOfferingId: string): Promise<CourseOfferingSummary | null>;
  getExamVenue(venueId: string): Promise<{ id: string; name: string; capacity: number | null } | null>;
  getLatestAttempt(studentId: string, courseUnitId: string): Promise<CourseAttemptSummary | null>;
  getCourseAttemptSummary(courseAttemptId: string): Promise<CourseAttemptSummary | null>;
  listStudentAttempts(studentId: string): Promise<Array<CourseAttemptSummary & { courseCode: string | null; courseTitle: string | null }>>;
  isAttemptCompatibleWithOffering(courseAttemptId: string, courseOfferingId: string): Promise<boolean>;
  createExamRetakeAttempt(priorAttemptId: string, actorId: string, tx: unknown): Promise<CourseAttemptSummary>;
  assignExamAttemptOffering(courseAttemptId: string, courseOfferingId: string, actorId: string, tx: unknown): Promise<void>;
  /** Pins assessment activity to the attempt in the same transaction as the first mark. */
  startAttemptAssessment(courseAttemptId: string, tx: unknown): Promise<void>;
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
