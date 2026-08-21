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
4. **Platform/** (`src/platform/*`) holds cross-cutting concerns — auth,
   database connection, and (later) audit, notifications, numbering.
5. **Soft delete** (`deletedAt`) on records that may be deleted at all.
   High-trust transactional records (Result, Payment, Invoice,
   GraduationDecision) are never deleted — status/archival only.

## Getting started

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL and JWT_ACCESS_SECRET
npm run db:generate    # generate SQL migration from the Drizzle schema
npm run db:migrate     # apply migrations to the database
npm run db:seed        # bootstrap RBAC (roles/permissions) + one admin user
npm run start:dev
```

## Scripts

- `npm run start:dev` — run with hot reload
- `npm run db:generate` / `npm run db:migrate` — Drizzle migrations
- `npm run db:seed` — idempotent RBAC + admin user bootstrap
- `npm run db:studio` — Drizzle Studio (DB browser)
- `npm run lint` / `npm run format`
- `npm test` — unit test suite (mocked DB, no live database required)

## Domains implemented

Identity · Admissions · Academic Lifecycle · Curriculum · Teaching · Assessment ·
Finance · Policy · Reporting — 9 domains, 57 tables, matching Milestones 0–7 of
`implementation/implementation roadmap.md`. Every cross-domain read goes through a
typed `contracts/*.ts` interface; no domain imports another domain's Drizzle table.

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
- Every high-trust write path is transaction-wrapped; every guard (duplicate
  registration, over-allocation, weight-cap, one-result-per-attempt, etc.) is
  unit- or integration-verified against a live database during development
- Unit tests (mocked I/O, no live DB needed) for the highest-risk logic:
  refresh-token rotation/reuse, idempotent applicant→student conversion,
  payment allocation guards — `npm test`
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
- End-to-end tests against a dedicated test database (deliberately not built
  here without your sign-off on provisioning a separate test DB)
