import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { DecisionsService } from './decisions.service';
import { RecordDecisionDto, IssueOfferDto, RecordAcceptanceDto } from './dto/decision.dto';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller('admissions')
export class DecisionsController {
  constructor(private readonly decisions: DecisionsService) {}

  @RequirePermission('admissions.decision.create')
  @Post('decisions')
  recordDecision(@Body() dto: RecordDecisionDto, @Req() req: any) {
    return this.decisions.recordDecision(dto, req.user.userId);
  }

  @RequirePermission('admissions.offer.issue')
  @Post('offers')
  issueOffer(@Body() dto: IssueOfferDto, @Req() req: any) {
    return this.decisions.issueOffer(dto, req.user.userId);
  }

  // Offer acceptance is the applicant's own response — in the Tier 2 magic-link
  // portal this will move behind that scoped session instead of staff auth.
  // Left staff-gated for now until the applicant portal session is built.
  @RequirePermission('admissions.applicant.review')
  @Post('offer-acceptances')
  recordAcceptance(@Body() dto: RecordAcceptanceDto, @Req() req: any) {
    return this.decisions.recordAcceptance(dto, req.user.userId);
  }
}
