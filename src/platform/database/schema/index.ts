/**
 * Single aggregation point for the Drizzle client's type map.
 * Each table is still defined and owned in exactly one domain folder —
 * this file only re-exports them so `db.query.*` and migrations see one
 * consistent schema. Never define a table here directly.
 */
export * from '../../../platform/database/schema/auth.schema';
export * from '../../../platform/audit/schema/audit.schema';
export * from '../../../platform/numbering/schema/numbering.schema';
export * from '../../../platform/documents/schema/documents.schema';
export * from '../../../platform/approval/schema/approval.schema';
export * from '../../../domains/identity/schema/identity.schema';
export * from '../../../domains/academic-lifecycle/schema/academic-lifecycle.schema';
export * from '../../../domains/admissions/schema/admissions.schema';
export * from '../../../domains/curriculum/schema/curriculum.schema';
export * from '../../../domains/teaching/schema/teaching.schema';
export * from '../../../domains/assessment/schema/assessment.schema';
export * from '../../../domains/finance/schema/finance.schema';
export * from '../../../domains/policy/schema/policy.schema';
export * from '../../../domains/reporting/schema/reporting.schema';
