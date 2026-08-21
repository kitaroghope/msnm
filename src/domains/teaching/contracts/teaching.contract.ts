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

export interface TeachingContract {
  getCourseOfferingSummary(courseOfferingId: string): Promise<CourseOfferingSummary | null>;
  getLatestAttempt(studentId: string, courseUnitId: string): Promise<CourseAttemptSummary | null>;
  getCourseAttemptSummary(courseAttemptId: string): Promise<CourseAttemptSummary | null>;
}
