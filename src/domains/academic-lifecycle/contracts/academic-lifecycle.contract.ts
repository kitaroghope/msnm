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

export interface AcademicLifecycleContract {
  isStudentActiveInSemester(studentId: string, semesterId: string): Promise<SemesterRegistrationStatus | null>;
  getCurrentProgramEnrollment(studentId: string): Promise<{ id: string; programId: string; status: string } | null>;
  getSemesterRegistrationSummary(id: string): Promise<SemesterRegistrationSummary | null>;
  getSemesterSummary(id: string): Promise<SemesterSummary | null>;
}
