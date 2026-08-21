import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from './platform/database/database.module';
import { AuthModule } from './platform/auth/auth.module';
import { IdentityModule } from './domains/identity/identity.module';
import { AdmissionsModule } from './domains/admissions/admissions.module';
import { AcademicLifecycleModule } from './domains/academic-lifecycle/academic-lifecycle.module';
import { CurriculumModule } from './domains/curriculum/curriculum.module';
import { TeachingModule } from './domains/teaching/teaching.module';
import { AssessmentModule } from './domains/assessment/assessment.module';
import { FinanceModule } from './domains/finance/finance.module';
import { PolicyModule } from './domains/policy/policy.module';
import { ReportingModule } from './domains/reporting/reporting.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Global default: 100 req/min per IP. Auth endpoints override this with a
    // tighter limit via @Throttle to blunt credential-stuffing/brute-force.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    DatabaseModule,
    AuthModule,
    IdentityModule,
    AdmissionsModule,
    AcademicLifecycleModule,
    CurriculumModule,
    TeachingModule,
    AssessmentModule,
    FinanceModule,
    PolicyModule,
    ReportingModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
