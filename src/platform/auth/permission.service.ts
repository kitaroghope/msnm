import { Injectable, Inject } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

type Db = NodePgDatabase<typeof schema>;

/**
 * Live permission check — deliberately not cached in the JWT, so a revoked
 * UserRole takes effect on the very next request, not on token expiry.
 */
@Injectable()
export class PermissionService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async userHasPermission(userId: string, permissionCode: string, scope?: { scopeType: string; scopeId: string }) {
    const rows = await this.db
      .select({ permissionCode: schema.permissions.code, scopeType: schema.userRoles.scopeType, scopeId: schema.userRoles.scopeId })
      .from(schema.userRoles)
      .innerJoin(schema.rolePermissions, eq(schema.rolePermissions.roleId, schema.userRoles.roleId))
      .innerJoin(schema.permissions, eq(schema.permissions.id, schema.rolePermissions.permissionId))
      .where(and(eq(schema.userRoles.userId, userId), eq(schema.userRoles.status, 'active'), eq(schema.permissions.code, permissionCode)));

    if (rows.length === 0) return false;

    // A global grant (scopeType null) always satisfies any scope request.
    if (rows.some((r) => r.scopeType === null)) return true;
    if (!scope) return true;

    return rows.some((r) => r.scopeType === scope.scopeType && r.scopeId === scope.scopeId);
  }
}
