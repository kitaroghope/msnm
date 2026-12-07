import { createHash, randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import {
  Inject,
  Injectable,
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { and, desc, eq, inArray, isNull, ne } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module';
import { AuditService } from '../audit/audit.service';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DOCUMENT_STORAGE, UploadedFileLike } from './storage/document-storage';
import type { DocumentStorage } from './storage/document-storage';
import { DocumentCatalogueService } from './document-catalogue.service';
import { RejectDocumentDto, UploadDocumentDto, VerifyDocumentDto, WaiveRequirementDto } from './dto/documents.dto';

type Db = NodePgDatabase<typeof schema>;

function addMonths(from: Date, months: number): Date {
  const result = new Date(from.getTime());
  result.setMonth(result.getMonth() + months);
  return result;
}

/** Keeps a stored filename safe: alphanumeric extension only, max 10 chars. */
function safeExtension(filename: string): string {
  const ext = extname(filename).toLowerCase().replace(/[^.a-z0-9]/g, '');
  return ext.length > 1 && ext.length <= 11 ? ext : '';
}

@Injectable()
export class DocumentsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(DOCUMENT_STORAGE) private readonly storage: DocumentStorage,
    private readonly catalogue: DocumentCatalogueService,
    private readonly audit: AuditService,
  ) {}

  // ── Upload ─────────────────────────────────────────────────────────────

  async uploadForApplication(
    applicationId: string,
    file: UploadedFileLike | undefined,
    dto: UploadDocumentDto,
    actorId: string | null,
  ) {
    if (!file) throw new BadRequestException('No file was uploaded (expected multipart field "file")');

    const type = await this.catalogue.getType(dto.documentTypeId);
    if (type.status !== 'active') throw new BadRequestException('Document type is retired');

    const allowed = type.allowedMimeTypes
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    if (allowed.length > 0 && !allowed.includes(file.mimetype)) {
      throw new UnsupportedMediaTypeException(
        `${type.name} accepts ${allowed.join(', ')} (received ${file.mimetype})`,
      );
    }

    const maxBytes = type.maxSizeMb * 1024 * 1024;
    if (file.buffer.byteLength > maxBytes) {
      throw new PayloadTooLargeException(
        `${type.name} must be ${type.maxSizeMb}MB or smaller`,
      );
    }

    if (dto.requirementId) await this.assertRequirementAccepts(dto.requirementId, type.id, type.equivalenceGroupId);

    const extractedData = this.parseExtractedData(dto.extractedData);
    const now = new Date();
    const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}${safeExtension(file.originalname)}`;
    const stored = await this.storage.put(key, file.buffer);

    // The checksum must describe the bytes we actually stored, not the upload payload.
    const checksum =
      stored.checksumSha256 || createHash('sha256').update(file.buffer).digest('hex');

    return this.db.transaction(async (tx) => {
      const [previous] = await tx
        .select({ id: schema.documents.id })
        .from(schema.documents)
        .where(
          and(
            eq(schema.documents.applicationId, applicationId),
            eq(schema.documents.documentTypeId, type.id),
            isNull(schema.documents.deletedAt),
            inArray(schema.documents.status, ['rejected', 'expired']),
          ),
        )
        .orderBy(desc(schema.documents.uploadedAt))
        .limit(1);

      if (previous) {
        await tx
          .update(schema.documents)
          .set({ status: 'superseded', updatedBy: actorId, updatedAt: now })
          .where(eq(schema.documents.id, previous.id));
      }

      const [row] = await tx
        .insert(schema.documents)
        .values({
          applicationId,
          documentTypeId: type.id,
          requirementId: dto.requirementId ?? null,
          storageKey: stored.key,
          originalFilename: file.originalname.slice(0, 255),
          mimeType: file.mimetype,
          sizeBytes: stored.sizeBytes,
          checksumSha256: checksum,
          status: 'pending',
          isCertifiedCopy: dto.isCertifiedCopy === 'true',
          extractedData,
          supersedesDocumentId: previous?.id ?? null,
          uploadedBy: actorId,
          uploadedAt: now,
          createdBy: actorId,
          updatedBy: actorId,
        })
        .returning();

      await this.audit.record(
        {
          action: 'admission.document.uploaded',
          targetType: 'document',
          targetId: row.id,
          actorId,
          actorType: actorId === null ? 'system' : 'user',
          ...(actorId === null ? { actorLabel: 'Applicant portal' } : {}),
          newState: {
            applicationId,
            documentType: type.code,
            originalFilename: row.originalFilename,
            sizeBytes: row.sizeBytes,
            supersedesDocumentId: previous?.id ?? null,
          },
        },
        tx,
      );

      return row;
    });
  }

  // ── Verification ───────────────────────────────────────────────────────

  async verify(documentId: string, dto: VerifyDocumentDto, actorId: string) {
    const [document] = await this.db
      .select()
      .from(schema.documents)
      .where(and(eq(schema.documents.id, documentId), isNull(schema.documents.deletedAt)))
      .limit(1);
    if (!document) throw new NotFoundException('Document not found');
    if (document.status === 'verified') throw new BadRequestException('Document is already verified');
    if (document.status === 'superseded') throw new BadRequestException('Document was superseded by a newer upload');
    if (document.status === 'rejected') throw new BadRequestException('Rejected documents cannot be verified; ask for a new upload');

    const type = await this.catalogue.getType(document.documentTypeId);
    const now = new Date();
    const expiresAt = type.validityMonths ? addMonths(now, type.validityMonths) : null;

    const [row] = await this.db
      .update(schema.documents)
      .set({
        status: 'verified',
        verifiedBy: actorId,
        verifiedAt: now,
        verificationNotes: dto.notes,
        ...(dto.originalSighted
          ? { originalSightedBy: actorId, originalSightedAt: now }
          : {}),
        expiresAt,
        updatedBy: actorId,
        updatedAt: now,
      })
      .where(eq(schema.documents.id, documentId))
      .returning();

    await this.audit.record({
      action: 'admission.document.verified',
      targetType: 'document',
      targetId: row.id,
      previousState: { status: document.status },
      newState: {
        status: row.status,
        documentType: type.code,
        originalSighted: Boolean(dto.originalSighted),
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
      },
    });
    return row;
  }

  async reject(documentId: string, dto: RejectDocumentDto, actorId: string) {
    const [document] = await this.db
      .select()
      .from(schema.documents)
      .where(and(eq(schema.documents.id, documentId), isNull(schema.documents.deletedAt)))
      .limit(1);
    if (!document) throw new NotFoundException('Document not found');
    if (document.status === 'verified') throw new BadRequestException('Verified documents cannot be rejected');

    const [row] = await this.db
      .update(schema.documents)
      .set({
        status: 'rejected',
        rejectionReason: dto.reason,
        verifiedBy: actorId,
        verifiedAt: new Date(),
        updatedBy: actorId,
        updatedAt: new Date(),
      })
      .where(eq(schema.documents.id, documentId))
      .returning();

    await this.audit.record({
      action: 'admission.document.rejected',
      targetType: 'document',
      targetId: row.id,
      previousState: { status: document.status },
      newState: { status: row.status },
      reason: dto.reason,
    });
    return row;
  }

  async waive(applicationId: string, dto: WaiveRequirementDto, actorId: string) {
    const [requirement] = await this.db
      .select()
      .from(schema.documentRequirements)
      .where(eq(schema.documentRequirements.id, dto.requirementId))
      .limit(1);
    if (!requirement) throw new NotFoundException('Document requirement not found');
    if (!requirement.waiverAllowed) {
      throw new BadRequestException(`Requirement "${requirement.code}" does not allow waivers`);
    }

    const [row] = await this.db
      .insert(schema.documentWaivers)
      .values({
        applicationId,
        requirementId: requirement.id,
        reason: dto.reason,
        waivedBy: actorId,
      })
      .onConflictDoUpdate({
        target: [schema.documentWaivers.applicationId, schema.documentWaivers.requirementId],
        set: { reason: dto.reason, waivedBy: actorId, waivedAt: new Date() },
      })
      .returning();

    await this.audit.record({
      action: 'admission.document.waived',
      targetType: 'document_requirement',
      targetId: requirement.id,
      newState: { applicationId, requirement: requirement.code },
      reason: dto.reason,
    });
    return row;
  }

  // ── Reads ──────────────────────────────────────────────────────────────

  listForApplication(applicationId: string) {
    return this.db
      .select({
        id: schema.documents.id,
        documentTypeId: schema.documents.documentTypeId,
        documentTypeCode: schema.documentTypes.code,
        documentTypeName: schema.documentTypes.name,
        requirementId: schema.documents.requirementId,
        status: schema.documents.status,
        originalFilename: schema.documents.originalFilename,
        mimeType: schema.documents.mimeType,
        sizeBytes: schema.documents.sizeBytes,
        isCertifiedCopy: schema.documents.isCertifiedCopy,
        verifiedBy: schema.documents.verifiedBy,
        verifiedAt: schema.documents.verifiedAt,
        rejectionReason: schema.documents.rejectionReason,
        expiresAt: schema.documents.expiresAt,
        uploadedAt: schema.documents.uploadedAt,
      })
      .from(schema.documents)
      .innerJoin(schema.documentTypes, eq(schema.documents.documentTypeId, schema.documentTypes.id))
      .where(and(eq(schema.documents.applicationId, applicationId), isNull(schema.documents.deletedAt)))
      .orderBy(desc(schema.documents.uploadedAt));
  }

  async download(documentId: string) {
    const [document] = await this.db
      .select()
      .from(schema.documents)
      .where(and(eq(schema.documents.id, documentId), isNull(schema.documents.deletedAt)))
      .limit(1);
    if (!document) throw new NotFoundException('Document not found');

    const data = await this.storage.get(document.storageKey);
    if (!data) throw new NotFoundException('Stored file is missing; the metadata row is intact');

    // Prove the bytes on disk are still the bytes that were uploaded/verified.
    const actual = createHash('sha256').update(data).digest('hex');
    if (actual !== document.checksumSha256) {
      throw new BadRequestException('Stored file failed its integrity check');
    }

    return {
      data,
      filename: document.originalFilename,
      mimeType: document.mimeType,
      status: document.status,
    };
  }

  // ── Guards ─────────────────────────────────────────────────────────────

  private parseExtractedData(raw: string | undefined): Record<string, unknown> | null {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('not an object');
      }
      return parsed as Record<string, unknown>;
    } catch {
      throw new BadRequestException('extractedData must be a JSON object');
    }
  }

  private async assertRequirementAccepts(
    requirementId: string,
    documentTypeId: string,
    equivalenceGroupId: string | null,
  ) {
    const [requirement] = await this.db
      .select()
      .from(schema.documentRequirements)
      .where(
        and(
          eq(schema.documentRequirements.id, requirementId),
          ne(schema.documentRequirements.status, 'retired'),
        ),
      )
      .limit(1);
    if (!requirement) throw new BadRequestException('Requirement not found');

    const accepted =
      requirement.requirementType === 'document_type'
        ? requirement.documentTypeId === documentTypeId
        : requirement.equivalenceGroupId !== null &&
          requirement.equivalenceGroupId === equivalenceGroupId;

    if (!accepted) {
      throw new BadRequestException(
        `This document type does not satisfy requirement "${requirement.code}"`,
      );
    }
  }
}
