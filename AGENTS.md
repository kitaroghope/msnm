# MSNM — Mulago Nursing School Management System

## Stack
- **NestJS 11** (TypeScript) — modular monolith, one module per business domain
- **Drizzle ORM** + **Postgres** via `pg` (`node-postgres`); `DATABASE_URL` can point
  at Neon, localhost, RDS, Supabase, or any other Postgres host
- **JWT** access tokens + rotating, device-scoped refresh tokens
- **BullMQ** (Redis) for background jobs — scaffolded, not yet wired to Redis
- **Jest** for unit tests; optional e2e suite against a separate test database

> This file previously described a Laravel/Inertia/Vue version of the project.
> That prototype was replaced by this NestJS rebuild; the planning documents in
> `implementation/` are still the source of truth for scope.

## Layout

```
src/
  main.ts                    bootstrap, helmet, CORS, global prefix /api/v1
  app.module.ts              module graph, config validation, request middleware
  platform/
    auth/                    login, JWT strategy, RBAC (roles, permissions, staff)
    audit/                   append-only audit log + request context
    numbering/               shared business-identifier generator
    config/                  environment validation
    database/                pool, drizzle client, schema index, migrate, seed
    common/filters/          global exception filter
  domains/                   identity → admissions → academic-lifecycle →
                             curriculum → teaching → assessment → finance →
                             policy → reporting
drizzle/                     reviewable SQL migrations + snapshots
test/                        e2e suite (jest-e2e.json)
implementation/              phase plans and the execution roadmap
```

## Architecture rules
1. **Domain-per-folder** under `src/domains/*`, matching
   `implementation/phase-1 domain boundaries.md`. Dependencies flow one way:
   Identity → Academic Lifecycle → Curriculum → Teaching → Assessment → Finance
   → Policy → Reporting.
2. **One model per table, owned by exactly one domain.** Other domains never import
   another domain's Drizzle table — they depend on that domain's
   `contracts/*.ts` interface.
3. **Services own their domain's read/query surface; `actions/` hold discrete
   business operations** (`domains/*/actions/*.ts` — conversion, invoice
   generation, student numbering). Write paths run inside a DB transaction.
4. **`platform/` holds cross-cutting concerns** — auth, audit, numbering, config,
   database. `AuditService` and `NumberingService` are provided by `@Global()`
   modules, so domains inject them without importing the module.
5. **Soft delete** (`deletedAt`) where deletion is allowed. High-trust records
   (Result, Payment, Invoice, GraduationDecision, audit rows) are never deleted —
   status/archival only.

## Platform services

### Audit (`src/platform/audit`)
- `AuditService.record(event, tx?)` — pass the active transaction so the trail and
  the business write commit/roll back together.
- `recordAfterCommit(...)` — for writes committed by another domain; logs instead
  of throwing.
- `recordJob(...)` / `recordSystem(...)` — attribution for background/automatic work.
- `RequestContextMiddleware` fills `requestId`, `ipAddress`, `userAgent` via
  `AsyncLocalStorage`; nothing needs to be threaded through service signatures.
- `audit_logs` is append-only: a database trigger rejects UPDATE/DELETE/TRUNCATE.
  Never add an update/delete path. Read via `GET /api/v1/audit-logs`
  (`platform.audit.view`).
- Any new high-trust action must emit an audit row. Actions already covered:
  admissions application/decision/offer/acceptance/conversion, program
  enrollment, semester registration create/approve, course registration
  create/approve, course offering/assignment/timetable creation, curriculum
  version publish, curriculum requirement create, curriculum assignment
  transitions, mark entry/correction/moderation/lock, result approval and
  publication, exam eligibility evaluation and override, progress evaluation,
  academic standing derivation, graduation evaluation and approval, invoice
  generation, payment posting/allocation, transcript issue/revoke, document
  upload/verification/rejection/waiver, document catalogue changes,
  prerequisite create/remove, approval request/decision, role and
  staff-position grants.

### Numbering (`src/platform/numbering`)
- Declare new identifiers in `number-formats.ts`; never invent a
  `Date.now() + random` reference.
- `numbering.next('invoice', {}, tx)` returns e.g. `INV/2026/000001`. Call it inside
  the same transaction as the insert that stores it.
- Counters live in `number_sequences`; the increment is a single atomic statement.

### Approval (`src/platform/approval`)
- The one approval pattern (Phase 1 §2). A domain's `approve()` keeps its own
  business status, then calls `approvals.decide({ targetType, targetId,
  decision, decidedBy, decisionReason? })`.
- `approval_requests` is the institution-wide record: one open request per
  governed object (partial unique index), decided rows accumulate as history.
- A rejection must carry a reason — enforced in the service and by a CHECK
  constraint.
- `GET /api/v1/approvals?targetType=…` is the shared pending queue
  (`platform.approvals.view`).
- Do not add a second approval table. New governed actions get a `targetType`.

### Documents (`src/platform/documents`)
- The catalogue is **data, not code**: `document_equivalence_groups` (e.g. the
  UACE/A-level group), `document_types`, `document_requirements`, `documents`,
  `document_waivers`. Never enumerate qualifications in TypeScript — add rows.
- Requirement scoping uses independent nullable dimensions (cycle, program,
  applicant category); `NULL` means "any", so rules compose for national and
  international applicants without a combined tuple.
- Gates (`blocks_decision`, `blocks_conversion`) are per requirement and default
  `false`. `ApplicationDocumentsService.assertMayDecide()` /
  `assertMayConvert()` are the only enforcement points.
