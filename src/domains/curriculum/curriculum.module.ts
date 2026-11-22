import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { IdentityModule } from '../identity/identity.module';
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';
import { CourseUnitsService } from './course-units.service';
import { CurriculaService, CurriculumVersionsService } from './curricula.service';
import { RequirementsService } from './requirements.service';
import { StudentCurriculumAssignmentsService } from './student-curriculum-assignments.service';
import { PrerequisitesService } from './prerequisites.service';
import { CurriculumController } from './curriculum.controller';
import { CURRICULUM_CONTRACT } from './contracts/curriculum.contract';

@Module({
  // Curriculum may depend on Academic Lifecycle and Identity for ownership
  // references (Phase 1's matrix): a curriculum assignment names a student and
  // a program enrollment, and both must resolve.
  imports: [AuthModule, IdentityModule, AcademicLifecycleModule],
  controllers: [CurriculumController],
  providers: [
    CourseUnitsService,
    CurriculaService,
    CurriculumVersionsService,
    RequirementsService,
    StudentCurriculumAssignmentsService,
    PrerequisitesService,
    { provide: CURRICULUM_CONTRACT, useExisting: StudentCurriculumAssignmentsService },
  ],
  exports: [CURRICULUM_CONTRACT],
})
export class CurriculumModule {}
