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

export interface IdentityContract {
  getStudentSummary(studentId: string): Promise<StudentSummary | null>;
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
  }): Promise<StudentSummary>;
}
