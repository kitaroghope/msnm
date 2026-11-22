import { Inject, Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  DOCUMENTS_CONTRACT,
  DocumentChecklist,
  DocumentComplianceContext,
  DocumentsContract,
} from '../../platform/documents/contracts/documents.contract';

type Db = NodePgDatabase<typeof schema>;

/**
 * Admissions' side of the document platform: it knows which application,
 * cycle, programs, and applicant category are in play; the documents platform
 * knows the catalogue and the rules. Neither reads the other's tables.
 *
 * Also the single place that decides whether a missing document may block an
 * admission decision or a conversion — callers ask here instead of
 * re-implementing the rule.
 */
@Injectable()
export class ApplicationDocumentsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(DOCUMENTS_CONTRACT) private readonly documents: DocumentsContract,
  ) {}

  async buildContext(applicationId: string): Promise<DocumentComplianceContext> {
    const [application] = await this.db
      .select()
      .from(schema.applications)
      .where(and(eq(schema.applications.id, applicationId), isNull(schema.applications.deletedAt)))
      .limit(1);
    if (!application) throw new NotFoundException('Application not found');

    const [applicant] = await this.db
      .select({
        applicantCategory: schema.applicants.applicantCategory,
      })
      .from(schema.applicants)
      .where(eq(schema.applicants.id, application.applicantId))
      .limit(1);

    const choices = await this.db
      .select({ programId: schema.applicationChoices.programId })
      .from(schema.applicationChoices)
      .where(eq(schema.applicationChoices.applicationId, applicationId));

    return {
      applicationId,
      admissionCycleId: application.admissionCycleId,
      programIds: choices.map((choice) => choice.programId),
      applicantCategory: applicant?.applicantCategory ?? null,
    };
  }

  async checklist(applicationId: string): Promise<DocumentChecklist> {
    return this.documents.getChecklist(await this.buildContext(applicationId));
  }

  /** Throws when a `blocksDecision` requirement is still open. */
  async assertMayDecide(applicationId: string): Promise<void> {
    const compliance = await this.documents.getCompliance(await this.buildContext(applicationId));
    if (compliance.blocksDecision) {
      throw new BadRequestException(
        `Outstanding required documents block this decision: ${compliance.missingRequirementCodes.join(', ')}`,
      );
    }
  }

  /** Throws when a `blocksConversion` requirement is still open. */
  async assertMayConvert(applicationId: string): Promise<void> {
    const compliance = await this.documents.getCompliance(await this.buildContext(applicationId));
    if (compliance.blocksConversion) {
      throw new BadRequestException(
        `Outstanding required documents block conversion: ${compliance.missingRequirementCodes.join(', ')}`,
      );
    }
  }
}
