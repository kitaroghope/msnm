import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditController } from './audit.controller';
import { RequestContextMiddleware } from './request-context.middleware';
import { AuthModule } from '../auth/auth.module';

@Global()
@Module({
  // The controller is permission-gated, so the guards need AuthModule's providers.
  imports: [AuthModule],
  controllers: [AuditController],
  providers: [AuditService, RequestContextMiddleware],
  exports: [AuditService],
})
export class AuditModule {}
