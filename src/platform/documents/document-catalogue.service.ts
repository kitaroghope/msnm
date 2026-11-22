import { Inject, Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module';
import { AuditService } from '../audit/audit.service';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  CreateDocumentRequirementDto,
  CreateDocumentTypeDto,
  CreateEquivalenceGroupDto,
  UpdateDocumentRequirementDto,
  UpdateDocumentTypeDto,
  UpdateEquivalenceGroupDto,
} from './dto/documents.dto';
import { DocumentComplianceContext } from './contracts/documents.contract';

type Db = NodePgDatabase<typeof schema>;

export interface ResolvedRequirement {
  id: string;
  code: string;
  name: string;
  requirementType: string;
  documentTypeId: string | null;
  equivalenceGroupId: string | null;
  minimumCount: number;
  isMandatory: boolean;
  blocksDecision: boolean;
  blocksConversion: boolean;
  waiverAllowed: boolean;
  instructions: string | null;
  displayOrder: number;
}

/**
 * Owns the document catalogue: equivalence groups, document types, and the
 * requirement rules that bind them to cycles/programs/applicant categories.
 *
 * All three are ordinary reviewable rows. Nothing here enumerates UCE, UACE,
 * IB, or any other qualification — that is the point.
 */
@Injectable()
export class DocumentCatalogueService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  // ── Equivalence groups ─────────────────────────────────────────────────

  listGroups(includeRetired = false) {
    return this.db
      .select()
      .from(schema.documentEquivalenceGroups)
      .where(includeRetired ? undefined : eq(schema.documentEquivalenceGroups.status, 'active'))
      .orderBy(asc(schema.documentEquivalenceGroups.displayOrder), asc(schema.documentEquivalenceGroups.code));
  }

  async createGroup(dto: CreateEquivalenceGroupDto, actorId: string) {
    const [row] = await this.db
      .insert(schema.documentEquivalenceGroups)
      .values({
        code: dto.code,
        name: dto.name,
        description: dto.description,
        status: dto.status ?? 'active',
        displayOrder: dto.displayOrder ?? 0,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning();

    await this.audit.record({
      action: 'platform.document_group.created',
      targetType: 'document_equivalence_group',
      targetId: row.id,
      newState: { code: row.code, name: row.name },
    });
    return row;
  }

  async updateGroup(id: string, dto: UpdateEquivalenceGroupDto, actorId: string) {
    const [row] = await this.db
      .update(schema.documentEquivalenceGroups)
      .set({
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
        updatedBy: actorId,
        updatedAt: new Date(),
      })
      .where(eq(schema.documentEquivalenceGroups.id, id))
      .returning();
    if (!row) throw new NotFoundException('Document equivalence group not found');

    await this.audit.record({
      action: 'platform.document_group.updated',
      targetType: 'document_equivalence_group',
      targetId: row.id,
      newState: { name: row.name, status: row.status },
    });
    return row;
  }

  // ── Document types ─────────────────────────────────────────────────────

  listTypes(filter: { category?: string; includeRetired?: boolean } = {}) {
    const conditions = [];
    if (!filter.includeRetired) conditions.push(eq(schema.documentTypes.status, 'active'));
    if (filter.category) conditions.push(eq(schema.documentTypes.category, filter.category));
    return this.db
      .select()
      .from(schema.documentTypes)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(schema.documentTypes.displayOrder), asc(schema.documentTypes.name));
  }

  async getType(id: string) {
    const [row] = await this.db
      .select()
      .from(schema.documentTypes)
      .where(eq(schema.documentTypes.id, id))
      .limit(1);
    if (!row) throw new NotFoundException('Document type not found');
    return row;
  }

  async createType(dto: CreateDocumentTypeDto, actorId: string) {
    if (dto.equivalenceGroupId) await this.assertGroupExists(dto.equivalenceGroupId);

    const [row] = await this.db
      .insert(schema.documentTypes)
      .values({
        code: dto.code,
        name: dto.name,
        description: dto.description,
        category: dto.category,
        qualificationSystem: dto.qualificationSystem,
        equivalenceGroupId: dto.equivalenceGroupId,
        requiresCertifiedCopy: dto.requiresCertifiedCopy ?? false,
        requiresOriginalSighting: dto.requiresOriginalSighting ?? false,
        validityMonths: dto.validityMonths,
        allowedMimeTypes: dto.allowedMimeTypes ?? 'application/pdf,image/jpeg,image/png',
        maxSizeMb: dto.maxSizeMb ?? 10,
        captureSchema: dto.captureSchema,
        status: dto.status ?? 'active',
        displayOrder: dto.displayOrder ?? 0,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning();

    await this.audit.record({
      action: 'platform.document_type.created',
      targetType: 'document_type',
      targetId: row.id,
      newState: { code: row.code, name: row.name, category: row.category },
    });
    return row;
  }

  async updateType(id: string, dto: UpdateDocumentTypeDto, actorId: string) {
    if (dto.equivalenceGroupId) await this.assertGroupExists(dto.equivalenceGroupId);

    const [row] = await this.db
      .update(schema.documentTypes)
      .set({
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.qualificationSystem !== undefined
          ? { qualificationSystem: dto.qualificationSystem }
          : {}),
        ...(dto.equivalenceGroupId !== undefined
          ? { equivalenceGroupId: dto.equivalenceGroupId }
          : {}),
        ...(dto.requiresCertifiedCopy !== undefined
          ? { requiresCertifiedCopy: dto.requiresCertifiedCopy }
          : {}),
        ...(dto.requiresOriginalSighting !== undefined
          ? { requiresOriginalSighting: dto.requiresOriginalSighting }
          : {}),
        ...(dto.validityMonths !== undefined ? { validityMonths: dto.validityMonths } : {}),
        ...(dto.allowedMimeTypes !== undefined ? { allowedMimeTypes: dto.allowedMimeTypes } : {}),
        ...(dto.maxSizeMb !== undefined ? { maxSizeMb: dto.maxSizeMb } : {}),
        ...(dto.captureSchema !== undefined ? { captureSchema: dto.captureSchema } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
        updatedBy: actorId,
        updatedAt: new Date(),
      })
      .where(eq(schema.documentTypes.id, id))
      .returning();
    if (!row) throw new NotFoundException('Document type not found');

    await this.audit.record({
      action: 'platform.document_type.updated',
      targetType: 'document_type',
      targetId: row.id,
      newState: { name: row.name, status: row.status },
    });
    return row;
  }

  // ── Requirements ───────────────────────────────────────────────────────

  listRequirements(filter: { programId?: string; admissionCycleId?: string } = {}) {
    const conditions = [];
    if (filter.programId) conditions.push(eq(schema.documentRequirements.programId, filter.programId));
    if (filter.admissionCycleId) {
      conditions.push(eq(schema.documentRequirements.admissionCycleId, filter.admissionCycleId));
    }
    return this.db
      .select()
      .from(schema.documentRequirements)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(schema.documentRequirements.displayOrder), asc(schema.documentRequirements.code));
  }

  async createRequirement(dto: CreateDocumentRequirementDto, actorId: string) {
    await this.assertRequirementTarget(dto);

    const [row] = await this.db
      .insert(schema.documentRequirements)
      .values({
        code: dto.code,
        name: dto.name,
        admissionCycleId: dto.admissionCycleId,
        programId: dto.programId,
        applicantCategory: dto.applicantCategory,
        requirementType: dto.requirementType,
        documentTypeId: dto.documentTypeId,
        equivalenceGroupId: dto.equivalenceGroupId,
        minimumCount: dto.minimumCount ?? 1,
        isMandatory: dto.isMandatory ?? true,
        blocksDecision: dto.blocksDecision ?? false,
        blocksConversion: dto.blocksConversion ?? false,
        waiverAllowed: dto.waiverAllowed ?? true,
        instructions: dto.instructions,
        status: dto.status ?? 'active',
        displayOrder: dto.displayOrder ?? 0,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning();

    await this.audit.record({
      action: 'platform.document_requirement.created',
      targetType: 'document_requirement',
      targetId: row.id,
      newState: {
        code: row.code,
        requirementType: row.requirementType,
        admissionCycleId: row.admissionCycleId,
        programId: row.programId,
        applicantCategory: row.applicantCategory,
        blocksDecision: row.blocksDecision,
        blocksConversion: row.blocksConversion,
      },
    });
    return row;
  }

  async updateRequirement(id: string, dto: UpdateDocumentRequirementDto, actorId: string) {
    const [existing] = await this.db
      .select()
      .from(schema.documentRequirements)
      .where(eq(schema.documentRequirements.id, id))
      .limit(1);
    if (!existing) throw new NotFoundException('Document requirement not found');

    // Validate the merged shape, not just the patch: switching type must move the target too.
    const mergedType = dto.requirementType ?? existing.requirementType;
    const documentTypeId =
      dto.documentTypeId !== undefined ? dto.documentTypeId : existing.documentTypeId;
    const equivalenceGroupId =
      dto.equivalenceGroupId !== undefined ? dto.equivalenceGroupId : existing.equivalenceGroupId;
    await this.assertRequirementTarget({
      requirementType: mergedType,
      documentTypeId: documentTypeId ?? undefined,
      equivalenceGroupId: equivalenceGroupId ?? undefined,
    });

    // Clear the other target when the requirement type changes.
    const clearsDocType = mergedType === 'equivalence_group';
    const clearsGroup = mergedType === 'document_type';

    const [row] = await this.db
      .update(schema.documentRequirements)
      .set({
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.admissionCycleId !== undefined ? { admissionCycleId: dto.admissionCycleId } : {}),
        ...(dto.programId !== undefined ? { programId: dto.programId } : {}),
        ...(dto.applicantCategory !== undefined
          ? { applicantCategory: dto.applicantCategory }
          : {}),
        ...(dto.requirementType !== undefined ? { requirementType: dto.requirementType } : {}),
        documentTypeId: clearsDocType ? null : (documentTypeId ?? null),
        equivalenceGroupId: clearsGroup ? null : (equivalenceGroupId ?? null),
        ...(dto.minimumCount !== undefined ? { minimumCount: dto.minimumCount } : {}),
        ...(dto.isMandatory !== undefined ? { isMandatory: dto.isMandatory } : {}),
        ...(dto.blocksDecision !== undefined ? { blocksDecision: dto.blocksDecision } : {}),
        ...(dto.blocksConversion !== undefined ? { blocksConversion: dto.blocksConversion } : {}),
        ...(dto.waiverAllowed !== undefined ? { waiverAllowed: dto.waiverAllowed } : {}),
        ...(dto.instructions !== undefined ? { instructions: dto.instructions } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
        updatedBy: actorId,
        updatedAt: new Date(),
      })
      .where(eq(schema.documentRequirements.id, id))
      .returning();

    await this.audit.record({
      action: 'platform.document_requirement.updated',
      targetType: 'document_requirement',
      targetId: row.id,
      newState: {
        blocksDecision: row.blocksDecision,
        blocksConversion: row.blocksConversion,
        status: row.status,
      },
    });
    return row;
  }

  /**
   * Requirements applicable to one application. Each scope dimension is
   * matched independently, so "all programs" and "this program" are the same
   * mechanism — which is what makes national/international variants work
   * without duplicating every program's rules.
   */
  async resolveRequirements(context: DocumentComplianceContext): Promise<ResolvedRequirement[]> {
    const programFilter =
      context.programIds.length > 0
        ? or(
            isNull(schema.documentRequirements.programId),
            inArray(schema.documentRequirements.programId, context.programIds),
          )
        : isNull(schema.documentRequirements.programId);

    const categoryFilter = context.applicantCategory
      ? or(
          isNull(schema.documentRequirements.applicantCategory),
          eq(schema.documentRequirements.applicantCategory, context.applicantCategory),
        )
      : isNull(schema.documentRequirements.applicantCategory);

    const rows = await this.db
      .select()
      .from(schema.documentRequirements)
      .where(
        and(
          eq(schema.documentRequirements.status, 'active'),
          or(
            isNull(schema.documentRequirements.admissionCycleId),
            eq(schema.documentRequirements.admissionCycleId, context.admissionCycleId),
          ),
          programFilter,
          categoryFilter,
        ),
      )
      .orderBy(asc(schema.documentRequirements.displayOrder), asc(schema.documentRequirements.code));

    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      requirementType: row.requirementType,
      documentTypeId: row.documentTypeId,
      equivalenceGroupId: row.equivalenceGroupId,
      minimumCount: row.minimumCount,
      isMandatory: row.isMandatory,
      blocksDecision: row.blocksDecision,
      blocksConversion: row.blocksConversion,
      waiverAllowed: row.waiverAllowed,
      instructions: row.instructions,
      displayOrder: row.displayOrder,
    }));
  }

  // ── Guards ─────────────────────────────────────────────────────────────

  private async assertGroupExists(id: string) {
    const [group] = await this.db
      .select({ id: schema.documentEquivalenceGroups.id })
      .from(schema.documentEquivalenceGroups)
      .where(eq(schema.documentEquivalenceGroups.id, id))
      .limit(1);
    if (!group) throw new BadRequestException('Document equivalence group does not exist');
  }

  private async assertRequirementTarget(target: {
    requirementType: string;
    documentTypeId?: string;
    equivalenceGroupId?: string;
  }) {
    if (target.requirementType === 'document_type') {
      if (!target.documentTypeId) {
        throw new BadRequestException('requirementType "document_type" requires documentTypeId');
      }
      if (target.equivalenceGroupId) {
        throw new BadRequestException('documentTypeId and equivalenceGroupId are mutually exclusive');
      }
      await this.getType(target.documentTypeId);
      return;
    }

    if (target.requirementType === 'equivalence_group') {
      if (!target.equivalenceGroupId) {
        throw new BadRequestException(
          'requirementType "equivalence_group" requires equivalenceGroupId',
        );
      }
      if (target.documentTypeId) {
        throw new BadRequestException('documentTypeId and equivalenceGroupId are mutually exclusive');
      }
      await this.assertGroupExists(target.equivalenceGroupId);
      return;
    }

    throw new BadRequestException(`Unknown requirementType "${target.requirementType}"`);
  }
}
