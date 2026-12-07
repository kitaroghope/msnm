import { pgTable, uuid, varchar, integer, real, timestamp, date, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { FEE_PRICING_METHODS } from '../../../platform/common/vocabularies';

/**
 * Finance and Billing domain (Phase 6) — owns charge, invoicing, payment,
 * and settlement. Academic Lifecycle, Identity and Teaching supply billing
 * context through their contracts.
 *
 * This models student billing/receivables, not a full accounting ledger
 * (no chart of accounts, journal entries, or GL posting) — per Phase 6's
 * explicit scope boundary.
 */

export const feeTypes = pgTable('fee_types', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  description: varchar('description', { length: 500 }),
  feeCategory: varchar('fee_category', { length: 40 }),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const feeStructures = pgTable(
  'fee_structures',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    feeTypeId: uuid('fee_type_id').notNull().references(() => feeTypes.id),
    programId: uuid('program_id'), // AcademicLifecycle.programs, optional
    academicYearId: uuid('academic_year_id'), // AcademicLifecycle.academicYears, optional
    semesterId: uuid('semester_id'), // AcademicLifecycle.semesters, optional
    studyLevel: varchar('study_level', { length: 40 }),
    currencyCode: varchar('currency_code', { length: 3 }).notNull().default('UGX'),
    amount: real('amount').notNull(),
    pricingMethod: varchar('pricing_method', { length: 30, enum: FEE_PRICING_METHODS })
      .notNull().default('fixed_amount'),
    eligibleCourseUnitIds: uuid('eligible_course_unit_ids').array(),
    effectiveStartDate: date('effective_start_date').notNull(),
    effectiveEndDate: date('effective_end_date'),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    description: varchar('description', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    feeTypeIdx: index('fee_structures_fee_type_idx').on(t.feeTypeId),
    pricingMethodCheck: check('fee_structures_pricing_method_check',
      sql`${t.pricingMethod} IN ('fixed_amount', 'per_credit', 'computer_fee', 'flat_offer')`),
    eligibleUnitsCheck: check('fee_structures_eligible_units_check',
      sql`(${t.pricingMethod} = 'computer_fee' AND coalesce(cardinality(${t.eligibleCourseUnitIds}), 0) > 0)
        OR (${t.pricingMethod} <> 'computer_fee' AND ${t.eligibleCourseUnitIds} IS NULL)`),
  }),
);

export const chargeRules = pgTable('charge_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  feeTypeId: uuid('fee_type_id').notNull().references(() => feeTypes.id),
  feeStructureId: uuid('fee_structure_id').references(() => feeStructures.id),
  ruleCode: varchar('rule_code', { length: 30 }).notNull().unique(),
  ruleName: varchar('rule_name', { length: 150 }).notNull(),
  triggerType: varchar('trigger_type', { length: 40 }).notNull(), // semester_registration|course_registration|retake_registration|manual_charge|penalty_event|transcript_request
  calculationType: varchar('calculation_type', { length: 30 }).notNull().default('fixed_amount'), // fixed_amount|per_credit|per_course|percentage
  status: varchar('status', { length: 20 }).notNull().default('active'),
  effectiveStartDate: date('effective_start_date').notNull(),
  effectiveEndDate: date('effective_end_date'),
  description: varchar('description', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    studentId: uuid('student_id').notNull(), // Identity.students
    programEnrollmentId: uuid('program_enrollment_id'), // AcademicLifecycle.programEnrollments
    semesterId: uuid('semester_id'), // AcademicLifecycle.semesters
    invoiceNumber: varchar('invoice_number', { length: 40 }).notNull().unique(),
    invoiceDate: timestamp('invoice_date', { withTimezone: true }).notNull().defaultNow(),
    dueDate: date('due_date'),
    currencyCode: varchar('currency_code', { length: 3 }).notNull().default('UGX'),
    invoiceStatus: varchar('invoice_status', { length: 20 }).notNull().default('issued'), // draft|issued|partially_paid|paid|overdue|cancelled|reversed
    totalAmount: real('total_amount').notNull().default(0),
    outstandingAmount: real('outstanding_amount').notNull().default(0),
    billingReason: varchar('billing_reason', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
    updatedBy: uuid('updated_by'),
  },
  (t) => ({
    studentIdx: index('invoices_student_idx').on(t.studentId),
  }),
);

export const invoiceItems = pgTable(
  'invoice_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    invoiceId: uuid('invoice_id').notNull().references(() => invoices.id),
    feeTypeId: uuid('fee_type_id').notNull().references(() => feeTypes.id),
    feeStructureId: uuid('fee_structure_id').references(() => feeStructures.id),
    chargeRuleId: uuid('charge_rule_id').references(() => chargeRules.id),
    description: varchar('description', { length: 255 }).notNull(),
    quantity: integer('quantity').notNull().default(1),
    unitAmount: real('unit_amount').notNull(),
    lineAmount: real('line_amount').notNull(),
    referenceType: varchar('reference_type', { length: 40 }), // e.g. semester_registration
    referenceId: uuid('reference_id'),
    lineStatus: varchar('line_status', { length: 20 }).notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    invoiceIdx: index('invoice_items_invoice_idx').on(t.invoiceId),
  }),
);

export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  studentId: uuid('student_id').notNull(),
  paymentReference: varchar('payment_reference', { length: 40 }).notNull().unique(),
  externalReference: varchar('external_reference', { length: 100 }),
  paymentDate: timestamp('payment_date', { withTimezone: true }).notNull().defaultNow(),
  amount: real('amount').notNull(),
  currencyCode: varchar('currency_code', { length: 3 }).notNull().default('UGX'),
  paymentMethod: varchar('payment_method', { length: 20 }).notNull().default('cash'), // cash|bank|mobile_money|card|transfer|gateway
  paymentStatus: varchar('payment_status', { length: 20 }).notNull().default('posted'), // pending|posted|failed|reversed|refunded
  receivedBy: uuid('received_by'),
  postedBy: uuid('posted_by'),
  postedAt: timestamp('posted_at', { withTimezone: true }),
  sourceChannel: varchar('source_channel', { length: 40 }),
  notes: varchar('notes', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Invoice-item level allocation (resolved decision, Phase 6) — supports
 * granular sponsor coverage and precise partial-payment tracking.
 */
export const paymentAllocations = pgTable(
  'payment_allocations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    paymentId: uuid('payment_id').notNull().references(() => payments.id),
    invoiceId: uuid('invoice_id').notNull().references(() => invoices.id),
    invoiceItemId: uuid('invoice_item_id').notNull().references(() => invoiceItems.id),
    allocatedAmount: real('allocated_amount').notNull(),
    allocationDate: timestamp('allocation_date', { withTimezone: true }).notNull().defaultNow(),
    allocationStatus: varchar('allocation_status', { length: 20 }).notNull().default('active'), // active|reversed
    notes: varchar('notes', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by'),
  },
  (t) => ({
    paymentIdx: index('payment_allocations_payment_idx').on(t.paymentId),
    invoiceItemIdx: index('payment_allocations_invoice_item_idx').on(t.invoiceItemId),
  }),
);
