CREATE TABLE "assessment_components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_offering_id" uuid NOT NULL,
	"course_unit_id" uuid,
	"component_code" varchar(30) NOT NULL,
	"name" varchar(150) NOT NULL,
	"component_type" varchar(30) DEFAULT 'coursework' NOT NULL,
	"weight_percentage" real NOT NULL,
	"maximum_mark" real DEFAULT 100 NOT NULL,
	"minimum_pass_mark" real,
	"sequence_number" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "grading_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(150) NOT NULL,
	"grading_scale_type" varchar(30) DEFAULT 'letter' NOT NULL,
	"effective_start_date" date NOT NULL,
	"effective_end_date" date,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"rule_definition_reference" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "grading_rules_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "marks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_attempt_id" uuid NOT NULL,
	"assessment_component_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"raw_mark" real NOT NULL,
	"adjusted_mark" real,
	"mark_status" varchar(20) DEFAULT 'draft' NOT NULL,
	"entered_by" uuid NOT NULL,
	"entered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"modified_by" uuid,
	"modified_at" timestamp with time zone,
	"moderated_by" uuid,
	"moderated_at" timestamp with time zone,
	"moderation_reason" varchar(500),
	"remarks" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_attempt_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"course_unit_id" uuid NOT NULL,
	"grading_rule_id" uuid NOT NULL,
	"raw_total_mark" real NOT NULL,
	"final_mark" real NOT NULL,
	"grade_code" varchar(10) NOT NULL,
	"grade_point" real,
	"result_status" varchar(20) DEFAULT 'pending' NOT NULL,
	"publication_status" varchar(20) DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"published_by" uuid,
	"approved_at" timestamp with time zone,
	"approved_by" uuid,
	"remarks" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "results_course_attempt_id_unique" UNIQUE("course_attempt_id")
);
--> statement-breakpoint
ALTER TABLE "marks" ADD CONSTRAINT "marks_assessment_component_id_assessment_components_id_fk" FOREIGN KEY ("assessment_component_id") REFERENCES "public"."assessment_components"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "results" ADD CONSTRAINT "results_grading_rule_id_grading_rules_id_fk" FOREIGN KEY ("grading_rule_id") REFERENCES "public"."grading_rules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assessment_components_offering_idx" ON "assessment_components" USING btree ("course_offering_id");--> statement-breakpoint
CREATE INDEX "marks_attempt_idx" ON "marks" USING btree ("course_attempt_id");--> statement-breakpoint
CREATE INDEX "results_student_course_idx" ON "results" USING btree ("student_id","course_unit_id");