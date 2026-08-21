import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { CurriculumModule } from '../curriculum/curriculum.module';
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';
import { VenuesService } from './venues.service';
import { CourseOfferingsService, TeachingAssignmentsService, TimetableSlotsService } from './course-offerings.service';
import { CourseRegistrationsService } from './course-registrations.service';
import { TeachingController } from './teaching.controller';
import { TEACHING_CONTRACT } from './contracts/teaching.contract';

@Module({
  // Teaching (position 4) may depend on Academic Lifecycle (2), Curriculum (3),
  // and Identity (1) per Phase 1's dependency direction.
  imports: [AuthModule, CurriculumModule, AcademicLifecycleModule],
  controllers: [TeachingController],
  providers: [
    VenuesService,
    CourseOfferingsService,
    TeachingAssignmentsService,
    TimetableSlotsService,
    CourseRegistrationsService,
    { provide: TEACHING_CONTRACT, useExisting: CourseOfferingsService },
  ],
  exports: [TEACHING_CONTRACT],
})
export class TeachingModule {}
