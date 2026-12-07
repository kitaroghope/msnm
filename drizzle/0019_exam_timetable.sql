CREATE TABLE "exam_sittings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"window_id" uuid NOT NULL,
	"assessment_component_id" uuid NOT NULL,
	"venue_id" uuid NOT NULL,
	"exam_date" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exam_sittings_times_check" CHECK ("exam_sittings"."start_time" < "exam_sittings"."end_time")
);
--> statement-breakpoint
CREATE TABLE "exam_windows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"semester_id" uuid NOT NULL,
	"window_type" varchar(20) NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_by" uuid,
	"published_at" timestamp with time zone,
	CONSTRAINT "exam_windows_dates_check" CHECK ("exam_windows"."start_date" <= "exam_windows"."end_date"),
	CONSTRAINT "exam_windows_type_check" CHECK ("exam_windows"."window_type" IN ('regular', 'special')),
	CONSTRAINT "exam_windows_status_check" CHECK ("exam_windows"."status" IN ('draft', 'published'))
);
--> statement-breakpoint
ALTER TABLE "exam_sittings" ADD CONSTRAINT "exam_sittings_window_id_exam_windows_id_fk" FOREIGN KEY ("window_id") REFERENCES "public"."exam_windows"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_sittings" ADD CONSTRAINT "exam_sittings_assessment_component_id_assessment_components_id_fk" FOREIGN KEY ("assessment_component_id") REFERENCES "public"."assessment_components"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exam_sittings_window_component_idx" ON "exam_sittings" USING btree ("window_id","assessment_component_id");--> statement-breakpoint
CREATE INDEX "exam_sittings_venue_date_idx" ON "exam_sittings" USING btree ("venue_id","exam_date");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_windows_semester_type_idx" ON "exam_windows" USING btree ("semester_id","window_type");