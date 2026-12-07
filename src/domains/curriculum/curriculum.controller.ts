import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CourseUnitsService } from './course-units.service';
import { CurriculaService, CurriculumVersionsService } from './curricula.service';
import { RequirementsService } from './requirements.service';
import { StudentCurriculumAssignmentsService } from './student-curriculum-assignments.service';
import { PrerequisitesService } from './prerequisites.service';
import {
  CreateCourseUnitDto,
  CreateCurriculumDto,
  CreateCurriculumVersionDto,
  CreateRequirementCategoryDto,
  CreateCurriculumRequirementDto,
  AddCurriculumRequirementUnitDto,
  AssignStudentCurriculumDto,
  CreatePrerequisiteDto,
} from './dto/curriculum.dto';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class CurriculumController {
  constructor(
    private readonly courseUnits: CourseUnitsService,
    private readonly curricula: CurriculaService,
    private readonly versions: CurriculumVersionsService,
    private readonly requirements: RequirementsService,
    private readonly assignments: StudentCurriculumAssignmentsService,
    private readonly prerequisites: PrerequisitesService,
  ) {}

  // ── Course units ──────────────────────────────────────────────────────
  @RequirePermission('curriculum.manage')
  @Get('course-units')
  listCourseUnits() {
    return this.courseUnits.list();
  }

  @RequirePermission('curriculum.manage')
  @Post('course-units')
  createCourseUnit(@Body() dto: CreateCourseUnitDto, @Req() req: any) {
    return this.courseUnits.create(dto, req.user.userId);
  }

  // ── Curricula ─────────────────────────────────────────────────────────
  @RequirePermission('curriculum.manage')
  @Get('curricula')
  listCurricula() {
    return this.curricula.list();
  }

  @RequirePermission('curriculum.manage')
  @Post('curricula')
  createCurriculum(@Body() dto: CreateCurriculumDto, @Req() req: any) {
    return this.curricula.create(dto, req.user.userId);
  }

  // ── Curriculum versions ──────────────────────────────────────────────
  @RequirePermission('curriculum.manage')
  @Get('curriculum-versions')
  listVersions() {
    return this.versions.list();
  }

  @RequirePermission('curriculum.manage')
  @Get('curriculum-versions/:id/study-plan')
  getStudyPlan(@Param('id', ParseUUIDPipe) id: string) {
    return this.requirements.getStudyPlan(id);
  }

  @RequirePermission('curriculum.manage')
  @Post('curriculum-versions')
  createVersion(@Body() dto: CreateCurriculumVersionDto, @Req() req: any) {
    return this.versions.create(dto, req.user.userId);
  }

  @RequirePermission('curriculum.manage')
  @Post('curriculum-versions/:id/publish')
  publishVersion(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.versions.publish(id, req.user.userId);
  }

  // ── Requirement categories ───────────────────────────────────────────
  @RequirePermission('curriculum.manage')
  @Get('requirement-categories')
  listCategories() {
    return this.requirements.listCategories();
  }

  @RequirePermission('curriculum.manage')
  @Post('requirement-categories')
  createCategory(@Body() dto: CreateRequirementCategoryDto) {
    return this.requirements.createCategory(dto);
  }

  // ── Curriculum requirements ──────────────────────────────────────────
  @RequirePermission('curriculum.manage')
  @Get('curriculum-requirements')
  listRequirements(@Query('curriculumVersionId', ParseUUIDPipe) curriculumVersionId: string) {
    return this.requirements.listRequirements(curriculumVersionId);
  }

  @RequirePermission('curriculum.manage')
  @Post('curriculum-requirements')
  createRequirement(@Body() dto: CreateCurriculumRequirementDto, @Req() req: any) {
    return this.requirements.createRequirement(dto, req.user.userId);
  }

  @RequirePermission('curriculum.manage')
  @Post('curriculum-requirement-units')
  addRequirementUnit(@Body() dto: AddCurriculumRequirementUnitDto, @Req() req: any) {
    return this.requirements.addRequirementUnit(dto, req.user.userId);
  }

  // ── Prerequisites ────────────────────────────────────────────────────
  @RequirePermission('curriculum.manage')
  @Get('course-units/:courseUnitId/prerequisites')
  listPrerequisites(@Param('courseUnitId') courseUnitId: string) {
    return this.prerequisites.listForCourseUnit(courseUnitId);
  }

  @RequirePermission('curriculum.manage')
  @Post('course-unit-prerequisites')
  createPrerequisite(@Body() dto: CreatePrerequisiteDto, @Req() req: any) {
    return this.prerequisites.create(dto, req.user.userId);
  }

  @RequirePermission('curriculum.manage')
  @Delete('course-unit-prerequisites/:id')
  removePrerequisite(@Param('id') id: string, @Req() req: any) {
    return this.prerequisites.remove(id, req.user.userId);
  }

  // ── Student curriculum assignment ────────────────────────────────────
  @RequirePermission('curriculum.assign')
  @Get('program-enrollments/:id/curriculum-assignments')
  listAssignments(@Param('id', ParseUUIDPipe) enrollmentId: string) {
    return this.assignments.listForEnrollment(enrollmentId);
  }

  @RequirePermission('curriculum.assign')
  @Post('student-curriculum-assignments')
  assignStudent(@Body() dto: AssignStudentCurriculumDto, @Req() req: any) {
    return this.assignments.assign(dto, req.user.userId);
  }
}
