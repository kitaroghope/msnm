CREATE TABLE "course_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"course_registration_id" uuid NOT NULL,
	"course_unit_id" uuid NOT NULL,
	"course_offering_id" uuid,
	"attempt_number" integer NOT NULL,
	"attempt_type" varchar(30) DEFAULT 'first_attempt' NOT NULL,
	"attempt_status" varchar(20) DEFAULT 'in_progress' NOT NULL,
	"attempt_date" timestamp with time zone DEFAULT now() NOT NULL,
	"is_countable_for_gpa" boolean DEFAULT true NOT NULL,
	"is_repeat" boolean DEFAULT false NOT NULL,
	"is_retake" boolean DEFAULT false NOT NULL,
	"supersedes_attempt_id" uuid,
	"notes" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "course_offerings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_unit_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"program_id" uuid,
	"offering_code" varchar(40) NOT NULL,
	"offering_type" varchar(20) DEFAULT 'theory' NOT NULL,
	"delivery_mode" varchar(20) DEFAULT 'in_person' NOT NULL,
	"group_code" varchar(20),
	"capacity" integer,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"start_date" date,
	"end_date" date,
	"notes" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "course_registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"semester_registration_id" uuid NOT NULL,
	"program_enrollment_id" uuid NOT NULL,
	"course_unit_id" uuid NOT NULL,
	"course_offering_id" uuid,
	"registration_type" varchar(30) DEFAULT 'normal' NOT NULL,
	"registration_status" varchar(20) DEFAULT 'active' NOT NULL,
	"registration_date" timestamp with time zone DEFAULT now() NOT NULL,
	"approval_status" varchar(20) DEFAULT 'pending' NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"registration_reason" varchar(255),
	"notes" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "teaching_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_offering_id" uuid NOT NULL,
	"staff_profile_id" uuid NOT NULL,
	"assignment_role" varchar(30) DEFAULT 'lead_lecturer' NOT NULL,
	"assignment_status" varchar(20) DEFAULT 'active' NOT NULL,
	"start_date" date,
	"end_date" date,
	"notes" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "timetable_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_offering_id" uuid NOT NULL,
	"venue_id" uuid,
	"day_of_week" integer NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"slot_type" varchar(30) DEFAULT 'lecture' NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"effective_start_date" date,
	"effective_end_date" date,
	"notes" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "venues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(150) NOT NULL,
	"venue_type" varchar(30),
	"location_description" varchar(255),
	"capacity" integer,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "venues_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "course_attempts" ADD CONSTRAINT "course_attempts_course_registration_id_course_registrations_id_fk" FOREIGN KEY ("course_registration_id") REFERENCES "public"."course_registrations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_attempts" ADD CONSTRAINT "course_attempts_course_offering_id_course_offerings_id_fk" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_registrations" ADD CONSTRAINT "course_registrations_course_offering_id_course_offerings_id_fk" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teaching_assignments" ADD CONSTRAINT "teaching_assignments_course_offering_id_course_offerings_id_fk" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_course_offering_id_course_offerings_id_fk" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "course_attempts_student_course_idx" ON "course_attempts" USING btree ("student_id","course_unit_id");--> statement-breakpoint
CREATE INDEX "course_offerings_semester_idx" ON "course_offerings" USING btree ("semester_id");--> statement-breakpoint
CREATE INDEX "course_offerings_course_unit_idx" ON "course_offerings" USING btree ("course_unit_id");--> statement-breakpoint
CREATE INDEX "course_registrations_student_semester_idx" ON "course_registrations" USING btree ("student_id","semester_registration_id");--> statement-breakpoint
CREATE INDEX "teaching_assignments_offering_idx" ON "teaching_assignments" USING btree ("course_offering_id");--> statement-breakpoint
CREATE INDEX "timetable_slots_offering_idx" ON "timetable_slots" USING btree ("course_offering_id");