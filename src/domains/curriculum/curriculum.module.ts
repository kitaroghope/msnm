import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { CourseUnitsService } from './course-units.service';
import { CurriculaService, CurriculumVersionsService } from './curricula.service';
import { RequirementsService } from './requirements.service';
import { StudentCurriculumAssignmentsService } from './student-curriculum-assignments.service';
import { CurriculumController } from './curriculum.controller';
import { CURRICULUM_CONTRACT } from './contracts/curriculum.contract';

@Module({
  imports: [AuthModule],
  controllers: [CurriculumController],
  providers: [
    CourseUnitsService,
    CurriculaService,
    CurriculumVersionsService,
    RequirementsService,
    StudentCurriculumAssignmentsService,
    { provide: CURRICULUM_CONTRACT, useExisting: StudentCurriculumAssignmentsService },
  ],
  exports: [CURRICULUM_CONTRACT],
})
export class CurriculumModule {}
