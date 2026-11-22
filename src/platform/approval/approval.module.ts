import { Global, Module } from '@nestjs/common';
import { ApprovalService } from './approval.service';
import { ApprovalController } from './approval.controller';
import { APPROVAL_CONTRACT } from './contracts/approval.contract';

/**
 * Global approval foundation. Every domain that needs a governed decision
 * injects APPROVAL_CONTRACT and follows the same pattern.
 */
@Global()
@Module({
  controllers: [ApprovalController],
  providers: [ApprovalService, { provide: APPROVAL_CONTRACT, useExisting: ApprovalService }],
  exports: [APPROVAL_CONTRACT],
})
export class ApprovalModule {}
