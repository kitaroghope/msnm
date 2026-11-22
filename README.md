# MSNM — Mulago Nursing School Management

Academic management platform. Architecture and phased scope are documented in
[`implementation/`](./implementation) — read `implementation roadmap.md` first.

## Stack

- **NestJS** (TypeScript) — modular monolith, one module per business domain
- **Drizzle ORM** + **Postgres** via the standard `pg` (`node-postgres`) driver —
  `DATABASE_URL` can point at Neon, localhost, RDS, Supabase, or any other Postgres
  host interchangeably. Pool size is capped small (`DB_POOL_MAX`, default 5) to keep
  memory bounded on resource-constrained shared hosting. (Neon's own WebSocket driver
  was tried first for a smaller footprint, but it's Neon-specific and won't connect to
  a plain local/other-provider Postgres — `pg` trades a little of that footprint for
  real portability.)
- **JWT** access tokens + rotating refresh tokens (device-scoped, revocable, reuse-detected)
- **BullMQ** (Redis) for background jobs (billing, notifications, transcript generation) —
  scaffolded but not yet wired to a running Redis instance
- **Append-only audit trail** for high-trust actions, enforced by a database trigger
- **Fail-fast configuration validation** — a bad `DATABASE_URL` or weak JWT secret stops
  the process at boot instead of surfacing as a 500 on first use

## Architecture rules

1. **Domain-per-folder** under `src/domains/*`, matching the domain map in
   `implementation/phase-1 domain boundaries.md`. Dependencies flow one way:
   Identity → Academic Lifecycle → Curriculum → Teaching → Assessment → Finance
   → Policy → Reporting.
2. **One model per table, owned by exactly one domain.** Other domains never
   import another domain's Drizzle table — they depend on that domain's
   `contracts/*.ts` interface instead (see `domains/identity/contracts`).
3. **Actions**, not fat services: one class per business operation
   (`domains/*/actions/*.ts`), wrapped in a DB transaction where it writes.
