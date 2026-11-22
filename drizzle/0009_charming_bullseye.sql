CREATE TABLE "document_equivalence_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(40) NOT NULL,
	"name" varchar(150) NOT NULL,
	"description" varchar(500),
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "document_equivalence_groups_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "document_requirements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(80) NOT NULL,
	"name" varchar(200) NOT NULL,
	"admission_cycle_id" uuid,
	"program_id" uuid,
	"applicant_category" varchar(30),
	"requirement_type" varchar(20) NOT NULL,
	"document_type_id" uuid,
	"equivalence_group_id" uuid,
	"minimum_count" integer DEFAULT 1 NOT NULL,
	"is_mandatory" boolean DEFAULT true NOT NULL,
	"blocks_decision" boolean DEFAULT false NOT NULL,
	"blocks_conversion" boolean DEFAULT false NOT NULL,
	"waiver_allowed" boolean DEFAULT true NOT NULL,
	"instructions" varchar(500),
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "document_requirements_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "document_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(60) NOT NULL,
	"name" varchar(200) NOT NULL,
	"description" varchar(500),
	"category" varchar(30) NOT NULL,
	"qualification_system" varchar(60),
	"equivalence_group_id" uuid,
	"requires_certified_copy" boolean DEFAULT false NOT NULL,
	"requires_original_sighting" boolean DEFAULT false NOT NULL,
	"validity_months" integer,
	"allowed_mime_types" varchar(300) DEFAULT 'application/pdf,image/jpeg,image/png' NOT NULL,
	"max_size_mb" integer DEFAULT 10 NOT NULL,
	"capture_schema" jsonb,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	CONSTRAINT "document_types_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "document_waivers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"requirement_id" uuid NOT NULL,
	"reason" varchar(500) NOT NULL,
	"waived_by" uuid NOT NULL,
	"waived_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid,
	"student_id" uuid,
	"document_type_id" uuid NOT NULL,
	"requirement_id" uuid,
	"storage_key" varchar(500) NOT NULL,
	"original_filename" varchar(255) NOT NULL,
	"mime_type" varchar(120) NOT NULL,
	"size_bytes" integer NOT NULL,
	"checksum_sha256" varchar(64) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"verification_notes" varchar(1000),
	"rejection_reason" varchar(500),
	"is_certified_copy" boolean DEFAULT false NOT NULL,
	"original_sighted_by" uuid,
	"original_sighted_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"extracted_data" jsonb,
	"supersedes_document_id" uuid,
	"uploaded_by" uuid,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "document_requirements" ADD CONSTRAINT "document_requirements_document_type_id_document_types_id_fk" FOREIGN KEY ("document_type_id") REFERENCES "public"."document_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_requirements" ADD CONSTRAINT "document_requirements_equivalence_group_id_document_equivalence_groups_id_fk" FOREIGN KEY ("equivalence_group_id") REFERENCES "public"."document_equivalence_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_types" ADD CONSTRAINT "document_types_equivalence_group_id_document_equivalence_groups_id_fk" FOREIGN KEY ("equivalence_group_id") REFERENCES "public"."document_equivalence_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_waivers" ADD CONSTRAINT "document_waivers_requirement_id_document_requirements_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "public"."document_requirements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_document_type_id_document_types_id_fk" FOREIGN KEY ("document_type_id") REFERENCES "public"."document_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_requirement_id_document_requirements_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "public"."document_requirements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "document_requirements_scope_idx" ON "document_requirements" USING btree ("admission_cycle_id","program_id","applicant_category");--> statement-breakpoint
CREATE INDEX "document_requirements_group_idx" ON "document_requirements" USING btree ("equivalence_group_id");--> statement-breakpoint
CREATE INDEX "document_types_category_idx" ON "document_types" USING btree ("category");--> statement-breakpoint
CREATE INDEX "document_types_group_idx" ON "document_types" USING btree ("equivalence_group_id");--> statement-breakpoint
CREATE UNIQUE INDEX "document_waivers_application_req_unique" ON "document_waivers" USING btree ("application_id","requirement_id");--> statement-breakpoint
CREATE INDEX "documents_application_idx" ON "documents" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "documents_student_idx" ON "documents" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "documents_status_idx" ON "documents" USING btree ("status");--> statement-breakpoint
CREATE INDEX "documents_type_idx" ON "documents" USING btree ("document_type_id");

