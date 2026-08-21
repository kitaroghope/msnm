CREATE TABLE "academic_standing" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"program_enrollment_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"standing_status" varchar(20) NOT NULL,
	"effective_date" timestamp with time zone DEFAULT now() NOT NULL,
	"evaluation_reference" uuid,
	"evaluation_reason" varchar(500) NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "exam_access_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(150) NOT NULL,
	"rule_scope" varchar(30) DEFAULT 'institution_wide' NOT NULL,
	"rule_type" varchar(40) NOT NULL,
	"effective_start_date" date NOT NULL,
	"effective_end_date" date,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"description" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "exam_access_rules_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "exam_eligibility" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"course_offering_id" uuid,
	"exam_access_rule_id" uuid NOT NULL,
	"eligibility_status" varchar(30) NOT NULL,
	"evaluation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"evaluation_reason" varchar(500) NOT NULL,
	"is_override" boolean DEFAULT false NOT NULL,
	"override_reason" varchar(500),
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "graduation_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"program_enrollment_id" uuid NOT NULL,
	"decision_status" varchar(30) DEFAULT 'pending' NOT NULL,
	"decision_date" timestamp with time zone DEFAULT now() NOT NULL,
	"decision_reason" varchar(500),
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"graduation_period_reference" varchar(100),
	"classification_reference" varchar(100),
	"remarks" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "progress_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"program_enrollment_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"evaluation_status" varchar(30) NOT NULL,
	"evaluation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"evaluation_reason" varchar(500) NOT NULL,
	"result_summary" varchar(1000),
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
ALTER TABLE "exam_eligibility" ADD CONSTRAINT "exam_eligibility_exam_access_rule_id_exam_access_rules_id_fk" FOREIGN KEY ("exam_access_rule_id") REFERENCES "public"."exam_access_rules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "academic_standing_student_idx" ON "academic_standing" USING btree ("student_id","program_enrollment_id");--> statement-breakpoint
CREATE INDEX "exam_eligibility_student_semester_idx" ON "exam_eligibility" USING btree ("student_id","semester_id");--> statement-breakpoint
CREATE INDEX "graduation_decisions_student_idx" ON "graduation_decisions" USING btree ("student_id","program_enrollment_id");--> statement-breakpoint
CREATE INDEX "progress_evaluations_student_idx" ON "progress_evaluations" USING btree ("student_id","program_enrollment_id");