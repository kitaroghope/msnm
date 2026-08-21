import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { AuthModule } from '../../platform/auth/auth.module';
import { ApplicationsService } from './applications.service';
import { ApplicationsController } from './applications.controller';
import { DecisionsService } from './decisions.service';
import { DecisionsController } from './decisions.controller';
import { ConvertApplicantToStudentAction } from './actions/convert-applicant-to-student.action';

@Module({
  // Admissions is allowed to depend on Identity (one-way, per Phase 1's
  // dependency direction) — it imports IdentityModule to get IDENTITY_CONTRACT.
  imports: [IdentityModule, AuthModule],
  controllers: [ApplicationsController, DecisionsController],
  providers: [ApplicationsService, DecisionsService, ConvertApplicantToStudentAction],
})
export class AdmissionsModule {}
