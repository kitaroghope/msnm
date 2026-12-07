import { Global, Module } from '@nestjs/common';
import { ApprovalService } from './approval.service';
import { ApprovalController } from './approval.controller';
import { APPROVAL_CONTRACT } from './contracts/approval.contract';
import { AuthModule } from '../auth/auth.module';

/**
 * Global approval foundation. Every domain that needs a governed decision
 * injects APPROVAL_CONTRACT and follows the same pattern.
 */
@Global()
@Module({
  imports: [AuthModule],
  controllers: [ApprovalController],
  providers: [ApprovalService, { provide: APPROVAL_CONTRACT, useExisting: ApprovalService }],
  exports: [APPROVAL_CONTRACT],
})
export class ApprovalModule {}
