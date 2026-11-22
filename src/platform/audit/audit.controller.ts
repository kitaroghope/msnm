import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';

/**
 * Read-only investigation endpoint. There is deliberately no create/update/
 * delete route: rows only ever arrive through AuditService inside a business
 * transaction, and the table itself rejects mutation.
 */
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @RequirePermission('platform.audit.view')
  @Get()
  list(
    @Query('targetType') targetType?: string,
    @Query('targetId') targetId?: string,
    @Query('actorId') actorId?: string,
    @Query('action') action?: string,
    @Query('since') since?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? Number(limit) : undefined;
    return this.audit.query({
      targetType,
      targetId,
      actorId,
      action,
      since: since ? new Date(since) : undefined,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    });
  }
}
