import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { StaffService } from './staff.service';
import { RoleAssignmentService } from './role-assignment.service';
import { CreateStaffDto, AssignRoleDto, AssignStaffPositionDto } from './dto/staff.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PermissionGuard } from './guards/permission.guard';
import { RequirePermission } from './decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class StaffController {
  constructor(
    private readonly staff: StaffService,
    private readonly roleAssignments: RoleAssignmentService,
  ) {}

  // ── Staff profiles ────────────────────────────────────────────────────
  @RequirePermission('platform.staff.manage')
  @Get('staff')
  list() {
    return this.staff.list();
  }

  @RequirePermission('platform.staff.manage')
  @Post('staff')
  create(@Body() dto: CreateStaffDto) {
    return this.staff.create(dto);
  }

  @RequirePermission('platform.staff.manage')
  @Delete('staff/:id')
  remove(@Param('id') id: string) {
    return this.staff.softDelete(id);
  }

  // ── Roles / permissions catalog ──────────────────────────────────────
  @RequirePermission('platform.roles.manage')
  @Get('roles')
  listRoles() {
    return this.roleAssignments.listRoles();
  }

  @RequirePermission('platform.roles.manage')
  @Get('permissions')
  listPermissions() {
    return this.roleAssignments.listPermissions();
  }

  // ── Role grants (scoped, revocable) ──────────────────────────────────
  @RequirePermission('platform.roles.manage')
  @Get('users/:userId/roles')
  listUserRoles(@Param('userId') userId: string) {
    return this.roleAssignments.listActiveRolesForUser(userId);
  }

  @RequirePermission('platform.roles.manage')
  @Post('user-roles')
  assignRole(@Body() dto: AssignRoleDto, @Req() req: any) {
    return this.roleAssignments.assignRole(dto, req.user.userId);
  }

  @RequirePermission('platform.roles.manage')
  @Delete('user-roles/:id')
  revokeRole(@Param('id') id: string, @Req() req: any) {
    return this.roleAssignments.revokeRole(id, req.user.userId);
  }

  // ── Institutional positions: HOD, Dean, Lecturer, Coordinator... ────
  @RequirePermission('platform.staff.manage')
  @Get('staff/:staffProfileId/assignments')
  listStaffAssignments(@Param('staffProfileId') staffProfileId: string) {
    return this.roleAssignments.listActiveAssignmentsForStaff(staffProfileId);
  }

  @RequirePermission('platform.staff.manage')
  @Post('staff-assignments')
  assignPosition(@Body() dto: AssignStaffPositionDto, @Req() req: any) {
    return this.roleAssignments.assignStaffPosition(dto, req.user.userId);
  }

  @RequirePermission('platform.staff.manage')
  @Delete('staff-assignments/:id')
  revokePosition(@Param('id') id: string, @Req() req: any) {
    return this.roleAssignments.revokeStaffPosition(id, req.user.userId);
  }
}
