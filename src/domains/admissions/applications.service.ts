import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import { NumberingService } from '../../platform/numbering/numbering.service';
import { AuditService } from '../../platform/audit/audit.service';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { SubmitApplicationDto, CheckStatusDto } from './dto/submit-application.dto';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../academic-lifecycle/contracts/academic-lifecycle.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class ApplicationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
  ) {}

  async getApplicationOptions() {
    const [cycles, programs] = await Promise.all([
      this.db.select({ id: schema.admissionCycles.id, name: schema.admissionCycles.name,
        startDate: schema.admissionCycles.startDate, endDate: schema.admissionCycles.endDate })
        .from(schema.admissionCycles)
        .where(and(eq(schema.admissionCycles.status, 'active'), isNull(schema.admissionCycles.deletedAt)))
        .orderBy(schema.admissionCycles.startDate),
      this.academicLifecycle.listAdmissionPrograms(),
    ]);
    return { cycles, programs };
  }

  /**
   * One transaction for applicant + application + choice, avoiding the
   * duplicate-lookup and non-atomic ref-number issue from the earlier
   * Laravel prototype.
   */
  async submit(dto: SubmitApplicationDto) {
    const [cycle] = await this.db
      .select()
      .from(schema.admissionCycles)
      .where(and(eq(schema.admissionCycles.id, dto.admissionCycleId), eq(schema.admissionCycles.status, 'active'), isNull(schema.admissionCycles.deletedAt)))
      .limit(1);
    if (!cycle) throw new BadRequestException('Admission cycle is not open');

    return this.db.transaction(async (tx) => {
      if (!(await this.academicLifecycle.isProgramAvailableForAdmission(dto.programId, tx))) {
        throw new BadRequestException('Program is unavailable for admission');
      }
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

      return { applicationId: application.id, applicantReference, applicationReference };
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

  async getStaffReview(reference: unknown) {
    if (typeof reference !== 'string' || !reference.trim() || reference.trim().length > 40) {
      throw new BadRequestException('Enter a valid application reference');
    }
    const [application] = await this.db.select({
      id: schema.applications.id,
      reference: schema.applications.applicationReference,
      status: schema.applications.status,
      firstName: schema.applicants.firstName,
      lastName: schema.applicants.lastName,
    }).from(schema.applications)
      .innerJoin(schema.applicants, eq(schema.applicants.id, schema.applications.applicantId))
      .where(and(eq(schema.applications.applicationReference, reference.trim().toUpperCase()),
        isNull(schema.applications.deletedAt), isNull(schema.applicants.deletedAt)))
      .limit(1);
    if (!application) throw new NotFoundException('Application not found');

    const { admissionDecisions: decisions, admissionOffers: offers, offerAcceptances: responses } = schema;
    const history = await this.db.select({
      decisionId: decisions.id, decisionType: decisions.decisionType, decisionDate: decisions.decisionDate,
      offerId: offers.id, offerReference: offers.offerReference, offerStatus: offers.status,
      responseId: responses.id, responseStatus: responses.responseStatus,
    }).from(decisions)
      .leftJoin(offers, eq(offers.admissionDecisionId, decisions.id))
      .leftJoin(responses, eq(responses.admissionOfferId, offers.id))
      .where(eq(decisions.applicationId, application.id))
      .orderBy(decisions.decisionDate, offers.issueDate);
    return { ...application, history };
  }
}
