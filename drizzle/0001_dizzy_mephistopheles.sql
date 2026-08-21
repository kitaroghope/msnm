CREATE TABLE "course_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"title" varchar(200) NOT NULL,
	"short_title" varchar(60),
	"credit_units" integer NOT NULL,
	"contact_hours" integer,
	"course_level" varchar(30),
	"description" varchar(1000),
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "course_units_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "curricula" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program_id" uuid NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(200) NOT NULL,
	"description" varchar(1000),
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "curricula_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "curriculum_requirement_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"curriculum_requirement_id" uuid NOT NULL,
	"course_unit_id" uuid NOT NULL,
	"is_mandatory" boolean DEFAULT true NOT NULL,
	"minimum_grade" varchar(10),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"notes" varchar(500),
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "curriculum_requirements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"curriculum_version_id" uuid NOT NULL,
	"requirement_category_id" uuid NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(150) NOT NULL,
	"description" varchar(1000),
	"min_units_required" integer,
	"min_credit_units_required" integer,
	"max_credit_units_allowed" integer,
	"selection_rule_type" varchar(30) DEFAULT 'all_mandatory' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "curriculum_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"curriculum_id" uuid NOT NULL,
	"version_code" varchar(30) NOT NULL,
	"version_name" varchar(150) NOT NULL,
	"effective_start_date" date NOT NULL,
	"effective_end_date" date,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"change_summary" varchar(1000),
	"approval_reference" varchar(150),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "requirement_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" varchar(500),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "requirement_categories_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "student_curriculum_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"program_enrollment_id" uuid NOT NULL,
	"curriculum_version_id" uuid NOT NULL,
	"assignment_date" timestamp with time zone DEFAULT now() NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"assignment_reason" varchar(255),
	"is_current" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_by" uuid
);
--> statement-breakpoint
ALTER TABLE "curriculum_requirement_units" ADD CONSTRAINT "curriculum_requirement_units_curriculum_requirement_id_curriculum_requirements_id_fk" FOREIGN KEY ("curriculum_requirement_id") REFERENCES "public"."curriculum_requirements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum_requirement_units" ADD CONSTRAINT "curriculum_requirement_units_course_unit_id_course_units_id_fk" FOREIGN KEY ("course_unit_id") REFERENCES "public"."course_units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum_requirements" ADD CONSTRAINT "curriculum_requirements_curriculum_version_id_curriculum_versions_id_fk" FOREIGN KEY ("curriculum_version_id") REFERENCES "public"."curriculum_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum_requirements" ADD CONSTRAINT "curriculum_requirements_requirement_category_id_requirement_categories_id_fk" FOREIGN KEY ("requirement_category_id") REFERENCES "public"."requirement_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum_versions" ADD CONSTRAINT "curriculum_versions_curriculum_id_curricula_id_fk" FOREIGN KEY ("curriculum_id") REFERENCES "public"."curricula"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_curriculum_assignments" ADD CONSTRAINT "student_curriculum_assignments_curriculum_version_id_curriculum_versions_id_fk" FOREIGN KEY ("curriculum_version_id") REFERENCES "public"."curriculum_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "curriculum_requirement_units_requirement_idx" ON "curriculum_requirement_units" USING btree ("curriculum_requirement_id");--> statement-breakpoint
CREATE INDEX "curriculum_requirements_version_idx" ON "curriculum_requirements" USING btree ("curriculum_version_id");--> statement-breakpoint
CREATE INDEX "curriculum_versions_curriculum_idx" ON "curriculum_versions" USING btree ("curriculum_id");--> statement-breakpoint
CREATE INDEX "student_curriculum_assignments_student_idx" ON "student_curriculum_assignments" USING btree ("student_id","is_current");