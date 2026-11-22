import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';
import { IdentityModule } from '../identity/identity.module';
import { AssessmentModule } from '../assessment/assessment.module';
import { FinanceModule } from '../finance/finance.module';
import { ExamAccessRulesService } from './exam-access-rules.service';
import { ExamEligibilityService } from './exam-eligibility.service';
import { ProgressEvaluationsService } from './progress-evaluations.service';
import { AcademicStandingService } from './academic-standing.service';
import { GraduationDecisionsService } from './graduation-decisions.service';
import { PolicyController } from './policy.controller';
import { POLICY_CONTRACT } from './contracts/policy.contract';
import { PolicyQueryService } from './policy-query.service';

@Module({
  // Policy may read from Academic Lifecycle, Curriculum, Assessment, Finance,
  // and Identity per Phase 1's dependency matrix — Identity is foundational,
  // and policy decisions are recorded against a student.
  imports: [AuthModule, AcademicLifecycleModule, AssessmentModule, FinanceModule, IdentityModule],
  controllers: [PolicyController],
  providers: [
    ExamAccessRulesService,
    ExamEligibilityService,
    ProgressEvaluationsService,
    AcademicStandingService,
    GraduationDecisionsService,
    PolicyQueryService,
    // The contract is a read facade over all four policy outcomes
    // (eligibility, standing, progression, graduation), not one service.
    { provide: POLICY_CONTRACT, useExisting: PolicyQueryService },
  ],
  exports: [POLICY_CONTRACT],
})
export class PolicyModule {}
