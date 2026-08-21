import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionService } from '../permission.service';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';

/** Runs after JwtAuthGuard. Checks the live UserRole/RolePermission graph, never a JWT claim. */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<string>(PERMISSION_KEY, context.getHandler());
    if (!required) return true;

    const request = context.switchToHttp().getRequest();
    const userId: string | undefined = request.user?.userId;
    if (!userId) throw new ForbiddenException('Not authenticated');

    const allowed = await this.permissions.userHasPermission(userId, required);
    if (!allowed) throw new ForbiddenException(`Missing permission: ${required}`);
    return true;
  }
}
