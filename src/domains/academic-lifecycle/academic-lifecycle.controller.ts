import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ProgramsService } from './departments.service';
import { AcademicYearsService, SemestersService } from './academic-calendar.service';
import { EnrollmentsService } from './enrollments.service';
import {
  CreateProgramDto,
  CreateAcademicYearDto,
  CreateSemesterDto,
  CreateProgramEnrollmentDto,
  CreateSemesterRegistrationDto,
  SetSemesterStudyPeriodDto,
} from './dto/academic-lifecycle.dto';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class AcademicLifecycleController {
  constructor(
    private readonly programs: ProgramsService,
    private readonly academicYears: AcademicYearsService,
    private readonly semesters: SemestersService,
    private readonly enrollments: EnrollmentsService,
  ) {}

  // ── Programs ──────────────────────────────────────────────────────────
  @RequirePermission('academic.structure.manage')
  @Get('programs')
  listPrograms() {
    return this.programs.list();
  }

  @RequirePermission('academic.structure.manage')
  @Post('programs')
  createProgram(@Body() dto: CreateProgramDto, @Req() req: any) {
    return this.programs.create(dto, req.user.userId);
  }

  // ── Academic years ────────────────────────────────────────────────────
  @RequirePermission('academic.structure.manage')
  @Get('academic-years')
  listAcademicYears() {
    return this.academicYears.list();
  }

  @RequirePermission('academic.structure.manage')
  @Post('academic-years')
  createAcademicYear(@Body() dto: CreateAcademicYearDto) {
    return this.academicYears.create(dto);
  }

  // ── Semesters ─────────────────────────────────────────────────────────
  @RequirePermission('academic.structure.manage')
  @Get('semesters')
  listSemesters() {
    return this.semesters.list();
  }

  @RequirePermission('academic.structure.manage')
  @Post('semesters')
  createSemester(@Body() dto: CreateSemesterDto) {
    return this.semesters.create(dto);
  }

  // ── Program enrollments ───────────────────────────────────────────────
  @RequirePermission('academic.enrollment.manage')
  @Get('academic/student-enrollment')
  @Header('Cache-Control', 'no-store')
  studentEnrollment(@Query('studentNumber') studentNumber: unknown) {
    return this.enrollments.getStudentEnrollment(studentNumber);
  }

  @RequirePermission('academic.enrollment.manage')
  @Post('program-enrollments')
  createProgramEnrollment(@Body() dto: CreateProgramEnrollmentDto, @Req() req: any) {
    return this.enrollments.createProgramEnrollment(dto, req.user.userId);
  }

  // ── Semester registrations ───────────────────────────────────────────
  @RequirePermission('academic.enrollment.manage')
  @Post('semester-registrations')
  createSemesterRegistration(@Body() dto: CreateSemesterRegistrationDto, @Req() req: any) {
    return this.enrollments.createSemesterRegistration(dto, req.user.userId);
  }

  @RequirePermission('academic.enrollment.manage')
  @Post('semester-registrations/:id/study-period')
  setSemesterStudyPeriod(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetSemesterStudyPeriodDto, @Req() req: any) {
    return this.enrollments.setSemesterStudyPeriod(id, dto, req.user.userId);
  }

  @RequirePermission('academic.enrollment.manage')
  @Post('semester-registrations/:id/approve')
  approveSemesterRegistration(@Param('id') id: string, @Req() req: any) {
    return this.enrollments.approveSemesterRegistration(id, req.user.userId);
  }
}
