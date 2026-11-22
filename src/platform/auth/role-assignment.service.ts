import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module';
import { AuditService } from '../audit/audit.service';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AssignRoleDto, AssignStaffPositionDto } from './dto/staff.dto';

type Db = NodePgDatabase<typeof schema>;

/**
 * Implements the "loosely attached, revocable" grant pattern: nothing is
 * ever deleted, only marked revoked with an actor + timestamp, so history
 * stays intact and revocation takes effect on the very next permission
 * check (no caching, no waiting for token expiry).
 */
@Injectable()
export class RoleAssignmentService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  listRoles() {
    return this.db.select().from(schema.roles).where(isNull(schema.roles.deletedAt));
  }

  listPermissions() {
    return this.db.select().from(schema.permissions);
  }

  async listActiveRolesForUser(userId: string) {
    return this.db
      .select({
        userRoleId: schema.userRoles.id,
        roleId: schema.roles.id,
        roleCode: schema.roles.code,
        scopeType: schema.userRoles.scopeType,
        scopeId: schema.userRoles.scopeId,
        assignedAt: schema.userRoles.assignedAt,
      })
      .from(schema.userRoles)
      .innerJoin(schema.roles, eq(schema.roles.id, schema.userRoles.roleId))
      .where(and(eq(schema.userRoles.userId, userId), eq(schema.userRoles.status, 'active')));
  }

  async assignRole(dto: AssignRoleDto, assignedBy: string) {
    const [role] = await this.db.select().from(schema.roles).where(eq(schema.roles.id, dto.roleId)).limit(1);
    if (!role) throw new NotFoundException('Role not found');

    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(schema.userRoles)
        .values({
          userId: dto.userId,
          roleId: dto.roleId,
          scopeType: dto.scopeType,
          scopeId: dto.scopeId,
          status: 'active',
          assignedBy,
        })
        .returning();

      await this.audit.record(
        {
          action: 'platform.role.granted',
          targetType: 'user_role',
          targetId: row.id,
          actorId: assignedBy,
          previousState: { grantExisted: false },
          newState: {
            userId: row.userId,
            roleCode: role.code,
            scopeType: row.scopeType,
            scopeId: row.scopeId,
            status: row.status,
          },
        },
        tx,
      );

      return row;
    });
  }

  async revokeRole(userRoleId: string, revokedBy: string) {
    const [existing] = await this.db.select().from(schema.userRoles).where(eq(schema.userRoles.id, userRoleId)).limit(1);
    if (!existing) throw new BadRequestException('Role grant not found or already revoked');

    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.userRoles)
        .set({ status: 'revoked', revokedBy, revokedAt: new Date() })
        .where(and(eq(schema.userRoles.id, userRoleId), eq(schema.userRoles.status, 'active')))
        .returning();
      if (!row) throw new BadRequestException('Role grant not found or already revoked');

      await this.audit.record(
        {
          action: 'platform.role.revoked',
          targetType: 'user_role',
          targetId: row.id,
          actorId: revokedBy,
          previousState: { status: existing.status, userId: existing.userId, roleId: existing.roleId },
          newState: { status: row.status, revokedAt: row.revokedAt },
        },
        tx,
      );

      return row;
    });
  }

  async listActiveAssignmentsForStaff(staffProfileId: string) {
    return this.db
      .select()
      .from(schema.staffAssignments)
      .where(and(eq(schema.staffAssignments.staffProfileId, staffProfileId), eq(schema.staffAssignments.status, 'active')));
  }

  async assignStaffPosition(dto: AssignStaffPositionDto, assignedBy: string) {
    const [profile] = await this.db.select().from(schema.staffProfiles).where(eq(schema.staffProfiles.id, dto.staffProfileId)).limit(1);
    if (!profile) throw new NotFoundException('Staff profile not found');

    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(schema.staffAssignments)
        .values({
          staffProfileId: dto.staffProfileId,
          assignmentType: dto.assignmentType,
          scopeType: dto.scopeType,
          scopeId: dto.scopeId,
          status: 'active',
          assignedBy,
        })
        .returning();

      await this.audit.record(
        {
          action: 'platform.staff.position_assigned',
          targetType: 'staff_assignment',
          targetId: row.id,
          actorId: assignedBy,
          previousState: { assignmentExisted: false },
          newState: {
            staffProfileId: row.staffProfileId,
            assignmentType: row.assignmentType,
            scopeType: row.scopeType,
            scopeId: row.scopeId,
            status: row.status,
          },
        },
        tx,
      );

      return row;
    });
  }

  async revokeStaffPosition(assignmentId: string, revokedBy: string) {
    const [existing] = await this.db.select().from(schema.staffAssignments).where(eq(schema.staffAssignments.id, assignmentId)).limit(1);
    if (!existing) throw new BadRequestException('Staff assignment not found or already revoked');

    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.staffAssignments)
        .set({ status: 'revoked', revokedBy, revokedAt: new Date() })
        .where(and(eq(schema.staffAssignments.id, assignmentId), eq(schema.staffAssignments.status, 'active')))
        .returning();
      if (!row) throw new BadRequestException('Staff assignment not found or already revoked');

      await this.audit.record(
        {
          action: 'platform.staff.position_revoked',
          targetType: 'staff_assignment',
          targetId: row.id,
          actorId: revokedBy,
          previousState: { status: existing.status, assignmentType: existing.assignmentType },
          newState: { status: row.status, revokedAt: row.revokedAt },
        },
        tx,
      );

      return row;
    });
  }
}
