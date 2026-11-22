CREATE TABLE "course_unit_prerequisites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_unit_id" uuid NOT NULL,
	"prerequisite_course_unit_id" uuid NOT NULL,
	"prerequisite_type" varchar(20) DEFAULT 'prerequisite' NOT NULL,
	"minimum_grade" varchar(10),
	"is_mandatory" boolean DEFAULT true NOT NULL,
	"notes" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
ALTER TABLE "course_unit_prerequisites" ADD CONSTRAINT "course_unit_prerequisites_course_unit_id_course_units_id_fk" FOREIGN KEY ("course_unit_id") REFERENCES "public"."course_units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_unit_prerequisites" ADD CONSTRAINT "course_unit_prerequisites_prerequisite_course_unit_id_course_units_id_fk" FOREIGN KEY ("prerequisite_course_unit_id") REFERENCES "public"."course_units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "course_unit_prerequisites_unit_idx" ON "course_unit_prerequisites" USING btree ("course_unit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "course_unit_prerequisites_pair_idx" ON "course_unit_prerequisites" USING btree ("course_unit_id","prerequisite_course_unit_id");--> statement-breakpoint
-- A unit cannot be its own prerequisite; that rule is also checked in the
-- service, but a self-reference here would make progression unprovable.
ALTER TABLE "course_unit_prerequisites" ADD CONSTRAINT "course_unit_prerequisites_no_self_check" CHECK ("course_unit_id" <> "prerequisite_course_unit_id");--> statement-breakpoint
ALTER TABLE "course_unit_prerequisites" ADD CONSTRAINT "course_unit_prerequisites_type_check" CHECK ("prerequisite_type" IN ('prerequisite','co_requisite'));--> statement-breakpoint
-- Attempt status is now written by Assessment via the Teaching contract, so
-- the vocabulary that registration's prerequisite check reads is constrained.
ALTER TABLE "course_attempts" ADD CONSTRAINT "course_attempts_status_check" CHECK ("attempt_status" IN ('in_progress','passed','failed','deferred','incomplete','withdrawn'));
