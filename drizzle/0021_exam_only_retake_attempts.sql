DROP INDEX "course_attempts_registration_idx";--> statement-breakpoint
CREATE INDEX "course_attempts_registration_idx" ON "course_attempts" USING btree ("course_registration_id");