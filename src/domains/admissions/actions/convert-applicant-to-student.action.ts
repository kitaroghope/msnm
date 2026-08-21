import { Injectable, Inject, ConflictException, BadRequestException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../../platform/database/database.module';
import * as schema from '../../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { IDENTITY_CONTRACT, IdentityContract } from '../../identity/contracts/identity.contract';

type Db = NodePgDatabase<typeof schema>;

/**
 * The Phase 0 conversion boundary. Admissions depends on Identity only
 * through IdentityContract — it never touches the students table directly.
 * Idempotent: re-running for an applicant that already has a conversion
 * record returns the existing one instead of creating a second Student.
 */
@Injectable()
export class ConvertApplicantToStudentAction {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
  ) {}

  async execute(input: { offerAcceptanceId: string; convertedBy: string }) {
    const [acceptance] = await this.db
      .select()
      .from(schema.offerAcceptances)
      .where(eq(schema.offerAcceptances.id, input.offerAcceptanceId))
      .limit(1);

    if (!acceptance) throw new BadRequestException('Offer acceptance not found');
    if (acceptance.responseStatus !== 'accepted') {
      throw new BadRequestException('Conversion requires an accepted offer');
    }

    const [offer] = await this.db
      .select()
      .from(schema.admissionOffers)
      .where(eq(schema.admissionOffers.id, acceptance.admissionOfferId))
      .limit(1);
    if (!offer) throw new BadRequestException('Admission offer not found');

    const [decision] = await this.db
      .select()
      .from(schema.admissionDecisions)
      .where(eq(schema.admissionDecisions.id, offer.admissionDecisionId))
      .limit(1);
    if (!decision) throw new BadRequestException('Admission decision not found');

    const [application] = await this.db
      .select()
      .from(schema.applications)
      .where(eq(schema.applications.id, decision.applicationId))
      .limit(1);
    if (!application) throw new BadRequestException('Application not found');

    const [applicant] = await this.db
      .select()
      .from(schema.applicants)
      .where(eq(schema.applicants.id, application.applicantId))
      .limit(1);
    if (!applicant) throw new BadRequestException('Applicant not found');

    const [existing] = await this.db
      .select()
      .from(schema.applicantStudentConversions)
      .where(eq(schema.applicantStudentConversions.applicantId, applicant.id))
      .limit(1);
    if (existing) {
      const summary = await this.identity.getStudentSummary(existing.studentId);
      return { alreadyConverted: true, student: summary };
    }

    const student = await this.identity.createStudentFromConversion({
      applicantId: applicant.id,
      originReferenceId: application.id,
      firstName: applicant.firstName,
      middleName: applicant.middleName ?? undefined,
      lastName: applicant.lastName,
      email: applicant.email,
      phone: applicant.phone ?? undefined,
      dateOfBirth: applicant.dateOfBirth ?? undefined,
      gender: applicant.gender ?? undefined,
      createdBy: input.convertedBy,
    });

    try {
      await this.db.insert(schema.applicantStudentConversions).values({
        applicantId: applicant.id,
        applicationId: application.id,
        offerAcceptanceId: acceptance.id,
        studentId: student.id,
        convertedBy: input.convertedBy,
      });
    } catch {
      // Unique constraint on applicantId caught a concurrent duplicate attempt.
      throw new ConflictException('Applicant was converted concurrently');
    }

    await this.db.update(schema.applicants).set({ status: 'converted_to_student' }).where(eq(schema.applicants.id, applicant.id));

    return { alreadyConverted: false, student };
  }
}
