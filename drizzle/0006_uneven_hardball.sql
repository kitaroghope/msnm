CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_code" varchar(40) NOT NULL,
	"name" varchar(200) NOT NULL,
	"report_type" varchar(20) DEFAULT 'operational' NOT NULL,
	"report_scope" varchar(20) DEFAULT 'student' NOT NULL,
	"generation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"generation_status" varchar(20) DEFAULT 'generated' NOT NULL,
	"generated_by" uuid,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"parameter_reference" jsonb,
	"result_data" jsonb,
	"remarks" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transcripts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"program_enrollment_id" uuid NOT NULL,
	"transcript_number" varchar(40) NOT NULL,
	"generation_date" timestamp with time zone DEFAULT now() NOT NULL,
	"issue_date" timestamp with time zone,
	"transcript_status" varchar(20) DEFAULT 'draft' NOT NULL,
	"generation_mode" varchar(20) DEFAULT 'live_preview' NOT NULL,
	"version_number" integer DEFAULT 1 NOT NULL,
	"issued_by" uuid,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"content_snapshot" jsonb,
	"remarks" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "transcripts_transcript_number_unique" UNIQUE("transcript_number")
);
--> statement-breakpoint
CREATE INDEX "transcripts_student_idx" ON "transcripts" USING btree ("student_id");