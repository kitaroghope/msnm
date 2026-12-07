ALTER TABLE "course_units" ADD COLUMN "parent_course_unit_id" uuid;--> statement-breakpoint
ALTER TABLE "curriculum_requirement_units" ADD COLUMN "study_year" integer;--> statement-breakpoint
ALTER TABLE "curriculum_requirement_units" ADD COLUMN "study_semester" integer;--> statement-breakpoint
ALTER TABLE "course_units" ADD CONSTRAINT "course_units_parent_course_unit_id_course_units_id_fk" FOREIGN KEY ("parent_course_unit_id") REFERENCES "public"."course_units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "course_units_parent_idx" ON "course_units" USING btree ("parent_course_unit_id");--> statement-breakpoint
ALTER TABLE "course_units" ADD CONSTRAINT "course_units_parent_not_self" CHECK ("course_units"."parent_course_unit_id" <> "course_units"."id");--> statement-breakpoint
ALTER TABLE "curriculum_requirement_units" ADD CONSTRAINT "curriculum_requirement_units_study_period_check" CHECK (
      ("curriculum_requirement_units"."study_year" IS NULL AND "curriculum_requirement_units"."study_semester" IS NULL)
      OR ("curriculum_requirement_units"."study_year" IS NOT NULL AND "curriculum_requirement_units"."study_semester" IS NOT NULL
        AND "curriculum_requirement_units"."study_year" > 0 AND "curriculum_requirement_units"."study_semester" > 0));