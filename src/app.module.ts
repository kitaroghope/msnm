import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { validateEnv } from './platform/config/env.validation';
import { DatabaseModule } from './platform/database/database.module';
import { AuditModule } from './platform/audit/audit.module';
import { RequestContextMiddleware } from './platform/audit/request-context.middleware';
import { NumberingModule } from './platform/numbering/numbering.module';
import { DocumentsModule } from './platform/documents/documents.module';
import { ApprovalModule } from './platform/approval/approval.module';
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
    // validate runs before any provider is constructed: a bad DATABASE_URL or
    // weak JWT secret fails at boot, not on the first request that needs it.
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // Global default: 100 req/min per IP. Auth endpoints override this with a
    // tighter limit via @Throttle to blunt credential-stuffing/brute-force.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    DatabaseModule,
    AuditModule,
    NumberingModule,
    DocumentsModule,
    ApprovalModule,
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
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Runs for every route so audit rows always carry a request id and client
    // metadata. `{*splat}` is the Express 5 / path-to-regexp v8 wildcard form.
    consumer
      .apply(RequestContextMiddleware)
      .forRoutes({ path: '{*splat}', method: RequestMethod.ALL });
  }
}
