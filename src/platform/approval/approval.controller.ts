import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { ApprovalService } from './approval.service';

/**
 * The institution-wide pending queue. "Show me everything waiting on a
 * decision" is one query here, instead of four module-specific tables with
 * four different column names.
 */
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class ApprovalController {
  constructor(private readonly approvals: ApprovalService) {}

  @RequirePermission('platform.approvals.view')
  @Get('approvals')
  listPending(@Query('targetType') targetType?: string) {
    return this.approvals.listPending(targetType);
  }
}
