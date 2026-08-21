import { IsString, IsOptional, IsUUID, IsInt, IsDateString, IsIn, Min, Max, Matches } from 'class-validator';

export class CreateVenueDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsIn(['classroom', 'laboratory', 'lecture_hall', 'online_room', 'seminar_room'])
  venueType?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;
}

export class CreateCourseOfferingDto {
  @IsUUID()
  courseUnitId!: string;

  @IsUUID()
  semesterId!: string;

  @IsOptional()
  @IsUUID()
  programId?: string;

  @IsString()
  offeringCode!: string;

  @IsOptional()
  @IsIn(['theory', 'practical', 'tutorial', 'seminar', 'combined'])
  offeringType?: string;

  @IsOptional()
  @IsIn(['in_person', 'online', 'blended'])
  deliveryMode?: string;

  @IsOptional()
  @IsString()
  groupCode?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;
}

export class CreateTeachingAssignmentDto {
  @IsUUID()
  courseOfferingId!: string;

  @IsUUID()
  staffProfileId!: string;

  @IsOptional()
  @IsIn(['lead_lecturer', 'co_lecturer', 'practical_instructor', 'tutorial_facilitator', 'coordinator'])
  assignmentRole?: string;
}

export class CreateTimetableSlotDto {
  @IsUUID()
  courseOfferingId!: string;

  @IsOptional()
  @IsUUID()
  venueId?: string;

  @IsInt()
  @Min(1)
  @Max(7)
  dayOfWeek!: number;

  @Matches(/^\d{2}:\d{2}(:\d{2})?$/)
  startTime!: string;

  @Matches(/^\d{2}:\d{2}(:\d{2})?$/)
  endTime!: string;

  @IsOptional()
  @IsIn(['lecture', 'practical', 'tutorial', 'make_up', 'exam_related_session'])
  slotType?: string;
}

export class CreateCourseRegistrationDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  semesterRegistrationId!: string;

  @IsUUID()
  programEnrollmentId!: string;

  @IsUUID()
  courseUnitId!: string;

  @IsOptional()
  @IsUUID()
  courseOfferingId?: string;

  @IsOptional()
  @IsIn(['normal', 'repeat', 'retake', 'supplementary', 'deferred_continuation', 'audit'])
  registrationType?: string;
}
