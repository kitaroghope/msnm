import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { IdentityModule } from '../identity/identity.module';
import { ProgramsService } from './departments.service';
import { AcademicYearsService, SemestersService } from './academic-calendar.service';
import { EnrollmentsService } from './enrollments.service';
import { AcademicLifecycleController } from './academic-lifecycle.controller';
import { ACADEMIC_LIFECYCLE_CONTRACT } from './contracts/academic-lifecycle.contract';

@Module({
  // Identity is the foundational domain: Academic Lifecycle may depend on it
  // (Phase 1's matrix) to validate the student and department ids it stores.
  imports: [AuthModule, IdentityModule],
  controllers: [AcademicLifecycleController],
  providers: [
    ProgramsService,
    AcademicYearsService,
    SemestersService,
    EnrollmentsService,
    { provide: ACADEMIC_LIFECYCLE_CONTRACT, useExisting: EnrollmentsService },
  ],
  exports: [ACADEMIC_LIFECYCLE_CONTRACT],
})
export class AcademicLifecycleModule {}
