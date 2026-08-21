import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { RecordDecisionDto, IssueOfferDto, RecordAcceptanceDto } from './dto/decision.dto';

type Db = NodePgDatabase<typeof schema>;

/**
 * Phase 0's decision -> offer -> acceptance chain. Each step reads and
 * validates its parent record explicitly rather than trusting client input,
 * so an offer can never be issued against a decision that wasn't actually
 * "admitted", etc.
 */
@Injectable()
export class DecisionsService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async recordDecision(dto: RecordDecisionDto, decidedBy: string) {
    const [application] = await this.db.select().from(schema.applications).where(eq(schema.applications.id, dto.applicationId)).limit(1);
    if (!application) throw new NotFoundException('Application not found');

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

      return decision;
    });
  }

  async issueOffer(dto: IssueOfferDto) {
    const [decision] = await this.db
      .select()
      .from(schema.admissionDecisions)
      .where(eq(schema.admissionDecisions.id, dto.admissionDecisionId))
      .limit(1);
    if (!decision) throw new NotFoundException('Admission decision not found');
    if (!['admitted', 'conditionally_admitted'].includes(decision.decisionType)) {
      throw new BadRequestException('An offer can only be issued for an admitted or conditionally admitted decision');
    }

    const offerReference = `OFR-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
    const [offer] = await this.db
      .insert(schema.admissionOffers)
      .values({
        admissionDecisionId: dto.admissionDecisionId,
        offerReference,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : undefined,
        terms: dto.terms,
        status: 'issued',
      })
      .returning();

    return offer;
  }

  async recordAcceptance(dto: RecordAcceptanceDto) {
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

      return acceptance;
    });
  }
}