4. **Platform/** (`src/platform/*`) holds cross-cutting concerns — auth, audit,
   database connection, configuration validation, and numbering.
5. **Soft delete** (`deletedAt`) on records that may be deleted at all.
   High-trust transactional records (Result, Payment, Invoice,
   GraduationDecision) are never deleted — status/archival only.

## Audit trail

Every high-trust action writes a row to `audit_logs` in the **same transaction**
as the business write, so the trail can never describe a change that did not
happen. Rows carry the actor, a dotted action (<code>finance.payment.posted</code>),
the target, before/after JSON snapshots, an optional reason, and the request id,
client IP and user agent captured by `RequestContextMiddleware`.

The table is append-only twice over: `AuditService` exposes no update/delete
method, and a Postgres trigger rejects `UPDATE`, `DELETE` and `TRUNCATE`
regardless of who connects. Covered actions:

- applicant → student conversion, admission decision/offer/acceptance
- curriculum assignment transitions
- mark entry, correction, moderation and locking
- result approval and publication
- invoice generation, payment posting and allocation
- transcript issuance and revocation
- role and staff-position grants/revocations

Read them through `GET /api/v1/audit-logs` (`platform.audit.view` permission),
filterable by `targetType`, `targetId`, `actorId`, `action` and `since`.

## Business identifiers

`NumberingService` (`src/platform/numbering`) is the single generator for
institutional reference numbers — student, applicant, application, admission
offer, invoice, payment and transcript. Each format is declared once in
`number-formats.ts`; counters live in `number_sequences` and are incremented
with `INSERT … ON CONFLICT DO UPDATE`, so concurrent requests can never receive
the same number. Pass the caller's transaction to roll the number back with the
business write. Student numbers (`MSNM/2026/00001`) were migrated into this
table; the legacy `student_number_sequences` table is kept read-only.

## Configuration

`src/platform/config/env.validation.ts` validates and normalises the whole
environment before any provider is constructed, and reports every problem at
once. Standalone scripts (`db:migrate`, `db:seed`) run the same rules.
Notable guards: JWT secret ≥ 32 characters, placeholder secrets rejected in
production, `CORS_ORIGIN` required in production, `REDIS_URL` scheme checked,
and seeding production refuses the default admin password.

## Getting started

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL and JWT_ACCESS_SECRET
npm run db:generate    # generate SQL migration from the Drizzle schema
npm run db:migrate     # apply migrations to the database
npm run db:seed        # bootstrap RBAC (roles/permissions) + one admin user
npm run start:dev
```

`db:seed` is idempotent and also grants `platform.audit.view`, so re-run it
after pulling changes that add permissions.

## Scripts

- `npm run start:dev` — run with hot reload
- `npm run db:generate` / `npm run db:migrate` — Drizzle migrations
- `npm run db:seed` — idempotent RBAC + admin user bootstrap
- `npm run db:studio` — Drizzle Studio (DB browser)
- `npm run lint` / `npm run format`
- `npm test` — unit suite (mocked DB, no live database required)
- `npm run test:cov` — unit suite with coverage
- `npm run test:e2e` — integration suite; requires a **separate** migrated
  database via `TEST_DATABASE_URL` (skipped when unset, and refuses to run if it
  equals `DATABASE_URL`). Currently covers the audit table's append-only trigger.

## Domains implemented

Identity · Admissions · Academic Lifecycle · Curriculum · Teaching · Assessment ·
Finance · Policy · Reporting — 9 domains, 59 tables, matching Milestones 0–7 of
`implementation/implementation roadmap.md`. Every cross-domain read goes through a
typed `contracts/*.ts` interface; no domain imports another domain's Drizzle table.
Milestone 0's audit, numbering, configuration and testing baselines are in
`src/platform/{audit,numbering,config}`.

## Production hardening status (Phase 9)

**In place:**
- Helmet security headers, CORS, global rate limiting (100 req/min default,
  5/min on `/auth/login` specifically to blunt credential stuffing)
- Global exception filter — internal errors never leak stack traces to clients,
  5xx errors are logged server-side for diagnosis
- JWT refresh-token rotation with reuse/theft detection (revokes the whole
  device session on a replayed token)
- Scoped, revocable RBAC — every grant/revoke carries an actor and timestamp,
  nothing is silently deleted
- High-trust multi-table writes are transaction-wrapped (invoices, payments,
  allocations, results, marks, transcripts, curriculum transitions, RBAC
  grants); every guard (duplicate registration, over-allocation, weight-cap,
  one-result-per-attempt, etc.) is unit- or integration-verified
- Applicant→student conversion is atomic across domains: the Student insert,
  the conversion record, the applicant status, and the audit row all run in one
  transaction (Identity writes the student through the caller's transaction),
  so a crash cannot leave a Student the idempotency check cannot see. Two
  concurrent attempts leave the loser fully rolled back and surface a conflict.
- Unit tests (mocked I/O, no live DB needed) for the highest-risk logic — 134
  tests over 29 suites: result approval and publication, mark entry/moderation
  locks, transcript issue/revoke gates, invoice generation, semester and course
  registration (including concurrent duplicates), prerequisite enforcement,
  timetable conflicts, the shared approval pattern, conversion atomicity,
  derived-record snapshots, refresh-token rotation/reuse, payment allocation,
  environment validation, numbering and audit enrichment — `npm test`
- Append-only audit trail with actor/action/target/before/after, request
  correlation, and a database-enforced immutability trigger
- Environment validation with a fail-fast boot and production-specific guards
- Version-controlled, reviewable SQL migrations (`drizzle/*.sql`)

**Genuinely outside this codebase's scope — infrastructure/process decisions
for you to make, not something to fabricate here:**
- CI pipeline (run `npm test` + `npx nest build` on every push)
- Staging environment and a real deployment/rollback runbook
- Backup/restore testing — Neon provides point-in-time recovery natively;
  restore drills should still be scheduled and verified periodically
- Structured log shipping / error tracking (e.g. Sentry) and alerting
- Redis provisioning for BullMQ (currently `REDIS_URL` is optional/unset)
- Secrets management for production (`JWT_ACCESS_SECRET` in `.env` is a dev
  placeholder — rotate and store via your host's secret manager before go-live)
- A provisioned test database for `npm run test:e2e` — the harness and the
  audit-immutability suite exist, but need a dedicated migrated `TEST_DATABASE_URL`
