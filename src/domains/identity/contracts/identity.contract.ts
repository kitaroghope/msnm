/**
 * Public contract for the Identity domain. Other domains depend on this
 * interface + DTO, never on the `students`/`departments` Drizzle tables
 * or the Eloquent-equivalent model directly.
 */
export const IDENTITY_CONTRACT = Symbol('IDENTITY_CONTRACT');

export interface StudentSummary {
  id: string;
  studentNumber: string;
  fullName: string;
  status: string;
}

export interface DepartmentSummary {
  id: string;
  code: string;
  name: string;
  status: string;
}

export interface IdentityContract {
  getStudentSummary(studentId: string): Promise<StudentSummary | null>;
  findStudentByNumber(studentNumber: string): Promise<StudentSummary | null>;
  /**
   * Departments are an Identity-owned object (Phase 1 ownership table), so
   * other domains that reference `department_id` validate it through here
   * rather than assuming the id resolves.
   */
  getDepartmentSummary(departmentId: string): Promise<DepartmentSummary | null>;
  /**
   * Creates the Student row. `tx` lets the caller (Admissions conversion)
   * supply its own transaction so the student, the conversion record, the
   * applicant status and the audit row commit — or roll back — as one unit.
   * Omit it and Identity opens its own transaction.
   */
  createStudentFromConversion(input: {
    applicantId: string;
    originReferenceId: string; // Application.id
    firstName: string;
    middleName?: string;
    lastName: string;
    email?: string;
    phone?: string;
    dateOfBirth?: string;
    gender?: string;
    createdBy: string;
  }, tx?: unknown): Promise<StudentSummary>;
}
