import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { VenuesService } from './venues.service';
import { CourseOfferingsService, TeachingAssignmentsService, TimetableSlotsService } from './course-offerings.service';
import { CourseRegistrationsService } from './course-registrations.service';
import { CourseRegistrationChangesService } from './course-registration-changes.service';
import {
  CreateVenueDto,
  CreateCourseOfferingDto,
  CreateTeachingAssignmentDto,
  CreateTimetableSlotDto,
  CreateCourseRegistrationDto,
  RequestCourseAddDto,
  RequestCourseDropDto,
  DecideCourseChangeDto,
} from './dto/teaching.dto';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class TeachingController {
  constructor(
    private readonly venues: VenuesService,
    private readonly offerings: CourseOfferingsService,
    private readonly teachingAssignments: TeachingAssignmentsService,
    private readonly timetableSlots: TimetableSlotsService,
    private readonly registrations: CourseRegistrationsService,
    private readonly changes: CourseRegistrationChangesService,
  ) {}

  // ── Venues ────────────────────────────────────────────────────────────
  @RequirePermission('teaching.manage')
  @Get('venues')
  listVenues() {
    return this.venues.list();
  }

  @RequirePermission('teaching.manage')
  @Post('venues')
  createVenue(@Body() dto: CreateVenueDto) {
    return this.venues.create(dto);
  }

  // ── Course offerings ─────────────────────────────────────────────────
  @RequirePermission('teaching.manage')
  @Get('course-offerings')
  listOfferings() {
    return this.offerings.list();
  }

  @RequirePermission('teaching.manage')
  @Get('course-offerings/:id/roster')
  @Header('Cache-Control', 'no-store')
  listRoster(@Param('id', ParseUUIDPipe) id: string) {
    return this.offerings.listRoster(id);
  }

  @RequirePermission('teaching.manage')
  @Post('course-offerings')
  createOffering(@Body() dto: CreateCourseOfferingDto, @Req() req: any) {
    return this.offerings.create(dto, req.user.userId);
  }

  // ── Teaching assignments ─────────────────────────────────────────────
  @RequirePermission('teaching.manage')
  @Get('course-offerings/:id/teaching-assignments')
  listAssignmentsForOffering(@Param('id') id: string) {
    return this.teachingAssignments.listForOffering(id);
  }

  @RequirePermission('teaching.manage')
  @Post('teaching-assignments')
  createTeachingAssignment(@Body() dto: CreateTeachingAssignmentDto, @Req() req: any) {
    return this.teachingAssignments.create(dto, req.user.userId);
  }

  // ── Timetable ─────────────────────────────────────────────────────────
  @RequirePermission('teaching.manage')
  @Get('course-offerings/:id/timetable-slots')
  listSlotsForOffering(@Param('id') id: string) {
    return this.timetableSlots.listForOffering(id);
  }

  @RequirePermission('teaching.manage')
  @Post('timetable-slots')
  createSlot(@Body() dto: CreateTimetableSlotDto, @Req() req: any) {
    return this.timetableSlots.create(dto, req.user.userId);
  }

  // ── Course registration ──────────────────────────────────────────────
  @RequirePermission('teaching.registration.manage')
  @Get('course-offerings/:id/eligible-course-units')
  @Header('Cache-Control', 'no-store')
  listEligibleUnits(@Param('id', ParseUUIDPipe) id: string,
    @Query('semesterRegistrationId', ParseUUIDPipe) semesterRegistrationId: string) {
    return this.registrations.listEligibleUnits(id, semesterRegistrationId);
  }

  @RequirePermission('teaching.registration.manage')
  @Get('course-offerings/:id/addable-course-units')
  @Header('Cache-Control', 'no-store')
  listAddableUnits(@Param('id', ParseUUIDPipe) id: string,
    @Query('semesterRegistrationId', ParseUUIDPipe) semesterRegistrationId: string) {
    return this.registrations.listEligibleUnits(id, semesterRegistrationId, true);
  }

  @RequirePermission('teaching.registration.manage')
  @Get('course-offerings/:id/course-changes')
  @Header('Cache-Control', 'no-store')
  pendingCourseChanges(@Param('id', ParseUUIDPipe) id: string) {
    return this.changes.listPending(id);
  }

  @RequirePermission('teaching.registration.manage')
  @Post('course-registration-changes/add')
  requestCourseAdd(@Body() dto: RequestCourseAddDto, @Req() req: any) {
    return this.changes.requestAdd(dto, req.user.userId);
  }

  @RequirePermission('teaching.registration.manage')
  @Post('course-registrations/:id/drop-request')
  requestCourseDrop(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RequestCourseDropDto, @Req() req: any) {
    return this.changes.requestDrop(id, dto.reason, req.user.userId);
  }

  @RequirePermission('teaching.registration.manage')
  @Post('course-registration-changes/:id/decision')
  decideCourseChange(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DecideCourseChangeDto, @Req() req: any) {
    return this.changes.decide(id, dto, req.user.userId);
  }

  @RequirePermission('teaching.registration.manage')
  @Get('course-registrations')
  listRegistrations() {
    return this.registrations.list();
  }

  @RequirePermission('assessment.manage')
  @Get('students/:id/course-attempts')
  @Header('Cache-Control', 'no-store')
  listStudentAttempts(@Param('id', ParseUUIDPipe) id: string) {
    return this.offerings.listStudentAttempts(id);
  }

  @RequirePermission('teaching.registration.manage')
  @Post('course-registrations')
  register(@Body() dto: CreateCourseRegistrationDto, @Req() req: any) {
    return this.registrations.register(dto, req.user.userId);
  }

  @RequirePermission('teaching.registration.manage')
  @Post('course-registrations/:id/approve')
  approveRegistration(@Param('id') id: string, @Req() req: any) {
    return this.registrations.approve(id, req.user.userId);
  }
}
