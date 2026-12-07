CREATE TABLE "exam_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_type" varchar(20) NOT NULL,
	"student_id" uuid NOT NULL,
	"original_attempt_id" uuid NOT NULL,
	"course_attempt_id" uuid,
	"exam_sitting_id" uuid,
	"status" varchar(30) DEFAULT 'pending' NOT NULL,
	"reason" varchar(500) NOT NULL,
	"requested_by" uuid NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exam_candidates_type_check" CHECK ("exam_candidates"."candidate_type" IN ('retake', 'special')),
	CONSTRAINT "exam_candidates_status_check" CHECK ("exam_candidates"."status" IN ('pending', 'approved_pending_placement', 'booked', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "exam_candidates" ADD CONSTRAINT "exam_candidates_exam_sitting_id_exam_sittings_id_fk" FOREIGN KEY ("exam_sitting_id") REFERENCES "public"."exam_sittings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exam_candidates_sitting_idx" ON "exam_candidates" USING btree ("exam_sitting_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_candidates_active_obligation_idx" ON "exam_candidates" USING btree ("original_attempt_id","candidate_type") WHERE "exam_candidates"."status" IN ('pending', 'approved_pending_placement', 'booked');