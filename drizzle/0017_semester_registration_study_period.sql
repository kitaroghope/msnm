ALTER TABLE "semester_registrations" ADD COLUMN "study_year" integer;--> statement-breakpoint
ALTER TABLE "semester_registrations" ADD COLUMN "study_semester" integer;--> statement-breakpoint
ALTER TABLE "semester_registrations" ADD CONSTRAINT "semester_registrations_study_period_check" CHECK (
      ("semester_registrations"."study_year" IS NULL AND "semester_registrations"."study_semester" IS NULL)
      OR ("semester_registrations"."study_year" IS NOT NULL AND "semester_registrations"."study_semester" IS NOT NULL
        AND "semester_registrations"."study_year" > 0 AND "semester_registrations"."study_semester" > 0));