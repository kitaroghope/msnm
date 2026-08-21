import { Injectable, Inject } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { IdentityContract, StudentSummary } from './contracts/identity.contract';
import { GenerateStudentNumberAction } from './actions/generate-student-number.action';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class StudentsService implements IdentityContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly generateStudentNumber: GenerateStudentNumberAction,
  ) {}

  private toSummary(row: typeof schema.students.$inferSelect): StudentSummary {
    return {
      id: row.id,
      studentNumber: row.studentNumber,
      fullName: [row.firstName, row.middleName, row.lastName].filter(Boolean).join(' '),
      status: row.status,
    };
  }

  async getStudentSummary(studentId: string): Promise<StudentSummary | null> {
    const [row] = await this.db.select().from(schema.students).where(eq(schema.students.id, studentId)).limit(1);
    return row ? this.toSummary(row) : null;
  }

  /**
   * Atomic conversion write: student number generation + Student insert
   * happen in one transaction, so no two concurrent conversions can ever
   * collide on the same number (the historical failure mode we're avoiding).
   */
  async createStudentFromConversion(input: {
    applicantId: string;
    originReferenceId: string;
    firstName: string;
    middleName?: string;
    lastName: string;
    email?: string;
    phone?: string;
    dateOfBirth?: string;
    gender?: string;
    createdBy: string;
  }): Promise<StudentSummary> {
    return this.db.transaction(async (tx) => {
      const year = new Date().getFullYear();
      const studentNumber = await this.generateStudentNumber.execute(tx, year);

      const [row] = await tx
        .insert(schema.students)
        .values({
          originType: 'admissions_conversion',
          originReferenceId: input.originReferenceId,
          applicantId: input.applicantId,
          studentNumber,
          firstName: input.firstName,
          middleName: input.middleName,
          lastName: input.lastName,
          email: input.email,
          phone: input.phone,
          dateOfBirth: input.dateOfBirth,
          gender: input.gender,
          admissionDate: new Date().toISOString().slice(0, 10),
          status: 'newly_admitted',
          createdBy: input.createdBy,
          updatedBy: input.createdBy,
        })
        .returning();

      return this.toSummary(row);
    });
  }
}
