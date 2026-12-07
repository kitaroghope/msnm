CREATE TABLE "course_registration_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"semester_registration_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"program_enrollment_id" uuid NOT NULL,
	"course_unit_id" uuid NOT NULL,
	"course_offering_id" uuid,
	"course_registration_id" uuid,
	"change_type" varchar(10) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	CONSTRAINT "course_registration_changes_type_check" CHECK (
    ("course_registration_changes"."change_type" = 'add' AND "course_registration_changes"."course_offering_id" IS NOT NULL)
    OR ("course_registration_changes"."change_type" = 'drop' AND "course_registration_changes"."course_registration_id" IS NOT NULL)),
	CONSTRAINT "course_registration_changes_status_check" CHECK ("course_registration_changes"."status" IN ('pending', 'applied', 'rejected'))
);
--> statement-breakpoint
DROP INDEX "course_registrations_semester_unit_idx";--> statement-breakpoint
ALTER TABLE "course_attempts" ADD COLUMN "assessment_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "course_registration_changes" ADD CONSTRAINT "course_registration_changes_course_offering_id_course_offerings_id_fk" FOREIGN KEY ("course_offering_id") REFERENCES "public"."course_offerings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_registration_changes" ADD CONSTRAINT "course_registration_changes_course_registration_id_course_registrations_id_fk" FOREIGN KEY ("course_registration_id") REFERENCES "public"."course_registrations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "course_registration_changes_pending_unit_idx" ON "course_registration_changes" USING btree ("semester_registration_id","course_unit_id") WHERE "course_registration_changes"."status" = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "course_registrations_semester_unit_idx" ON "course_registrations" USING btree ("semester_registration_id","course_unit_id") WHERE "course_registrations"."registration_status" = 'active';
--> statement-breakpoint
-- Protect historical attempts that already have assessment activity.
UPDATE "course_attempts" AS attempt
SET "assessment_started_at" = activity.first_recorded_at
FROM (
  SELECT "course_attempt_id", min(recorded_at) AS first_recorded_at
  FROM (
    SELECT "course_attempt_id", "entered_at" AS recorded_at FROM "marks"
    UNION ALL
    SELECT "course_attempt_id", "created_at" AS recorded_at FROM "results"
  ) AS assessment_history
  GROUP BY "course_attempt_id"
) AS activity
WHERE attempt."id" = activity."course_attempt_id";
