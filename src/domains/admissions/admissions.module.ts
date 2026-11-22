import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { AuthModule } from '../../platform/auth/auth.module';
import { DocumentsModule } from '../../platform/documents/documents.module';
import { ApplicationsService } from './applications.service';
import { ApplicationsController } from './applications.controller';
import { DecisionsService } from './decisions.service';
import { DecisionsController } from './decisions.controller';
import { ConvertApplicantToStudentAction } from './actions/convert-applicant-to-student.action';
import { ApplicationDocumentsService } from './application-documents.service';
import { ApplicationDocumentsController } from './application-documents.controller';

@Module({
  // Admissions is allowed to depend on Identity (one-way, per Phase 1's
  // dependency direction) — it imports IdentityModule to get IDENTITY_CONTRACT.
  imports: [IdentityModule, AuthModule, DocumentsModule],
  controllers: [ApplicationsController, DecisionsController, ApplicationDocumentsController],
  providers: [
    ApplicationsService,
    DecisionsService,
    ConvertApplicantToStudentAction,
    ApplicationDocumentsService,
  ],
})
export class AdmissionsModule {}
