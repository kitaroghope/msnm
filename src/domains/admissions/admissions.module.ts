import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ApplicantDocumentAccess } from './applicant-document-access';
import { ApplicantDocumentsController } from './applicant-documents.controller';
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
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';

@Module({
  // Admissions is allowed to depend on Identity (one-way, per Phase 1's
  // dependency direction) — it imports IdentityModule to get IDENTITY_CONTRACT.
  imports: [IdentityModule, AuthModule, DocumentsModule, AcademicLifecycleModule, JwtModule.register({})],
  controllers: [ApplicationsController, DecisionsController, ApplicationDocumentsController, ApplicantDocumentsController],
  providers: [
    ApplicationsService,
    DecisionsService,
    ConvertApplicantToStudentAction,
    ApplicationDocumentsService,
    ApplicantDocumentAccess,
  ],
})
export class AdmissionsModule {}
