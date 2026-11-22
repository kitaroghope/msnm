import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { GradingRulesService } from './grading-rules.service';
import { AssessmentComponentsService } from './assessment-components.service';
import { MarksService } from './marks.service';
import { ResultsService } from './results.service';
import { CreateGradingRuleDto, CreateAssessmentComponentDto, EnterMarkDto, ModerateMarkDto, ApproveResultDto } from './dto/assessment.dto';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class AssessmentController {
  constructor(
    private readonly gradingRules: GradingRulesService,
    private readonly components: AssessmentComponentsService,
    private readonly marks: MarksService,
    private readonly results: ResultsService,
  ) {}

  // ── Grading rules ─────────────────────────────────────────────────────
  @RequirePermission('assessment.manage')
  @Get('grading-rules')
  listGradingRules() {
    return this.gradingRules.list();
  }

  @RequirePermission('assessment.manage')
  @Post('grading-rules')
  createGradingRule(@Body() dto: CreateGradingRuleDto, @Req() req: any) {
    return this.gradingRules.create(dto, req.user.userId);
  }

  // ── Assessment components ────────────────────────────────────────────
  @RequirePermission('assessment.manage')
  @Get('course-offerings/:id/assessment-components')
  listComponents(@Param('id') id: string) {
    return this.components.listForOffering(id);
  }

  @RequirePermission('assessment.manage')
  @Post('assessment-components')
  createComponent(@Body() dto: CreateAssessmentComponentDto, @Req() req: any) {
    return this.components.create(dto, req.user.userId);
  }

  // ── Marks ─────────────────────────────────────────────────────────────
  @RequirePermission('assessment.mark.enter')
  @Get('course-attempts/:id/marks')
  listMarks(@Param('id') id: string) {
    return this.marks.listForAttempt(id);
  }

  @RequirePermission('assessment.mark.enter')
  @Post('marks')
  enterMark(@Body() dto: EnterMarkDto, @Req() req: any) {
    return this.marks.enter(dto, req.user.userId);
  }

  @RequirePermission('assessment.mark.moderate')
  @Post('marks/:id/moderate')
  moderateMark(@Param('id') id: string, @Body() dto: ModerateMarkDto, @Req() req: any) {
    return this.marks.moderate(id, dto, req.user.userId);
  }

  @RequirePermission('assessment.mark.moderate')
  @Post('marks/:id/lock')
  lockMark(@Param('id') id: string, @Req() req: any) {
    return this.marks.lock(id, req.user.userId);
  }

  // ── Results ───────────────────────────────────────────────────────────
  @RequirePermission('assessment.result.approve')
  @Post('results/approve')
  approveResult(@Body() dto: ApproveResultDto, @Req() req: any) {
    return this.results.approve(dto, req.user.userId);
  }

  @RequirePermission('assessment.result.publish')
  @Post('course-attempts/:id/results/publish')
  publishResult(@Param('id') id: string, @Req() req: any) {
    return this.results.publish(id, req.user.userId);
  }
}
