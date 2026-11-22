import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';
import { IdentityModule } from '../identity/identity.module';
import { FeeTypesService, FeeStructuresService } from './fee-catalog.service';
import { GenerateSemesterInvoiceAction } from './actions/generate-semester-invoice.action';
import { PaymentsService } from './payments.service';
import { FinanceController } from './finance.controller';
import { FINANCE_CONTRACT } from './contracts/finance.contract';

@Module({
  // Finance may depend only on Academic Lifecycle and Identity per Phase 1's
  // dependency matrix — deliberately does not import Teaching/Curriculum/Assessment.
  imports: [AuthModule, AcademicLifecycleModule, IdentityModule],
  controllers: [FinanceController],
  providers: [
    FeeTypesService,
    FeeStructuresService,
    GenerateSemesterInvoiceAction,
    PaymentsService,
    { provide: FINANCE_CONTRACT, useExisting: PaymentsService },
  ],
  exports: [FINANCE_CONTRACT],
})
export class FinanceModule {}
