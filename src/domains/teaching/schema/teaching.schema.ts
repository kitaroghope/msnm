import { pgTable, uuid, varchar, integer, boolean, timestamp, date, time, index, uniqueIndex, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/**
 * Teaching and Delivery domain (Phase 4) — owns semester delivery: offerings,
 * teaching assignment, venues, timetable. Also owns CourseRegistration and
 * CourseAttempt here (deliberately, not in Academic Lifecycle — see the
 * comment on courseRegistrations below).
 *
 * References courseUnits (Curriculum), semesters/semesterRegistrations
 * (Academic Lifecycle), staffProfiles (Platform/Auth) by id only, validated
 * through their respective contracts, never by importing their tables.
 */

export const venues = pgTable('venues', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  venueType: varchar('venue_type', { length: 30 }), // classroom|laboratory|lecture_hall|online_room|seminar_room
  locationDescription: varchar('location_description', { length: 255 }),
  capacity: integer('capacity'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const courseOfferings = pgTable(
  'course_offerings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseUnitId: uuid('course_unit_id').notNull(), // Curriculum.courseUnits
    semesterId: uuid('semester_id').notNull(), // AcademicLifecycle.semesters
    programId: uuid('program_id'), // AcademicLifecycle.programs, optional
    offeringCode: varchar('offering_code', { length: 40 }).notNull(),
    offeringType: varchar('offering_type', { length: 20 }).notNull().default('theory'), // theory|practical|tutorial|seminar|combined
    deliveryMode: varchar('delivery_mode', { length: 20 }).notNull().default('in_person'), // in_person|online|blended
    groupCode: varchar('group_code', { length: 20 }),
    capacity: integer('capacity'),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    startDate: date('start_date'),
    endDate: date('end_date'),
    notes: varchar('notes', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    semesterIdx: index('course_offerings_semester_idx').on(t.semesterId),
    courseUnitIdx: index('course_offerings_course_unit_idx').on(t.courseUnitId),
  }),
);

export const teachingAssignments = pgTable(
  'teaching_assignments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseOfferingId: uuid('course_offering_id').notNull().references(() => courseOfferings.id),
    staffProfileId: uuid('staff_profile_id').notNull(), // Platform/Auth.staffProfiles
    assignmentRole: varchar('assignment_role', { length: 30 }).notNull().default('lead_lecturer'), // lead_lecturer|co_lecturer|practical_instructor|tutorial_facilitator|coordinator
    assignmentStatus: varchar('assignment_status', { length: 20 }).notNull().default('active'),
    startDate: date('start_date'),
    endDate: date('end_date'),
    notes: varchar('notes', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    offeringIdx: index('teaching_assignments_offering_idx').on(t.courseOfferingId),
  }),
);

export const timetableSlots = pgTable(
  'timetable_slots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    courseOfferingId: uuid('course_offering_id').notNull().references(() => courseOfferings.id),
    venueId: uuid('venue_id').references(() => venues.id),
    dayOfWeek: integer('day_of_week').notNull(), // 1=Monday .. 7=Sunday
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
    slotType: varchar('slot_type', { length: 30 }).notNull().default('lecture'), // lecture|practical|tutorial|make_up|exam_related_session
    status: varchar('status', { length: 20 }).notNull().default('active'),
    effectiveStartDate: date('effective_start_date'),
    effectiveEndDate: date('effective_end_date'),
    notes: varchar('notes', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    offeringIdx: index('timetable_slots_offering_idx').on(t.courseOfferingId),
  }),
);

/**
 * Architectural note: Phase 4 labels CourseRegistration "owned by Academic
 * Lifecycle," but it structurally depends on CourseUnit (Curriculum) and
 * CourseOffering (Teaching) — both of which sit downstream of Academic
 * Lifecycle in Phase 1's dependency order. Placing it in Academic Lifecycle
 * would force a reverse dependency. Placed here in Teaching instead, which
 * is explicitly allowed to depend on Academic Lifecycle + Curriculum +
 * Identity. Write-authority intent is preserved; only the physical module
 * location differs from the doc's literal wording.
 */
