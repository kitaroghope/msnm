CREATE TABLE "approval_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_type" varchar(60) NOT NULL,
	"target_id" varchar(64) NOT NULL,
	"action" varchar(40) DEFAULT 'approve' NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"requested_by" uuid,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"reason" varchar(500),
	"decision_reason" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "approval_requests_target_idx" ON "approval_requests" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "approval_requests_status_idx" ON "approval_requests" USING btree ("status");--> statement-breakpoint
-- One *pending* request per governed object. Decided rows accumulate as
-- history; the partial index only constrains the open one, so re-requesting
-- after a decision is allowed while a concurrent double-request cannot
-- produce two queues for the same object.
CREATE UNIQUE INDEX "approval_requests_one_pending_idx" ON "approval_requests" USING btree ("target_type","target_id","action") WHERE "status" = 'pending';--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_status_check" CHECK ("status" IN ('pending','approved','rejected','withdrawn'));--> statement-breakpoint
-- A rejection with no stated reason is not a decision, it is a dead end.
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_rejection_reason_check" CHECK ("status" <> 'rejected' OR "decision_reason" IS NOT NULL);
