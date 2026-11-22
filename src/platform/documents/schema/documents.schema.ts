import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/**
 * Platform — documents as institutional data, not as code.
 *
 * Nothing here enumerates document types in TypeScript. A document type is a
 * row: "UACE", "IB Diploma", "KCSE", "police clearance" are all data an
 * admissions officer can add through the API. New countries and new
 * qualifications therefore need no migration and no deploy.
 *
 * Equivalence groups are what make international qualifications workable: a
 * requirement asks for "one advanced secondary qualification" (group), and any
 * member of that group satisfies it. UACE, Cambridge A-Level, IB Diploma and
 * KCSE Form 6 can all sit in `a_level`, so the rule is written once.
 *
 * Requirement scoping is deliberately dimension-wise: cycle, program, and
 * applicant category are each independently nullable, where null means "any".
 * That keeps "all programs" and "this program" as one mechanism rather than
 * two — which matters because every program here admits both national and
 * international applicants.
 */

export const documentEquivalenceGroups = pgTable('document_equivalence_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 40 }).notNull().unique(), // o_level|a_level|identity_proof|english_proficiency|financial_capacity
  name: varchar('name', { length: 150 }).notNull(),
  description: varchar('description', { length: 500 }),
  status: varchar('status', { length: 20 }).notNull().default('active'), // active|retired
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const documentTypes = pgTable(
  'document_types',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 60 }).notNull().unique(), // uce|uace|igcse_a_level|ib_diploma|kcse|...
    name: varchar('name', { length: 200 }).notNull(),
    description: varchar('description', { length: 500 }),
    category: varchar('category', { length: 30 }).notNull(), // academic_qualification|identity|medical|financial|legal|other
    qualificationSystem: varchar('qualification_system', { length: 60 }), // UNEB|Cambridge|IB|KNEC|WAEC|...
    equivalenceGroupId: uuid('equivalence_group_id').references(() => documentEquivalenceGroups.id),
    requiresCertifiedCopy: boolean('requires_certified_copy').notNull().default(false),
    requiresOriginalSighting: boolean('requires_original_sighting').notNull().default(false),
    validityMonths: integer('validity_months'), // null = never expires; 6 = medical, 12 = police clearance
    allowedMimeTypes: varchar('allowed_mime_types', { length: 300 })
      .notNull()
      .default('application/pdf,image/jpeg,image/png'),
    maxSizeMb: integer('max_size_mb').notNull().default(10),
    /** Describes what to capture off the document (e.g. subject/grade pairs) so grade entry is data-driven. */
    captureSchema: jsonb('capture_schema'),
    status: varchar('status', { length: 20 }).notNull().default('active'), // active|retired
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    categoryIdx: index('document_types_category_idx').on(t.category),
    groupIdx: index('document_types_group_idx').on(t.equivalenceGroupId),
  }),
);

export const documentRequirements = pgTable(
  'document_requirements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 80 }).notNull().unique(),
    name: varchar('name', { length: 200 }).notNull(),
    // Scope: each null means "any". Independent dimensions — see file header.
    admissionCycleId: uuid('admission_cycle_id'), // Admissions.admission_cycles
    programId: uuid('program_id'), // AcademicLifecycle.programs
    applicantCategory: varchar('applicant_category', { length: 30 }), // national|international|transfer|mature_entry|refugee|other
    requirementType: varchar('requirement_type', { length: 20 }).notNull(), // document_type|equivalence_group
    documentTypeId: uuid('document_type_id').references(() => documentTypes.id),
    equivalenceGroupId: uuid('equivalence_group_id').references(() => documentEquivalenceGroups.id),
    minimumCount: integer('minimum_count').notNull().default(1),
    isMandatory: boolean('is_mandatory').notNull().default(true),
    /** Gates are per requirement and default off: nothing starts rejecting applicants by accident. */
    blocksDecision: boolean('blocks_decision').notNull().default(false),
    blocksConversion: boolean('blocks_conversion').notNull().default(false),
    waiverAllowed: boolean('waiver_allowed').notNull().default(true),
    instructions: varchar('instructions', { length: 500 }),
    status: varchar('status', { length: 20 }).notNull().default('active'), // active|retired
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    scopeIdx: index('document_requirements_scope_idx').on(
      t.admissionCycleId,
      t.programId,
      t.applicantCategory,
    ),
    groupIdx: index('document_requirements_group_idx').on(t.equivalenceGroupId),
  }),
);

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Exactly one subject is set — enforced by a CHECK constraint in the migration.
    applicationId: uuid('application_id'), // Admissions.applications
    studentId: uuid('student_id'), // Identity.students (post-admission documents)
    documentTypeId: uuid('document_type_id').notNull().references(() => documentTypes.id),
    requirementId: uuid('requirement_id').references(() => documentRequirements.id),
    // Storage
    storageKey: varchar('storage_key', { length: 500 }).notNull(),
    originalFilename: varchar('original_filename', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 120 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    checksumSha256: varchar('checksum_sha256', { length: 64 }).notNull(),
    // Verification
    status: varchar('status', { length: 20 }).notNull().default('pending'), // pending|verified|rejected|expired|superseded
    verifiedBy: uuid('verified_by'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verificationNotes: varchar('verification_notes', { length: 1000 }),
    rejectionReason: varchar('rejection_reason', { length: 500 }),
    isCertifiedCopy: boolean('is_certified_copy').notNull().default(false),
    originalSightedBy: uuid('original_sighted_by'),
    originalSightedAt: timestamp('original_sighted_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    /** Values captured per the document type's captureSchema (grades, points, issue date...). */
    extractedData: jsonb('extracted_data'),
    supersedesDocumentId: uuid('supersedes_document_id'),
    uploadedBy: uuid('uploaded_by'),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    applicationIdx: index('documents_application_idx').on(t.applicationId),
    studentIdx: index('documents_student_idx').on(t.studentId),
    statusIdx: index('documents_status_idx').on(t.status),
    typeIdx: index('documents_type_idx').on(t.documentTypeId),
  }),
);

/** Requirement-level waiver (e.g. transcript pending verification at the partner institution). */
export const documentWaivers = pgTable(
  'document_waivers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id').notNull(),
    requirementId: uuid('requirement_id').notNull().references(() => documentRequirements.id),
    reason: varchar('reason', { length: 500 }).notNull(),
    waivedBy: uuid('waived_by').notNull(),
    waivedAt: timestamp('waived_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    applicationReqUnique: uniqueIndex('document_waivers_application_req_unique').on(
      t.applicationId,
      t.requirementId,
    ),
  }),
);