export const courseRegistrations = pgTable(
  'course_registrations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(), // Identity.students
    semesterRegistrationId: uuid('semester_registration_id').notNull(), // AcademicLifecycle.semesterRegistrations
    programEnrollmentId: uuid('program_enrollment_id').notNull(), // AcademicLifecycle.programEnrollments
    courseUnitId: uuid('course_unit_id').notNull(), // Curriculum.courseUnits
    courseOfferingId: uuid('course_offering_id').references(() => courseOfferings.id), // optional at first per Phase 4 guidance
    registrationType: varchar('registration_type', { length: 30 }).notNull().default('normal'), // normal|repeat|retake|supplementary|deferred_continuation|audit
    registrationStatus: varchar('registration_status', { length: 20 }).notNull().default('active'),
    registrationDate: timestamp('registration_date', { withTimezone: true }).notNull().defaultNow(),
    approvalStatus: varchar('approval_status', { length: 20 }).notNull().default('pending'),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    registrationReason: varchar('registration_reason', { length: 255 }),
    notes: varchar('notes', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentSemesterIdx: index('course_registrations_student_semester_idx').on(t.studentId, t.semesterRegistrationId),
    // The duplicate `register()` checks for. A read-then-write guard cannot
    // stop two concurrent requests; this constraint can.
    semesterUnitUnique: uniqueIndex('course_registrations_semester_unit_idx')
      .on(t.semesterRegistrationId, t.courseUnitId)
      .where(sql`${t.registrationStatus} = 'active'`),
  }),
);

export const courseAttempts = pgTable(
  'course_attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(),
    courseRegistrationId: uuid('course_registration_id').notNull().references(() => courseRegistrations.id),
    courseUnitId: uuid('course_unit_id').notNull(),
    courseOfferingId: uuid('course_offering_id').references(() => courseOfferings.id),
    attemptNumber: integer('attempt_number').notNull(),
    attemptType: varchar('attempt_type', { length: 30 }).notNull().default('first_attempt'), // first_attempt|repeat_attempt|retake_attempt|supplementary_attempt|deferred_attempt
    attemptStatus: varchar('attempt_status', { length: 20 }).notNull().default('in_progress'),
    assessmentStartedAt: timestamp('assessment_started_at', { withTimezone: true }),
    attemptDate: timestamp('attempt_date', { withTimezone: true }).notNull().defaultNow(),
    isCountableForGpa: boolean('is_countable_for_gpa').notNull().default(true),
    isRepeat: boolean('is_repeat').notNull().default(false),
    isRetake: boolean('is_retake').notNull().default(false),
    supersedesAttemptId: uuid('supersedes_attempt_id'),
    notes: varchar('notes', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentCourseIdx: index('course_attempts_student_course_idx').on(t.studentId, t.courseUnitId),
    // Attempt history is academic truth (Phase 4): two attempts sharing a
    // student, unit, and attempt number is corruption, not a nuisance. The
    // number is computed as max+1 in application code, which two concurrent
    // registrations can both pass.
    studentUnitAttemptUnique: uniqueIndex('course_attempts_student_unit_attempt_idx').on(
      t.studentId,
      t.courseUnitId,
      t.attemptNumber,
    ),
    // A full course repeat gets a new registration. An exam-only retake keeps
    // the original registration and creates a linked attempt, so this remains
    // a lookup index while student+unit+attemptNumber enforces uniqueness.
    registrationIdx: index('course_attempts_registration_idx').on(t.courseRegistrationId),
  }),
);

export const courseRegistrationChanges = pgTable('course_registration_changes', {
  id: uuid('id').primaryKey().defaultRandom(),
  semesterRegistrationId: uuid('semester_registration_id').notNull(),
  studentId: uuid('student_id').notNull(),
  programEnrollmentId: uuid('program_enrollment_id').notNull(),
  courseUnitId: uuid('course_unit_id').notNull(),
  courseOfferingId: uuid('course_offering_id').references(() => courseOfferings.id),
  courseRegistrationId: uuid('course_registration_id').references(() => courseRegistrations.id),
  changeType: varchar('change_type', { length: 10 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by').notNull(),
}, t => ({
  pendingUnit: uniqueIndex('course_registration_changes_pending_unit_idx')
    .on(t.semesterRegistrationId, t.courseUnitId).where(sql`${t.status} = 'pending'`),
  changeTypeCheck: check('course_registration_changes_type_check', sql`
    (${t.changeType} = 'add' AND ${t.courseOfferingId} IS NOT NULL)
    OR (${t.changeType} = 'drop' AND ${t.courseRegistrationId} IS NOT NULL)`),
  statusCheck: check('course_registration_changes_status_check', sql`${t.status} IN ('pending', 'applied', 'rejected')`),
}));
