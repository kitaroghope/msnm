import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';
import { AssessmentModule } from '../assessment/assessment.module';
import { FinanceModule } from '../finance/finance.module';
import { ExamAccessRulesService } from './exam-access-rules.service';
import { ExamEligibilityService } from './exam-eligibility.service';
import { ProgressEvaluationsService } from './progress-evaluations.service';
import { AcademicStandingService } from './academic-standing.service';
import { GraduationDecisionsService } from './graduation-decisions.service';
import { PolicyController } from './policy.controller';
import { POLICY_CONTRACT } from './contracts/policy.contract';

@Module({
  // Policy may read from Academic Lifecycle, Curriculum, Assessment, and
  // Finance per Phase 1's dependency matrix.
  imports: [AuthModule, AcademicLifecycleModule, AssessmentModule, FinanceModule],
  controllers: [PolicyController],
  providers: [
    ExamAccessRulesService,
    ExamEligibilityService,
    ProgressEvaluationsService,
    AcademicStandingService,
    GraduationDecisionsService,
    { provide: POLICY_CONTRACT, useExisting: GraduationDecisionsService },
  ],
  exports: [POLICY_CONTRACT],
})
export class PolicyModule {}
