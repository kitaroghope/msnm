import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentCatalogueService } from './document-catalogue.service';
import { DocumentComplianceService } from './document-compliance.service';
import { DocumentsService } from './documents.service';
import { DocumentCatalogueController } from './documents.controller';
import { DOCUMENTS_CONTRACT } from './contracts/documents.contract';
import { DOCUMENT_STORAGE } from './storage/document-storage';
import { LocalDiskStorage } from './storage/local-disk.storage';
import { AuthModule } from '../auth/auth.module';

/**
 * Document platform: catalogue, requirement rules, uploads, verification, and
 * checklist computation. Holds no domain tables and imports no domain schema —
 * callers pass the application context in, and the platform reads its own
 * catalogue and document rows.
 */
@Module({
  imports: [AuthModule],
  controllers: [DocumentCatalogueController],
  providers: [
    DocumentCatalogueService,
    DocumentsService,
    DocumentComplianceService,
    { provide: DOCUMENTS_CONTRACT, useExisting: DocumentComplianceService },
    {
      provide: DOCUMENT_STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new LocalDiskStorage(config.get<string>('DOCUMENT_STORAGE_DIR') ?? './storage/documents'),
    },
  ],
  exports: [DOCUMENTS_CONTRACT, DocumentsService, DocumentCatalogueService],
})
export class DocumentsModule {}
