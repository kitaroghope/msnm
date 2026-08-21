import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { DepartmentsService, ProgramsService } from './departments.service';
import { AcademicYearsService, SemestersService } from './academic-calendar.service';
import { EnrollmentsService } from './enrollments.service';
import { AcademicLifecycleController } from './academic-lifecycle.controller';
import { ACADEMIC_LIFECYCLE_CONTRACT } from './contracts/academic-lifecycle.contract';

@Module({
  imports: [AuthModule],
  controllers: [AcademicLifecycleController],
  providers: [
    DepartmentsService,
    ProgramsService,
    AcademicYearsService,
    SemestersService,
    EnrollmentsService,
    { provide: ACADEMIC_LIFECYCLE_CONTRACT, useExisting: EnrollmentsService },
  ],
  exports: [ACADEMIC_LIFECYCLE_CONTRACT],
})
export class AcademicLifecycleModule {}
