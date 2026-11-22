import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import { NumberingService } from '../../platform/numbering/numbering.service';
import { AuditService } from '../../platform/audit/audit.service';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { SubmitApplicationDto, CheckStatusDto } from './dto/submit-application.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class ApplicationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
  ) {}

  /**
   * One transaction for applicant + application + choice, avoiding the
   * duplicate-lookup and non-atomic ref-number issue from the earlier
   * Laravel prototype.
   */
  async submit(dto: SubmitApplicationDto) {
    const [cycle] = await this.db
      .select()
      .from(schema.admissionCycles)
      .where(and(eq(schema.admissionCycles.id, dto.admissionCycleId), eq(schema.admissionCycles.status, 'active')))
      .limit(1);
    if (!cycle) throw new BadRequestException('Admission cycle is not open');

    return this.db.transaction(async (tx) => {
      const applicantReference = await this.numbering.next('applicant', {}, tx);
      const [applicant] = await tx
        .insert(schema.applicants)
        .values({
          applicantReference,
          firstName: dto.firstName,
          middleName: dto.middleName,
          lastName: dto.lastName,
          email: dto.email,
          phone: dto.phone,
          dateOfBirth: dto.dateOfBirth,
          gender: dto.gender,
          nationality: dto.nationality,
          applicantCategory: dto.applicantCategory,
          status: 'submitted',
        })
        .returning();

      const applicationReference = await this.numbering.next('application', {}, tx);
      const [application] = await tx
        .insert(schema.applications)
        .values({
          applicantId: applicant.id,
          admissionCycleId: cycle.id,
          applicationReference,
          submissionDate: new Date(),
          status: 'submitted',
        })
        .returning();

      await tx.insert(schema.applicationChoices).values({
        applicationId: application.id,
        programId: dto.programId,
        choiceRank: 'first',
      });

      // Applicant-initiated, so there is no authenticated actor yet — record it
      // as a system action so the application's creation is still explainable.
      await this.audit.record(
        {
          action: 'admission.application.submitted',
          targetType: 'application',
          targetId: application.id,
          actorType: 'system',
          newState: {
            applicationReference,
            applicantReference,
            admissionCycleId: cycle.id,
            programId: dto.programId,
            applicantCategory: dto.applicantCategory,
          },
        },
        tx,
      );

      return { applicantReference, applicationReference };
    });
  }

  async checkStatus(dto: CheckStatusDto) {
    const [application] = await this.db
      .select({
        id: schema.applications.id,
        status: schema.applications.status,
        applicantId: schema.applications.applicantId,
      })
      .from(schema.applications)
      .where(eq(schema.applications.applicationReference, dto.applicationReference))
      .limit(1);

    if (!application) throw new NotFoundException('Application not found');

    const [applicant] = await this.db
      .select({ email: schema.applicants.email, status: schema.applicants.status })
      .from(schema.applicants)
      .where(eq(schema.applicants.id, application.applicantId))
      .limit(1);

    if (!applicant || applicant.email.toLowerCase() !== dto.email.toLowerCase()) {
      throw new NotFoundException('Application not found');
    }

    return { applicationStatus: application.status, applicantStatus: applicant.status };
  }
}
