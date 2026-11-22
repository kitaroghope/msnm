import 'dotenv/config';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import * as schema from './schema';
import { loadValidatedEnv } from '../config/env.validation';

/**
 * Bootstraps the minimum RBAC needed to operate the system:
 * one 'admin' role holding every seeded permission, and one admin user.
 * Idempotent — safe to re-run (uses code/email as the natural key).
 */

const PERMISSIONS = [
  { code: 'admissions.cycle.manage', name: 'Manage admission cycles' },
  { code: 'admissions.applicant.review', name: 'Review applicants' },
  { code: 'admissions.decision.create', name: 'Record admission decisions' },
  { code: 'admissions.offer.issue', name: 'Issue admission offers' },
  { code: 'admissions.applicant.convert', name: 'Convert applicant to student' },
  { code: 'academic.structure.manage', name: 'Manage departments/programs/academic years/semesters' },
  { code: 'academic.enrollment.manage', name: 'Manage program enrollments and semester registrations' },
  { code: 'curriculum.manage', name: 'Manage curriculum, course units, and requirement structure' },
  { code: 'curriculum.assign', name: 'Assign curriculum versions to students' },
  { code: 'teaching.manage', name: 'Manage venues, course offerings, teaching assignments, and timetable' },
  { code: 'teaching.registration.manage', name: 'Manage course registrations and attempts' },
  { code: 'assessment.manage', name: 'Manage grading rules and assessment components' },
  { code: 'assessment.mark.enter', name: 'Enter marks' },
  { code: 'assessment.mark.moderate', name: 'Moderate and lock marks' },
  { code: 'assessment.result.approve', name: 'Approve results' },
  { code: 'assessment.result.publish', name: 'Publish results' },
  { code: 'finance.manage', name: 'Manage fee types and fee structures' },
  { code: 'finance.invoice.generate', name: 'Generate invoices and view student invoices' },
  { code: 'finance.payment.post', name: 'Post payments and view student balances' },
  { code: 'finance.payment.allocate', name: 'Allocate payments to invoice items' },
  { code: 'policy.manage', name: 'Manage exam access rules' },
  { code: 'policy.evaluate', name: 'Evaluate exam eligibility, progress, standing, and graduation readiness' },
  { code: 'policy.override', name: 'Override policy evaluation outcomes' },
  { code: 'policy.graduation.approve', name: 'Approve final graduation decisions' },
  { code: 'reporting.transcript.preview', name: 'Preview live transcripts' },
  { code: 'reporting.transcript.view', name: 'View issued transcripts' },
  { code: 'reporting.transcript.issue', name: 'Issue and revoke official transcripts' },
  { code: 'reporting.report.generate', name: 'Generate operational reports' },
  { code: 'platform.roles.manage', name: 'Manage roles and permission grants' },
  { code: 'platform.staff.manage', name: 'Manage staff profiles and assignments' },
  { code: 'platform.audit.view', name: 'View the audit trail' },
  { code: 'platform.approvals.view', name: 'View the pending approval queue' },
  { code: 'platform.document_type.manage', name: 'Manage document types and equivalence groups' },
  { code: 'platform.document_requirement.manage', name: 'Manage document requirement rules' },
  { code: 'admissions.document.manage', name: 'Upload and maintain applicant documents' },
  { code: 'admissions.document.verify', name: 'Verify, reject, or waive applicant documents' },
];

async function main() {
  const env = loadValidatedEnv();
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  const permissionIds: Record<string, string> = {};
  for (const p of PERMISSIONS) {
    const [existing] = await db.select().from(schema.permissions).where(eq(schema.permissions.code, p.code)).limit(1);
    if (existing) {
      permissionIds[p.code] = existing.id;
      continue;
    }
    const [created] = await db.insert(schema.permissions).values(p).returning();
    permissionIds[p.code] = created.id;
  }

  let [adminRole] = await db.select().from(schema.roles).where(eq(schema.roles.code, 'admin')).limit(1);
  if (!adminRole) {
    [adminRole] = await db
      .insert(schema.roles)
      .values({ code: 'admin', name: 'Administrator', description: 'Full system access' })
      .returning();
  }

  const existingGrants = await db.select().from(schema.rolePermissions).where(eq(schema.rolePermissions.roleId, adminRole.id));
  for (const code of Object.keys(permissionIds)) {
    const alreadyGranted = existingGrants.some((g) => g.permissionId === permissionIds[code]);
    if (!alreadyGranted) {
      await db.insert(schema.rolePermissions).values({ roleId: adminRole.id, permissionId: permissionIds[code] });
    }
  }

  const adminEmail = env.SEED_ADMIN_EMAIL ?? 'admin@msnm.local';
  const adminPassword = env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!';

  // A seeded default password in production is an open door. Refuse rather
  // than silently create an account whose credentials are in the repo.
  if (env.NODE_ENV === 'production' && !env.SEED_ADMIN_PASSWORD) {
    throw new Error('SEED_ADMIN_PASSWORD must be set explicitly when seeding production (refusing the default)');
  }

  let [adminUser] = await db.select().from(schema.users).where(eq(schema.users.email, adminEmail)).limit(1);
  let createdNewUser = false;
  if (!adminUser) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    [adminUser] = await db
      .insert(schema.users)
      .values({ username: 'admin', email: adminEmail, passwordHash, status: 'active' })
      .returning();
    createdNewUser = true;
  }

  const [existingRoleGrant] = await db
    .select()
    .from(schema.userRoles)
    .where(eq(schema.userRoles.userId, adminUser.id))
    .limit(1);
  if (!existingRoleGrant) {
    await db.insert(schema.userRoles).values({
      userId: adminUser.id,
      roleId: adminRole.id,
      status: 'active',
      assignedBy: adminUser.id, // self-bootstrapped
    });
  }

  console.log(`Seed complete. Admin login: ${adminEmail} / ${createdNewUser ? adminPassword : '(existing user, password unchanged)'}`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
