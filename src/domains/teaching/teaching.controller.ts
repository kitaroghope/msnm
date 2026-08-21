import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { VenuesService } from './venues.service';
import { CourseOfferingsService, TeachingAssignmentsService, TimetableSlotsService } from './course-offerings.service';
import { CourseRegistrationsService } from './course-registrations.service';
import {
  CreateVenueDto,
  CreateCourseOfferingDto,
  CreateTeachingAssignmentDto,
  CreateTimetableSlotDto,
  CreateCourseRegistrationDto,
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
  @Get('course-registrations')
  listRegistrations() {
    return this.registrations.list();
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
