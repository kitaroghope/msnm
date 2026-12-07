import { Injectable, Inject } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { IdentityContract, StudentSummary, DepartmentSummary } from './contracts/identity.contract';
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

  async getDepartmentSummary(departmentId: string): Promise<DepartmentSummary | null> {
    const [row] = await this.db
      .select({
        id: schema.departments.id,
        code: schema.departments.code,
        name: schema.departments.name,
        status: schema.departments.status,
      })
      .from(schema.departments)
      .where(eq(schema.departments.id, departmentId))
      .limit(1);
    if (!row) return null;
    return row;
  }

  async getStudentSummary(studentId: string): Promise<StudentSummary | null> {
    const [row] = await this.db.select().from(schema.students).where(eq(schema.students.id, studentId)).limit(1);
    return row ? this.toSummary(row) : null;
  }

  async findStudentByNumber(studentNumber: string): Promise<StudentSummary | null> {
    const [row] = await this.db.select().from(schema.students)
      .where(and(eq(schema.students.studentNumber, studentNumber), isNull(schema.students.deletedAt))).limit(1);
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
  }, tx?: unknown): Promise<StudentSummary> {
    // Inside a caller's transaction: do nothing but write, so the caller's
    // unit of work is the only commit boundary.
    if (tx) return this.insertStudentFromConversion(tx as Db, input);

    return this.db.transaction((ownTx) => this.insertStudentFromConversion(ownTx as Db, input));
  }

  private async insertStudentFromConversion(
    tx: Db,
    input: {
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
    },
  ): Promise<StudentSummary> {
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
  }
}