--> statement-breakpoint
-- ── Hand-written: structural invariants ─────────────────────────────────
-- A document belongs to exactly one subject: an application (pre-admission)
-- or a student (post-admission). Never both, never neither.
ALTER TABLE "documents" ADD CONSTRAINT "documents_subject_check"
  CHECK ("application_id" IS NOT NULL OR "student_id" IS NOT NULL);--> statement-breakpoint
-- A requirement targets either one document type or one equivalence group,
-- never both: that mutual exclusion is what keeps "UACE or IB or A-Level"
-- expressible as a single rule instead of three.
ALTER TABLE "document_requirements" ADD CONSTRAINT "document_requirements_target_check"
  CHECK (
    ("requirement_type" = 'document_type' AND "document_type_id" IS NOT NULL AND "equivalence_group_id" IS NULL)
    OR ("requirement_type" = 'equivalence_group' AND "equivalence_group_id" IS NOT NULL AND "document_type_id" IS NULL)
  );--> statement-breakpoint

-- ── Hand-written: starter catalogue (data, not code) ────────────────────
-- These rows are a starting point, not a specification. Admissions staff add,
-- rename, retire, or re-group any of them through the API. Nothing in the
-- application enumerates them, so a new national or international
-- qualification needs no migration and no deploy.
INSERT INTO "document_equivalence_groups" ("code", "name", "description", "display_order") VALUES
  ('o_level', 'Ordinary secondary qualification', 'School-leaving certificates at ordinary/secondary level. Members of this group are interchangeable for a requirement that asks for one.', 10),
  ('a_level', 'Advanced secondary qualification', 'Certificates accepted for university entry. UACE, Cambridge A-Level, IB Diploma and WAEC SSCE sit here so one rule covers all of them.', 20),
  ('prior_degree', 'Prior degree or diploma', 'Transcripts and certificates for transfer, postgraduate, or top-up entry.', 30),
  ('identity_proof', 'Proof of identity', 'Any one document proving identity and nationality.', 40),
  ('english_proficiency', 'English proficiency', 'Language evidence where the prior qualification was not taught in English.', 50),
  ('financial_capacity', 'Proof of financial capacity', 'Evidence that fees can be met: sponsorship, guarantee, or bank statement.', 60),
  ('medical_fitness', 'Medical fitness', 'Pre-admission or pre-clinical medical clearance. Time-limited per document type.', 70),
  ('legal_clearance', 'Legal and residency clearance', 'Police clearance and study/residence permits. Time-limited per document type.', 80)
ON CONFLICT ("code") DO NOTHING;--> statement-breakpoint

INSERT INTO "document_types"
  ("code", "name", "category", "qualification_system", "equivalence_group_id", "requires_certified_copy", "validity_months", "capture_schema", "display_order", "description")
