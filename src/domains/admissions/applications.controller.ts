import { Body, Controller, Get, Header, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { SubmitApplicationDto, CheckStatusDto } from './dto/submit-application.dto';
import { ConvertApplicantToStudentAction } from './actions/convert-applicant-to-student.action';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';
import { ApplicantDocumentAccess } from './applicant-document-access';

@Controller()
export class ApplicationsController {
    constructor(
        private readonly applications: ApplicationsService,
        private readonly convertApplicant: ConvertApplicantToStudentAction,
        private readonly documentAccess: ApplicantDocumentAccess,
    ) {}

    // ── Public application portal (no auth) ──────────────────────────────
    @Get('apply/options')
    options() {
        return this.applications.getApplicationOptions();
    }

    @Post('apply')
    @Header('Cache-Control', 'no-store')
    async submit(@Body() dto: SubmitApplicationDto) {
        const { applicationId, ...references } = await this.applications.submit(dto);
        return { ...references, documentUploadToken: this.documentAccess.issue(applicationId) };
    }

    @Post('apply/status')
    checkStatus(@Body() dto: CheckStatusDto) {
        return this.applications.checkStatus(dto);
    }

    @Get('admissions/application-review')
    @Header('Cache-Control', 'no-store')
    @UseGuards(JwtAuthGuard, PermissionGuard)
    @RequirePermission('admissions.applicant.review')
    review(@Query('reference') reference: unknown) {
        return this.applications.getStaffReview(reference);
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
