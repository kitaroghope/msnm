import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, ne } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DocumentCatalogueService, ResolvedRequirement } from './document-catalogue.service';
import type { ChecklistStatus } from './documents.constants';
import {
  DocumentChecklist,
  DocumentChecklistItem,
  DocumentComplianceContext,
  DocumentComplianceSummary,
  DocumentsContract,
} from './contracts/documents.contract';

type Db = NodePgDatabase<typeof schema>;

interface CandidateDocument {
  id: string;
  documentTypeId: string;
  equivalenceGroupId: string | null;
  status: string;
  expiresAt: Date | null;
}

/**
 * Computes the checklist for an application: which requirements apply, what has
 * been submitted, and whether anything still blocks a decision or conversion.
 *
 * Expiry is evaluated at read time rather than by a background job, so a
 * certificate that lapses at midnight starts blocking the next morning even if
 * no scheduler has run.
 */
@Injectable()
export class DocumentComplianceService implements DocumentsContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly catalogue: DocumentCatalogueService,
  ) {}

  async getChecklist(context: DocumentComplianceContext): Promise<DocumentChecklist> {
    const requirements = await this.catalogue.resolveRequirements(context);

    const rows = await this.db
      .select({
        id: schema.documents.id,
        documentTypeId: schema.documents.documentTypeId,
        equivalenceGroupId: schema.documentTypes.equivalenceGroupId,
        status: schema.documents.status,
        expiresAt: schema.documents.expiresAt,
      })
      .from(schema.documents)
      .innerJoin(schema.documentTypes, eq(schema.documents.documentTypeId, schema.documentTypes.id))
      .where(
        and(
          eq(schema.documents.applicationId, context.applicationId),
          isNull(schema.documents.deletedAt),
          ne(schema.documents.status, 'superseded'),
        ),
      );

    const waivers = await this.db
      .select({ requirementId: schema.documentWaivers.requirementId })
      .from(schema.documentWaivers)
      .where(eq(schema.documentWaivers.applicationId, context.applicationId));
    const waivedRequirementIds = new Set(waivers.map((w) => w.requirementId));

    const now = Date.now();
    const items: DocumentChecklistItem[] = requirements.map((requirement) =>
      this.evaluate(requirement, rows, waivedRequirementIds, now),
    );

    const openMandatory = items.filter(
      (item) => item.isMandatory && item.status !== 'satisfied' && item.status !== 'waived',
    );

    return {
      applicationId: context.applicationId,
      items,
      complete: openMandatory.length === 0,
      blocksDecision: openMandatory.some((item) => item.blocksDecision),
      blocksConversion: openMandatory.some((item) => item.blocksConversion),
      missingRequirementCodes: openMandatory.map((item) => item.code),
    };
  }

  async getCompliance(context: DocumentComplianceContext): Promise<DocumentComplianceSummary> {
    const checklist = await this.getChecklist(context);
    return {
      complete: checklist.complete,
      blocksDecision: checklist.blocksDecision,
      blocksConversion: checklist.blocksConversion,
      missingRequirementCodes: checklist.missingRequirementCodes,
    };
  }

  private evaluate(
    requirement: ResolvedRequirement,
    documents: CandidateDocument[],
    waivedRequirementIds: Set<string>,
    now: number,
  ): DocumentChecklistItem {
    const matching = documents.filter((doc) =>
      requirement.requirementType === 'equivalence_group'
        ? doc.equivalenceGroupId !== null && doc.equivalenceGroupId === requirement.equivalenceGroupId
        : doc.documentTypeId === requirement.documentTypeId,
    );

    const isExpired = (doc: CandidateDocument) =>
      doc.expiresAt !== null && doc.expiresAt.getTime() < now;

    const verified = matching.filter((doc) => doc.status === 'verified' && !isExpired(doc));
    const pending = matching.filter((doc) => doc.status === 'pending' && !isExpired(doc));
    const expired = matching.filter((doc) => isExpired(doc));
    const rejected = matching.filter((doc) => doc.status === 'rejected');

    let status: ChecklistStatus;
    if (verified.length >= requirement.minimumCount) status = 'satisfied';
    else if (waivedRequirementIds.has(requirement.id)) status = 'waived';
    else if (matching.length === 0) status = 'missing';
    else if (pending.length > 0) status = 'pending';
    else if (expired.length > 0) status = 'expired';
    else if (rejected.length > 0) status = 'rejected';
    else status = 'missing';

    const earliestExpiry = verified
      .map((doc) => doc.expiresAt)
      .filter((value): value is Date => value !== null)
      .sort((a, b) => a.getTime() - b.getTime())[0];

    return {
      requirementId: requirement.id,
      code: requirement.code,
      name: requirement.name,
      requirementType: requirement.requirementType,
      minimumCount: requirement.minimumCount,
      isMandatory: requirement.isMandatory,
      blocksDecision: requirement.blocksDecision,
      blocksConversion: requirement.blocksConversion,
      waiverAllowed: requirement.waiverAllowed,
      instructions: requirement.instructions,
      status,
      satisfiedCount: verified.length,
      documentIds: matching.map((doc) => doc.id),
      expiresAt: earliestExpiry ? earliestExpiry.toISOString() : null,
    };
  }
}
