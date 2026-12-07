import { Module } from '@nestjs/common';
import { AuthModule } from '../../platform/auth/auth.module';
import { AcademicLifecycleModule } from '../academic-lifecycle/academic-lifecycle.module';
import { IdentityModule } from '../identity/identity.module';
import { TeachingModule } from '../teaching/teaching.module';
import { FeeTypesService, FeeStructuresService } from './fee-catalog.service';
import { GenerateSemesterInvoiceAction } from './actions/generate-semester-invoice.action';
import { PaymentsService } from './payments.service';
import { FinanceController } from './finance.controller';
import { FINANCE_CONTRACT } from './contracts/finance.contract';

@Module({
  imports: [AuthModule, AcademicLifecycleModule, IdentityModule, TeachingModule],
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
