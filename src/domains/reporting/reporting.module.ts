import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { IdentityModule } from '../identity/identity.module';
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';
import { CurriculumModule } from '../curriculum/curriculum.module';
import { AssessmentModule } from '../assessment/assessment.module';
import { FinanceModule } from '../finance/finance.module';
import { PolicyModule } from '../policy/policy.module';
import { TranscriptsService } from './transcripts.service';
import { ReportsService } from './reports.service';
import { ReportingController } from './reporting.controller';

@Module({
  // Reporting (position 8) is terminal — may read from every earlier domain,
  // owns none of their data, and nothing depends on Reporting in turn.
  imports: [AuthModule, IdentityModule, AcademicLifecycleModule, CurriculumModule, AssessmentModule, FinanceModule, PolicyModule],
  controllers: [ReportingController],
  providers: [TranscriptsService, ReportsService],
})
export class ReportingModule {}
