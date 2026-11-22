/**
 * Public contract for the Academic Lifecycle domain. Other domains (Finance,
 * Curriculum, Policy, ...) depend on this interface, never on the
 * programs/semesters/programEnrollments/semesterRegistrations tables directly.
 */
export const ACADEMIC_LIFECYCLE_CONTRACT = Symbol('ACADEMIC_LIFECYCLE_CONTRACT');

export interface SemesterRegistrationStatus {
  isRegistered: boolean;
  status: string;
  financialClearanceStatus: string;
  academicClearanceStatus: string;
}

export interface SemesterRegistrationSummary {
  id: string;
  studentId: string;
  programEnrollmentId: string;
  semesterId: string;
  status: string;
}

export interface SemesterSummary {
  id: string;
  code: string;
  status: string;
}

export interface ProgramEnrollmentSummary {
  id: string;
  studentId: string;
  programId: string;
  status: string;
  isCurrent: boolean;
}

export interface AcademicLifecycleContract {
  /**
   * Used by domains that receive a program enrollment id from a client
   * (Curriculum assignment, Policy graduation decisions) so they can confirm
   * the enrollment exists and belongs to the student in question.
   */
  getProgramEnrollmentSummary(enrollmentId: string): Promise<ProgramEnrollmentSummary | null>;
  isStudentActiveInSemester(studentId: string, semesterId: string): Promise<SemesterRegistrationStatus | null>;
  getCurrentProgramEnrollment(studentId: string): Promise<{ id: string; programId: string; status: string } | null>;
  getSemesterRegistrationSummary(id: string): Promise<SemesterRegistrationSummary | null>;
  getSemesterSummary(id: string): Promise<SemesterSummary | null>;
}
