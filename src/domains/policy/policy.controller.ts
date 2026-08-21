import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ExamAccessRulesService } from './exam-access-rules.service';
import { ExamEligibilityService } from './exam-eligibility.service';
import { ProgressEvaluationsService } from './progress-evaluations.service';
import { AcademicStandingService } from './academic-standing.service';
import { GraduationDecisionsService } from './graduation-decisions.service';
import {
  CreateExamAccessRuleDto,
  EvaluateExamEligibilityDto,
  OverrideExamEligibilityDto,
  EvaluateProgressDto,
  EvaluateGraduationDto,
  ApproveGraduationDto,
} from './dto/policy.dto';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class PolicyController {
  constructor(
    private readonly examAccessRules: ExamAccessRulesService,
    private readonly examEligibility: ExamEligibilityService,
    private readonly progressEvaluations: ProgressEvaluationsService,
    private readonly academicStanding: AcademicStandingService,
    private readonly graduationDecisions: GraduationDecisionsService,
  ) {}

  // ── Exam access rules ─────────────────────────────────────────────────
  @RequirePermission('policy.manage')
  @Get('exam-access-rules')
  listRules() {
    return this.examAccessRules.list();
  }

  @RequirePermission('policy.manage')
  @Post('exam-access-rules')
  createRule(@Body() dto: CreateExamAccessRuleDto, @Req() req: any) {
    return this.examAccessRules.create(dto, req.user.userId);
  }

  // ── Exam eligibility ──────────────────────────────────────────────────
  @RequirePermission('policy.evaluate')
  @Get('students/:studentId/exam-eligibility')
  listEligibility(@Param('studentId') studentId: string) {
    return this.examEligibility.listForStudent(studentId);
  }

  @RequirePermission('policy.evaluate')
  @Post('exam-eligibility/evaluate')
  evaluateEligibility(@Body() dto: EvaluateExamEligibilityDto, @Req() req: any) {
    return this.examEligibility.evaluate(dto, req.user.userId);
  }

  @RequirePermission('policy.override')
  @Post('exam-eligibility/:id/override')
  overrideEligibility(@Param('id') id: string, @Body() dto: OverrideExamEligibilityDto, @Req() req: any) {
    return this.examEligibility.override(id, dto, req.user.userId);
  }

  // ── Progress evaluation ───────────────────────────────────────────────
  @RequirePermission('policy.evaluate')
  @Get('students/:studentId/progress-evaluations')
  listProgress(@Param('studentId') studentId: string) {
    return this.progressEvaluations.listForStudent(studentId);
  }

  @RequirePermission('policy.evaluate')
  @Post('progress-evaluations/evaluate')
  evaluateProgress(@Body() dto: EvaluateProgressDto, @Req() req: any) {
    return this.progressEvaluations.evaluate(dto, req.user.userId);
  }

  // ── Academic standing ─────────────────────────────────────────────────
  @RequirePermission('policy.evaluate')
  @Get('students/:studentId/academic-standing')
  listStanding(@Param('studentId') studentId: string) {
    return this.academicStanding.listForStudent(studentId);
  }

  @RequirePermission('policy.evaluate')
  @Post('academic-standing/derive/:progressEvaluationId')
  deriveStanding(@Param('progressEvaluationId') progressEvaluationId: string, @Req() req: any) {
    return this.academicStanding.deriveFromProgressEvaluation(progressEvaluationId, req.user.userId);
  }

  // ── Graduation decisions ──────────────────────────────────────────────
  @RequirePermission('policy.evaluate')
  @Get('students/:studentId/graduation-decisions')
  listGraduationDecisions(@Param('studentId') studentId: string) {
    return this.graduationDecisions.listForStudent(studentId);
  }

  @RequirePermission('policy.evaluate')
  @Post('graduation-decisions/evaluate')
  evaluateGraduation(@Body() dto: EvaluateGraduationDto, @Req() req: any) {
    return this.graduationDecisions.evaluate(dto, req.user.userId);
  }

  @RequirePermission('policy.graduation.approve')
  @Post('graduation-decisions/:id/approve')
  approveGraduation(@Param('id') id: string, @Body() dto: ApproveGraduationDto, @Req() req: any) {
    return this.graduationDecisions.approve(id, dto, req.user.userId);
  }
}
