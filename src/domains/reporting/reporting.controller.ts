import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { TranscriptsService } from './transcripts.service';
import { ReportsService } from './reports.service';
import { GenerateTranscriptDto } from './dto/reporting.dto';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class ReportingController {
  constructor(
    private readonly transcripts: TranscriptsService,
    private readonly reports: ReportsService,
  ) {}

  // ── Transcripts ───────────────────────────────────────────────────────
  @RequirePermission('reporting.transcript.preview')
  @Post('transcripts/preview')
  preview(@Body() dto: GenerateTranscriptDto) {
    return this.transcripts.preview(dto);
  }

  @RequirePermission('reporting.transcript.view')
  @Get('students/:studentId/transcripts')
  listForStudent(@Param('studentId') studentId: string) {
    return this.transcripts.listForStudent(studentId);
  }

  @RequirePermission('reporting.transcript.issue')
  @Post('transcripts/issue')
  issue(@Body() dto: GenerateTranscriptDto, @Req() req: any) {
    return this.transcripts.issue(dto, req.user.userId);
  }

  @RequirePermission('reporting.transcript.issue')
  @Post('transcripts/:id/revoke')
  revoke(@Param('id') id: string, @Body('reason') reason: string, @Req() req: any) {
    return this.transcripts.revoke(id, reason, req.user.userId);
  }

  // ── Reports ───────────────────────────────────────────────────────────
  @RequirePermission('reporting.report.generate')
  @Get('reports')
  listReports() {
    return this.reports.list();
  }

  @RequirePermission('reporting.report.generate')
  @Post('reports/student-summary')
  generateStudentSummary(@Query('studentId') studentId: string, @Query('programEnrollmentId') programEnrollmentId: string, @Req() req: any) {
    return this.reports.generateStudentSummary(studentId, programEnrollmentId, req.user.userId);
  }
}