VALUES
  ('uce', 'Uganda Certificate of Education (UCE)', 'academic_qualification', 'UNEB',
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'o_level'), true, NULL,
    '{"fields":[{"key":"subject","label":"Subject","type":"string"},{"key":"grade","label":"Grade","type":"string"}],"repeat":true}'::jsonb, 10,
    'UNEB ordinary level results. Captures subject/grade pairs so admission rules can read them.'),
  ('igcse_o_level', 'Cambridge IGCSE (Ordinary Level)', 'academic_qualification', 'Cambridge',
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'o_level'), true, NULL,
    '{"fields":[{"key":"subject","label":"Subject","type":"string"},{"key":"grade","label":"Grade","type":"string"}],"repeat":true}'::jsonb, 20,
    'International ordinary-level equivalent.'),
  ('kcse', 'Kenya Certificate of Secondary Education (KCSE)', 'academic_qualification', 'KNEC',
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'o_level'), true, NULL,
    '{"fields":[{"key":"mean_grade","label":"Mean grade","type":"string"},{"key":"year","label":"Year","type":"number"}]}'::jsonb, 30,
    'If the institution treats KCSE as university-entry level, move it to the a_level group with one PATCH.'),
  ('uace', 'Uganda Advanced Certificate of Education (UACE)', 'academic_qualification', 'UNEB',
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'a_level'), true, NULL,
    '{"fields":[{"key":"subject","label":"Subject","type":"string"},{"key":"grade","label":"Grade","type":"string"}],"repeat":true}'::jsonb, 40,
    'Primary Ugandan university-entry qualification.'),
  ('igcse_a_level', 'Cambridge International AS & A Level', 'academic_qualification', 'Cambridge',
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'a_level'), true, NULL,
    '{"fields":[{"key":"subject","label":"Subject","type":"string"},{"key":"grade","label":"Grade","type":"string"}],"repeat":true}'::jsonb, 50,
    'International equivalent of UACE.'),
  ('ib_diploma', 'IB Diploma Programme', 'academic_qualification', 'IB',
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'a_level'), true, NULL,
    '{"fields":[{"key":"total_points","label":"Total points","type":"number"},{"key":"hl_subjects","label":"Higher level subjects","type":"string"}]}'::jsonb, 60,
    'Captures total points and HL subjects rather than per-subject grades.'),
  ('waec_ssce', 'WAEC Senior Secondary Certificate Examination (SSCE)', 'academic_qualification', 'WAEC',
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'a_level'), true, NULL,
    '{"fields":[{"key":"subject","label":"Subject","type":"string"},{"key":"grade","label":"Grade","type":"string"}],"repeat":true}'::jsonb, 70,
    'West African senior secondary leaving certificate.'),
  ('national_id', 'National Identity Card', 'identity', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'identity_proof'), true, NULL, NULL, 100,
    'Accepted for national applicants.'),
  ('passport', 'Passport', 'identity', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'identity_proof'), true, NULL, NULL, 110,
    'Accepted for national and international applicants.'),
  ('birth_certificate', 'Birth Certificate', 'identity', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'identity_proof'), true, NULL, NULL, 120,
    'Supports age and identity verification.'),
  ('passport_photo', 'Passport Photograph', 'identity', NULL, NULL, false, NULL, NULL, 130,
    'Not part of identity_proof: a photograph does not prove identity.'),
  ('degree_transcript', 'University Transcript', 'academic_qualification', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'prior_degree'), true, NULL, NULL, 140,
    'Required for transfer, top-up, and postgraduate entry.'),
  ('degree_certificate', 'Degree or Diploma Certificate', 'academic_qualification', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'prior_degree'), true, NULL, NULL, 150,
    'Award certificate for prior study.'),
  ('medical_exam_form', 'Medical Examination Form', 'medical', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'medical_fitness'), false, 6, NULL, 200,
    'Valid for six months from verification; expiry is evaluated on every checklist read.'),
  ('police_clearance', 'Police Clearance Certificate', 'legal', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'legal_clearance'), true, 12, NULL, 210,
    'Valid for twelve months from verification.'),
  ('study_permit', 'Study or Residence Permit', 'legal', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'legal_clearance'), true, 12, NULL, 220,
    'For international applicants; required by the institution rather than by the platform.'),
  ('financial_guarantee', 'Financial Guarantee or Sponsorship Letter', 'financial', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'financial_capacity'), false, NULL, NULL, 300,
    'Sponsor or government guarantee covering fees.'),
  ('bank_statement', 'Bank Statement', 'financial', NULL,
    (SELECT "id" FROM "document_equivalence_groups" WHERE "code" = 'financial_capacity'), false, 3, NULL, 310,
    'Recent statement; three-month validity.')
ON CONFLICT ("code") DO NOTHING;
