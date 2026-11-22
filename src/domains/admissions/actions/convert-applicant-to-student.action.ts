import { Injectable, Inject, ConflictException, BadRequestException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../../platform/database/database.module';
import { AuditService } from '../../../platform/audit/audit.service';
import * as schema from '../../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { IDENTITY_CONTRACT, IdentityContract } from '../../identity/contracts/identity.contract';
import { ApplicationDocumentsService } from '../application-documents.service';

type Db = NodePgDatabase<typeof schema>;

/**
 * The Phase 0 conversion boundary. Admissions depends on Identity only
 * through IdentityContract — it never touches the students table directly.
 * Idempotent: re-running for an applicant that already has a conversion
 * record returns the existing one instead of creating a second Student.
 *
 * **One transaction, two domains.** Phase 0 requires conversion to be
 * idempotent so one accepted application cannot produce two students. The
 * earlier version created the student in Identity's own transaction and only
 * then wrote the conversion record, so a crash in between left an orphan
 * student that the idempotency check could not see. Everything now runs inside
 * this action's transaction, and Identity writes the student through the same
 * transaction (`createStudentFromConversion(input, tx)`); a failure anywhere
 * rolls back the student too.
 */
@Injectable()
export class ConvertApplicantToStudentAction {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
    private readonly audit: AuditService,
    private readonly applicationDocuments: ApplicationDocumentsService,
  ) {}

  async execute(input: { offerAcceptanceId: string; convertedBy: string }) {
    try {
      return await this.db.transaction(async (tx) => {
        const [acceptance] = await tx
          .select()
          .from(schema.offerAcceptances)
          .where(eq(schema.offerAcceptances.id, input.offerAcceptanceId))
          .limit(1);

        if (!acceptance) throw new BadRequestException('Offer acceptance not found');
        if (acceptance.responseStatus !== 'accepted') {
          throw new BadRequestException('Conversion requires an accepted offer');
        }

        const [offer] = await tx
          .select()
          .from(schema.admissionOffers)
          .where(eq(schema.admissionOffers.id, acceptance.admissionOfferId))
          .limit(1);
        if (!offer) throw new BadRequestException('Admission offer not found');

        const [decision] = await tx
          .select()
          .from(schema.admissionDecisions)
          .where(eq(schema.admissionDecisions.id, offer.admissionDecisionId))
          .limit(1);
        if (!decision) throw new BadRequestException('Admission decision not found');

        const [application] = await tx
          .select()
          .from(schema.applications)
          .where(eq(schema.applications.id, decision.applicationId))
          .limit(1);
        if (!application) throw new BadRequestException('Application not found');

        const [applicant] = await tx
          .select()
          .from(schema.applicants)
          .where(eq(schema.applicants.id, application.applicantId))
          .limit(1);
        if (!applicant) throw new BadRequestException('Applicant not found');

        const [existing] = await tx
          .select()
          .from(schema.applicantStudentConversions)
          .where(eq(schema.applicantStudentConversions.applicantId, applicant.id))
          .limit(1);
        if (existing) {
          const summary = await this.identity.getStudentSummary(existing.studentId);
          return { alreadyConverted: true, student: summary };
        }

        // Checked after the idempotent read above: a student that already
        // exists must stay retrievable even if a document later lapses.
        await this.applicationDocuments.assertMayConvert(application.id);

        const student = await this.identity.createStudentFromConversion(
          {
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
          },
          tx,
        );

        await tx.insert(schema.applicantStudentConversions).values({
          applicantId: applicant.id,
          applicationId: application.id,
          offerAcceptanceId: acceptance.id,
          studentId: student.id,
          convertedBy: input.convertedBy,
        });

        await tx
          .update(schema.applicants)
          .set({ status: 'converted_to_student', updatedAt: new Date() })
          .where(eq(schema.applicants.id, applicant.id));

        // The audit row joins the same transaction, so the trail and the
        // conversion commit or roll back together — and the trail records who
        // converted, from which applicant, into which student number.
        await this.audit.record(
          {
            action: 'admission.applicant.converted',
            targetType: 'student',
            targetId: student.id,
            actorId: input.convertedBy,
            previousState: { applicantStatus: applicant.status, hasStudent: false },
            newState: {
              studentNumber: student.studentNumber,
              applicantId: applicant.id,
              applicationId: application.id,
              applicantStatus: 'converted_to_student',
            },
            reason: `Converted from applicant ${applicant.applicantReference}`,
          },
          tx,
        );

        return { alreadyConverted: false, student };
      });
    } catch (error) {
      // The unique constraint on applicantId is the last line of defence
      // against two conversions of one applicant. Because the whole action is
      // atomic, the losing transaction's student insert was rolled back with
      // it — so there is no orphan to clean up, and a retry takes the
      // idempotent path above.
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('Applicant was converted concurrently');
      }
      throw error;
    }
  }
}