- Storage goes through `DocumentStorage` (`DOCUMENT_STORAGE_DRIVER=local` today);
  uploads are checksum-verified on download.
- Upload/verify/reject/waive and catalogue changes all emit audit rows.

### Config (`src/platform/config`)
- `validateEnv` runs before providers are built and reports all problems at once.
- Add new variables there (and to `.env.example`) so bad deploys fail at boot.
- `db:migrate` and `db:seed` run the same validation via `loadValidatedEnv()`.

## Commands
- `npm run start:dev` — hot reload
- `npm run db:generate` — generate a migration from schema changes
- `npm run db:migrate` — apply migrations
- `npm run db:seed` — idempotent RBAC + admin bootstrap (re-run after adding permissions)
- `npm test` — unit suite, mocked DB, no live database needed
- `npm run test:e2e` — needs a separate migrated `TEST_DATABASE_URL`; skipped otherwise
- `npm run lint` / `npm run format`

## Conventions
- DTO validation with `class-validator`; global `ValidationPipe` has `whitelist: true`.
- Controllers get the actor from `req.user.userId` (JWT strategy sets it) and pass
  it explicitly into the service — never read it from ambient state for business
  attribution (audit metadata is the exception).
- New permissions must be added to `PERMISSIONS` in
  `src/platform/database/seed.ts`, then `npm run db:seed` run.
- Duplicates that matter are enforced by a unique index, not only by a
  read-then-write guard; the service then maps `23505` to a `ConflictException`
  so a lost race is a clean 409 with the half-written row rolled back.
- Closed vocabularies live in `src/platform/common/vocabularies.ts` and are
  validated with `@IsIn`. Genuinely open text (notes, reasons) stays free text.
- Unit-test the guards that protect money, results, and identity
  (`*.spec.ts` next to the service) — and test the refusal, not just the happy
  path: a guard with only a success test is not a tested guard.
- Keep migrations reviewable; custom SQL (triggers, backfills) is appended to the
  generated file before the journal entry is committed.

## UI and printable reuse

- Use the design references in `Mulago Nursing School Proposal Images/` as the
  source for layout and visual patterns. Check the existing UI first.
- Build new screens by composing existing components from `public/ui.js`
  and styles from `public/ui.css`. Keep feature data, wording, and actions in
  the page code. Do not create page-specific copies of shared UI or styles.
- Use the existing `printRecord` layout from `public/ui.js` and
  `public/print.css` for new printable records. Supply the title, fields, and
  footer as data. Follow the proposal reference and preserve any required
  issuance rules for official documents.
- If a design cannot be assembled from the available components or printable
  layouts, identify the missing piece and get agreement before adding it.

## Decisions recorded in the phase docs

The phase documents in `implementation/` are the specification. Where the
implementation deliberately departs from an earlier draft, the docs were updated
rather than left contradictory. These are decided, not open questions — do not
"fix" the code back toward an older doc revision:

1. **PostgreSQL is the only target database.** Phase 0 §2 and phase 1 §3 record
   why SQLite/MySQL portability was dropped: `jsonb`, `gen_random_uuid()` defaults
   on 57 tables, `ON CONFLICT`, transactional DDL, and PL/pgSQL triggers. Host
   portability (Neon/localhost/RDS/Supabase) is retained; engine portability is not.
2. **UUIDs default in the database.** Phase 0 §1 and phase 2 "Primary Keys" state
   that entity tables use `gen_random_uuid()`; application code generates an id
   itself only when it must reference the row before insert.
3. **No `Lecturer` table.** Lecturers are `staff_profiles` + `staff_assignments`
   (`assignmentType = lecturer`), referenced by `teaching_assignments`. Phase 1's
   object list says so explicitly.
4. **`CourseRegistration` and `CourseAttempt` live in Teaching.** Phase 1 assigns
   both to Teaching and Delivery with a rationale note; the comment above
   `courseRegistrations` in `teaching.schema.ts` gives the structural reason.
5. **`Prerequisite` is built; six Phase-1 objects are not:** `Prerequisite` is
   `course_unit_prerequisites` (Curriculum-owned, enforced at registration).
   Still open: `CurriculumTransition`, `CourseUnitReplacement`,
   `CourseUnitEquivalence`, `Specialization`, `StudentSpecialization`,
   `Lecturer` (as a table). Phase 1's "Implementation status of the object set"
   lists them; the roadmap defers most as optional scope.

## Known divergences (open)

1. **Notifications were never built.** There is no notifications module and no
   delivery log. Phase 0/1 treat this as a platform concern; nothing emits or
   records a message to an applicant, student, or staff member.

Resolved since this file was first written: applicant→student conversion is now
one transaction (Identity writes the student through the caller's transaction),
and the document foundation is a data-driven catalogue with upload, verification,
waiver, and gating (`src/platform/documents`).

## Current status
- ✅ Milestones 0–7: platform foundation, admissions/identity, curriculum,
  registration/teaching, assessment/results, finance, policy, reporting
- ✅ Phase-1 gap audit closed: G1–G12 all resolved
  (`implementation/phase-1 gap audit.md`); notifications are the only open
  divergence
- ✅ Milestone 0 baselines: audit trail, numbering, env validation, test harness
- 🔜 Milestone 8: hardening and rollout (CI, staging, backups, log shipping,
  Redis provisioning, test-DB provisioning)
