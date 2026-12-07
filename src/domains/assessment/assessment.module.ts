import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { TeachingModule } from '../teaching/teaching.module';
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';
import { ExamTimetableService } from './exam-timetable.service';
import { ExamCandidatesService } from './exam-candidates.service';
import { IdentityModule } from '../identity/identity.module';
import { GradingRulesService } from './grading-rules.service';
import { AssessmentComponentsService } from './assessment-components.service';
import { MarksService } from './marks.service';
import { ResultsService } from './results.service';
import { AssessmentController } from './assessment.controller';
import { ASSESSMENT_CONTRACT } from './contracts/assessment.contract';

@Module({
  // Assessment (position 5) may depend on Teaching, Curriculum, Academic
  // Lifecycle, and Identity per Phase 1's dependency direction.
  imports: [AuthModule, TeachingModule, AcademicLifecycleModule, IdentityModule],
  controllers: [AssessmentController],
  providers: [
    GradingRulesService,
    AssessmentComponentsService,
    MarksService,
    ResultsService,
    ExamTimetableService,
    ExamCandidatesService,
    { provide: ASSESSMENT_CONTRACT, useExisting: ResultsService },
  ],
  exports: [ASSESSMENT_CONTRACT],
})
export class AssessmentModule {}
