import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { SubmitApplicationDto, CheckStatusDto } from './dto/submit-application.dto';
import { ConvertApplicantToStudentAction } from './actions/convert-applicant-to-student.action';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@Controller()
export class ApplicationsController {
  constructor(
    private readonly applications: ApplicationsService,
    private readonly convertApplicant: ConvertApplicantToStudentAction,
  ) {}

  // ── Public application portal (no auth) ──────────────────────────────
  @Post('apply')
  submit(@Body() dto: SubmitApplicationDto) {
    return this.applications.submit(dto);
  }

  @Post('apply/status')
  checkStatus(@Body() dto: CheckStatusDto) {
    return this.applications.checkStatus(dto);
  }

  // ── Staff-only conversion action ─────────────────────────────────────
  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('admissions.applicant.convert')
  @Post('admissions/offer-acceptances/:offerAcceptanceId/convert')
  convert(@Param('offerAcceptanceId') offerAcceptanceId: string, @Req() req: any) {
    return this.convertApplicant.execute({
      offerAcceptanceId,
      convertedBy: req.user.userId,
    });
  }
}
