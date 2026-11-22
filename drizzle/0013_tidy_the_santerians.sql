ALTER TABLE "academic_standing" ADD COLUMN "derivation_context" jsonb;--> statement-breakpoint
ALTER TABLE "exam_eligibility" ADD COLUMN "derivation_context" jsonb;--> statement-breakpoint
ALTER TABLE "graduation_decisions" ADD COLUMN "derivation_context" jsonb;--> statement-breakpoint
ALTER TABLE "progress_evaluations" ADD COLUMN "derivation_context" jsonb;