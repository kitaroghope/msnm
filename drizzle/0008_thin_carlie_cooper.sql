DROP TABLE "application_documents" CASCADE;--> statement-breakpoint
ALTER TABLE "applicants" ADD COLUMN "nationality" varchar(60);--> statement-breakpoint
ALTER TABLE "applicants" ADD COLUMN "applicant_category" varchar(30) DEFAULT 'national' NOT NULL;