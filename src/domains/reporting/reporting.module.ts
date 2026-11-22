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
import { ReportingQueryService } from './reporting-query.service';
import { REPORTING_CONTRACT } from './contracts/reporting.contract';

@Module({
  // Reporting (position 8) is terminal — may read from every earlier domain,
  // owns none of their data, and nothing depends on Reporting in turn.
  imports: [AuthModule, IdentityModule, AcademicLifecycleModule, CurriculumModule, AssessmentModule, FinanceModule, PolicyModule],
  controllers: [ReportingController],
  providers: [
    TranscriptsService,
    ReportsService,
    ReportingQueryService,
    // Reporting is terminal: nothing inside the app consumes it today, but the
    // baseline requires a stable surface for outside consumers (portal,
    // verifier, regulator export).
    { provide: REPORTING_CONTRACT, useExisting: ReportingQueryService },
  ],
  exports: [REPORTING_CONTRACT],
})
export class ReportingModule {}
