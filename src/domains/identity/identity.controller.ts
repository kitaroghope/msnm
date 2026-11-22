import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/departments.dto';

/**
 * Identity's own routes. Departments live here because Phase 1 assigns the
 * Department object to the Identity domain — Academic Lifecycle only
 * references `department_id` and validates it through the Identity contract.
 */
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class IdentityController {
  constructor(private readonly departments: DepartmentsService) {}

  @RequirePermission('academic.structure.manage')
  @Get('departments')
  listDepartments() {
    return this.departments.list();
  }

  @RequirePermission('academic.structure.manage')
  @Post('departments')
  createDepartment(@Body() dto: CreateDepartmentDto, @Req() req: any) {
    return this.departments.create(dto, req.user.userId);
  }
}
