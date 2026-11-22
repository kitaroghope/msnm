import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import { NumberingService } from '../../platform/numbering/numbering.service';
import { AuditService } from '../../platform/audit/audit.service';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { RecordDecisionDto, IssueOfferDto, RecordAcceptanceDto } from './dto/decision.dto';
import { ApplicationDocumentsService } from './application-documents.service';

type Db = NodePgDatabase<typeof schema>;

/**
 * Phase 0's decision -> offer -> acceptance chain. Each step reads and
 * validates its parent record explicitly rather than trusting client input,
 * so an offer can never be issued against a decision that wasn't actually
 * "admitted", etc.
 */
@Injectable()
export class DecisionsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    private readonly applicationDocuments: ApplicationDocumentsService,
  ) {}

  async recordDecision(dto: RecordDecisionDto, decidedBy: string) {
    const [application] = await this.db.select().from(schema.applications).where(eq(schema.applications.id, dto.applicationId)).limit(1);
    if (!application) throw new NotFoundException('Application not found');

    // Only requirements flagged blocks_decision can stop this; the default is off.
    await this.applicationDocuments.assertMayDecide(dto.applicationId);

    return this.db.transaction(async (tx) => {
      const [decision] = await tx
        .insert(schema.admissionDecisions)
        .values({
          applicationId: dto.applicationId,
          decisionType: dto.decisionType,
          decisionReason: dto.decisionReason,
          decidedBy,
        })
        .returning();

      await tx
        .update(schema.applications)
        .set({ status: 'decided' })
        .where(eq(schema.applications.id, dto.applicationId));

      await this.audit.record(
        {
          action: 'admission.decision.recorded',
          targetType: 'admission_decision',
          targetId: decision.id,
          actorId: decidedBy,
          previousState: { applicationStatus: application.status },
          newState: {
            decisionType: decision.decisionType,
            decisionReason: decision.decisionReason,
            applicationStatus: 'decided',
          },
          reason: dto.decisionReason,
        },
        tx,
      );

      return decision;
    });
  }

  async issueOffer(dto: IssueOfferDto, issuedBy: string) {
    const [decision] = await this.db
      .select()
      .from(schema.admissionDecisions)
      .where(eq(schema.admissionDecisions.id, dto.admissionDecisionId))
      .limit(1);
    if (!decision) throw new NotFoundException('Admission decision not found');
    if (!['admitted', 'conditionally_admitted'].includes(decision.decisionType)) {
      throw new BadRequestException('An offer can only be issued for an admitted or conditionally admitted decision');
    }

    return this.db.transaction(async (tx) => {
      const offerReference = await this.numbering.next('admissionOffer', {}, tx);
      const [offer] = await tx
        .insert(schema.admissionOffers)
        .values({
          admissionDecisionId: dto.admissionDecisionId,
          offerReference,
          expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : undefined,
          terms: dto.terms,
          status: 'issued',
        })
        .returning();

      await this.audit.record(
        {
          action: 'admission.offer.issued',
          targetType: 'admission_offer',
          targetId: offer.id,
          actorId: issuedBy,
          newState: { offerReference, decisionType: decision.decisionType, status: 'issued' },
        },
        tx,
      );

      return offer;
    });
  }

  async recordAcceptance(dto: RecordAcceptanceDto, recordedBy: string) {
    const [offer] = await this.db.select().from(schema.admissionOffers).where(eq(schema.admissionOffers.id, dto.admissionOfferId)).limit(1);
    if (!offer) throw new NotFoundException('Admission offer not found');
    if (offer.status !== 'issued') throw new BadRequestException('Offer is not in an issued state');

    const [existing] = await this.db
      .select()
      .from(schema.offerAcceptances)
      .where(eq(schema.offerAcceptances.admissionOfferId, dto.admissionOfferId))
      .limit(1);
    if (existing) throw new BadRequestException('This offer has already been responded to');

    return this.db.transaction(async (tx) => {
      const [acceptance] = await tx
        .insert(schema.offerAcceptances)
        .values({
          admissionOfferId: dto.admissionOfferId,
          responseStatus: dto.responseStatus,
          notes: dto.notes,
        })
        .returning();

      await tx
        .update(schema.admissionOffers)
        .set({ status: dto.responseStatus === 'accepted' ? 'accepted' : dto.responseStatus })
        .where(eq(schema.admissionOffers.id, dto.admissionOfferId));

      await this.audit.record(
        {
          action: 'admission.offer.responded',
          targetType: 'offer_acceptance',
          targetId: acceptance.id,
          actorId: recordedBy,
          previousState: { offerStatus: offer.status },
          newState: { responseStatus: acceptance.responseStatus, offerStatus: offer.status === 'issued' ? dto.responseStatus : offer.status },
        },
        tx,
      );

      return acceptance;
    });
  }
}
