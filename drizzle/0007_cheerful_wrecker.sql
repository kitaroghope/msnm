CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_type" varchar(20) DEFAULT 'user' NOT NULL,
	"actor_id" uuid,
	"actor_label" varchar(255),
	"action" varchar(100) NOT NULL,
	"target_type" varchar(60) NOT NULL,
	"target_id" varchar(64),
	"previous_state" jsonb,
	"new_state" jsonb,
	"reason" varchar(500),
	"request_id" varchar(64),
	"ip_address" varchar(45),
	"user_agent" varchar(255)
);
--> statement-breakpoint
CREATE TABLE "number_sequences" (
	"key" varchar(80) PRIMARY KEY NOT NULL,
	"last_value" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "audit_logs_target_idx" ON "audit_logs" USING btree ("target_type","target_id","occurred_at");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_id","occurred_at");--> statement-breakpoint
CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action","occurred_at");--> statement-breakpoint
-- Carry existing student numbers into the shared numbering table so the
-- refactor of GenerateStudentNumberAction cannot restart at 00001 and collide
-- with student numbers already issued. The legacy table is left in place
-- (read-only, no longer written) so historical rows are never destroyed.
INSERT INTO "number_sequences" ("key", "last_value", "updated_at")
SELECT 'student:' || s."year"::text, s."last_value", now()
FROM "student_number_sequences" s
ON CONFLICT ("key") DO NOTHING;
--> statement-breakpoint
-- Audit rows are facts, not mutable records. Enforcing append-only at the
-- database level means no future service, migration script, or ad-hoc query
-- can rewrite history just by forgetting the rule (phase-2b §3).
CREATE OR REPLACE FUNCTION "audit_logs_append_only_guard"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only: % is not permitted', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER "audit_logs_no_update_or_delete"
BEFORE UPDATE OR DELETE ON "audit_logs"
FOR EACH ROW EXECUTE FUNCTION "audit_logs_append_only_guard"();
--> statement-breakpoint
CREATE TRIGGER "audit_logs_no_truncate"
BEFORE TRUNCATE ON "audit_logs"
FOR EACH STATEMENT EXECUTE FUNCTION "audit_logs_append_only_guard"();
--> statement-breakpoint
COMMENT ON TABLE "audit_logs" IS 'Append-only audit trail for high-trust actions; UPDATE/DELETE/TRUNCATE are rejected by trigger.';
