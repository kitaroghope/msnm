# Phase 1 Gap Audit

**Date:** 2026-11-17
**Scope:** `phase-1 domain boundaries.md` (the architecture baseline) checked against the
implementation in `src/`, `drizzle/`, and `test/`.
**Question:** which obligations does the phase-1 baseline impose that the code does not
yet meet?

Related: `../AGENTS.md` ("Decisions recorded in the phase docs" / "Known divergences
(open)") records the decisions already settled. This document covers what is *not* settled.

---

## 1. Method

Every clause of phase 1 that makes a verifiable claim was checked against the code:

| Phase-1 area | Evidence used |
| --- | --- |
| Object set (45 objects, ownership) | 59 `pgTable` declarations across 13 schema files |
| Allowed dependency direction | `*.module.ts` import edges, cross-domain `import` statements |
| "Other domains must not import another domain's tables" | grep for cross-domain `schema/` imports |
| Domain contracts | `*.contract.ts` files and their injected consumers |
| Cross-cutting foundations | audit action inventory, numbering formats, guards, permission decorators |
| Core row-level rules (one current enrollment, one result per attempt, attempt history) | service guards + unique constraints in migrations |
| Exit criteria | each of the eleven bullets |

Test suite at the time of the audit: **31/31 passing, 6 suites**.
Test suite after remediation: **134/134 passing, 29 suites**.

---

## 2. Verdict

The architecture baseline is **substantially met**: domain boundaries hold, no domain
imports another domain's tables, the dependency edges respect the matrix, UUID/PostgreSQL/
numbering/audit-append-only decisions are in force.

At the time of the audit, the gaps were concentrated in three places:

1. **Foundations that existed but were not wired everywhere** — audit coverage, cross-domain
   reference validation, approval pattern.
2. **Seven unbuilt objects** — one of which (`Prerequisite`) had a behavioural consequence,
   not just a missing table.
3. **Integrity guarantees that lived only in application code** — uniqueness for
   registrations and attempts, where a race defeats the guard.

None of the findings require reopening the domain map.

### Resolution status

All twelve findings were closed without changing the domain map. Each is marked
**RESOLVED** below with what changed, the migration that carries it where schema
changed, and the spec that pins it.

| # | Finding | Severity | Status | Carried by |
| --- | --- | --- | --- | --- |
| G1 | Audit coverage stops at four domains | High | RESOLVED | services + `policy-audit`/`teaching-audit`/`enrollments-audit` specs |
| G2 | Cross-domain references are not validated | High | RESOLVED | `IDENTITY_CONTRACT`, `ACADEMIC_LIFECYCLE_CONTRACT`; 4 specs |
| G3 | No shared workflow/approval foundation | Medium | RESOLVED | `platform/approval`, migration `0010`; `approval.service.spec.ts` |
| G4 | `Prerequisite` unbuilt | Medium | RESOLVED | `course_unit_prerequisites`, migration `0011`; registration enforcement |
| G5 | Contract surface thinner than the baseline | Medium | RESOLVED | policy/finance/reporting facades; 3 specs |
| G6 | Conversion is not atomic | Medium | RESOLVED | one transaction through `createStudentFromConversion(input, tx)` |
| G7 | Uniqueness lives only in application code | Medium | RESOLVED | migration `0012` (3 unique indexes), `0014` (semester registration) |
| G8 | Derived records keep only prose | Low | RESOLVED | `derivation_context` on 4 policy tables, migration `0013` |
| G9 | Document foundation is metadata-only | Low | RESOLVED | `platform/documents`, migrations `0008`/`0009`; notifications still open |
| G10 | Status vocabularies inconsistently validated | Low | RESOLVED | `platform/common/vocabularies.ts`, `vocabularies.spec.ts` |
| G11 | Tests cover the platform, not the guards | Low | RESOLVED | 14 new specs, 134 tests total |
| G12 | Timetable conflicts are venue-only | Low | RESOLVED | lecturer conflict block, `timetable-conflicts.spec.ts` |

The one obligation still genuinely open in this area is **notifications** (no module,
no delivery log); it is recorded in `AGENTS.md` under "Known divergences (open)" and is
not part of the phase-1 domain map.

---

## 3. Findings

Severity: **High** = a phase-1 obligation is unmet in a way that affects trust in the
records; **Medium** = obligation partly met or met inconsistently; **Low** = hardening.

### G1 — Audit coverage stops at four domains (High) — **RESOLVED**

> Fixed: every write path listed below now emits an audit row, with unit tests
> pinning the events (`policy-audit.spec.ts`, `teaching-audit.spec.ts`,
> `enrollments-audit.spec.ts`). The finding below is retained as the record of
> what was wrong.

Phase 1 §3 ("Audit and Activity Foundation") requires traceable activity for
*admissions outcomes, academic status changes, result publication, finance posting and
reversal, graduation decisions*, with actor, action, time, and target.

21 audit actions are emitted today:

```
admission.*            (5)   assessment.*          (6)
curriculum.assignment.transitioned (1)
finance.*              (3)   platform.*            (4)
reporting.*            (2)
```

Missing entirely:

| Required by phase 1 | Endpoint | Emits audit row |
| --- | --- | --- |
| academic status changes | `POST /exam-eligibility/evaluate`, `/exam-eligibility/:id/override` | no |
| academic status changes | `POST /progress-evaluations/evaluate` | no |
| academic status changes | `POST /academic-standing/derive/:id` | no |
| graduation decisions | `POST /graduation-decisions/evaluate`, `/:id/approve` | no |
| academic status changes | `POST /semester-registrations/:id/approve` | no |
| registration state | `POST /course-registrations/:id/approve` | no |
| curriculum state | `POST /curriculum-versions/:id/publish` | no |

Evidence: `src/domains/policy`, `src/domains/teaching`, `src/domains/academic-lifecycle`
contain no `AuditService` reference at all. `src/domains/policy/exam-eligibility.service.ts:76`
even documents "Overrides must be explicitly reasoned and auditable (Phase 7)" and then
does not write an audit row.

Consequence: a graduation decision — the single most consequential record in the system —
leaves no entry in the append-only trail. `AGENTS.md` claims coverage for "graduation
decisions"; that claim is currently false.

### G2 — Cross-domain references are not validated (High) — **RESOLVED**

The phase-1 contract section exists so that "no domain reads another domain's tables", and
the dependency matrix explicitly allows `Academic Lifecycle → Identity`. In practice the
contract surface is only consumed by Reporting and Admissions:

- `IDENTITY_CONTRACT` consumers: `admissions/actions/convert-applicant-to-student.action.ts`,
  `reporting/reports.service.ts`, `reporting/transcripts.service.ts`. Nothing else.
- `identity.module.ts` exports only the contract token, so any consumer *can* inject it.

Therefore these writes accept an arbitrary UUID with no existence check (no FK exists,
by design, for cross-domain ids):

| Writer | Column | Validated |
| --- | --- | --- |
| `academic-lifecycle/programs` | `department_id` | no |
| `academic-lifecycle/program-enrollments` | `student_id` | no |
| `academic-lifecycle/semester-registrations` | `student_id` | no |
| `curriculum/student-curriculum-assignments` | `student_id` | no |
| `teaching/course-registrations` | `student_id` | indirectly (`semesterRegistrationId` must belong to the student) |
| `finance/invoices`, `finance/payments` | `student_id` | no |
| `policy/graduation-decisions` | `program_enrollment_id` | no |

`graduation-decisions.service.ts:47-49` reads finance balance and academic standing but
never checks that `programEnrollmentId` exists or belongs to the student.

Phase 2's data-integrity rules state "a program enrollment must point to a valid student
and valid program". That is not enforced.

> Fixed: `IDENTITY_CONTRACT` gained `getDepartmentSummary`, and
> `ACADEMIC_LIFECYCLE_CONTRACT` gained `getProgramEnrollmentSummary`. Identity is
> now injected by Academic Lifecycle, Curriculum, Finance, and Policy, and every
> client-supplied cross-domain id is confirmed to resolve before it is stored
> (student, department, program enrollment). Covered by
> `enrollments-reference-validation.spec.ts`,
> `curriculum-reference-validation.spec.ts`,
> `finance-reference-validation.spec.ts`, and
> `policy-reference-validation.spec.ts`.
>
> Ownership follow-up: the `departments` table is Identity-owned per Phase 1,
> but its service and routes lived in Academic Lifecycle. The service moved to
> `src/domains/identity/departments.service.ts` with an `IdentityController`,
> so the ownership table is now literally true.

### G3 — No shared workflow/approval foundation (Medium) — **RESOLVED**

> Fixed: `src/platform/approval/` provides the shared pattern Phase 1 §2 asks
> for — `approval_requests` (one row per governed decision, one lifecycle,
> `pending|approved|rejected|withdrawn`), `ApprovalService.request()`/`decide()`
> behind `APPROVAL_CONTRACT`, an institution-wide pending queue at
> `GET /api/v1/approvals`, and a rejection that must state its reason (enforced
> in the service *and* by a CHECK constraint). Semester registration, course
> registration, result approval, and graduation approval all record their
> decision through it, and every request/decision emits an audit row
> (`platform.approval.requested|approved|rejected`). A partial unique index
> keeps one open request per target; the service returns the winner if two
> callers race. Covered by `approval.service.spec.ts`.
>
> Deliberately not unified: each domain keeps its own status column, because
> that is its business state (a semester registration is `approved`; a result is
> `published`). `approval_requests` records *who decided what, when and why*, so
> "everything pending" and "who approved this" are one query each. The
> `approvalDate` → `approvedAt` rename in `semester_registrations` was made at
> the property level only — the column keeps its name, so no data migration.

Phase 1 §2 requires "a consistent approval pattern ... Do not implement incompatible
workflow logic independently in every module without a common pattern."

There are four approval flows, each implemented separately with its own column names:

| Flow | Columns | Service |
| --- | --- | --- |
| Semester registration | `status`, `approvalStatus`, `approvedBy`, `approvalDate` | `enrollments.service.ts:142` |
| Course registration | `approvalStatus`, `approvedBy`, `approvedAt` | `course-registrations.service.ts:93` |
| Result | `publicationStatus`, `approvedBy`, `approvedAt` | `results.service.ts:62` |
| Graduation | `decisionStatus`, `approvedBy`, `approvedAt` | `graduation-decisions.service.ts:75` |

`approvalDate` vs `approvedAt` in the same schema set is the visible symptom. There is no
approval-step record, no rejection path, no delegation, and no shared guard — each service
flips a status and writes its own timestamp.

### G4 — Seven objects unbuilt; `Prerequisite` is a functional gap (Medium) — **RESOLVED (for `Prerequisite`)**

> Fixed: `course_unit_prerequisites` is built in the Curriculum domain
> (`Prerequisite` is Curriculum-owned per Phase 1's ownership table), with
> `prerequisite|co_requisite` types, an optional `minimum_grade`, a mandatory
> flag, a no-self-reference CHECK, and a unique index on the pair. It is exposed
> through `CURRICULUM_CONTRACT.getPrerequisitesFor()` and enforced in
> `CourseRegistrationsService.register()`: a student cannot register for a unit
> whose mandatory prerequisites they have not passed. Co-requisites and
> non-mandatory rules do not block. Managed at
> `GET|POST|DELETE /api/v1/course-unit-prerequisites`. Covered by
> `prerequisites.service.spec.ts` and `prerequisite-enforcement.spec.ts`.
>
> This exposed a second defect worth naming: **`course_attempts.attempt_status`
> was never written by any code path**, so every attempt stayed `in_progress`
> forever and there was nothing for a prerequisite check to read. Assessment now
> reports the outcome through `TEACHING_CONTRACT.recordAttemptOutcome()` inside
> the result-approval transaction, so the attempt and the result commit
> together and `attempt_status` finally reflects reality
> (`results-outcome.spec.ts`).
>
> `minimum_grade` is recorded policy only. Comparing grade codes needs the
> grading scale, which Assessment owns, so a stricter grade gate belongs in an
> Assessment/Policy-level check rather than in registration.
>
> Still deferred, all six genuinely deferrable: `CurriculumTransition`,
> `CourseUnitReplacement`, `CourseUnitEquivalence`, `Specialization`,
> `StudentSpecialization`, `Lecturer` (as a table).

Deferred objects (already recorded in phase 1 and `AGENTS.md`): `CurriculumTransition`,
`Prerequisite`, `CourseUnitReplacement`, `CourseUnitEquivalence`, `Specialization`,
`StudentSpecialization`, `Lecturer` (as a table).

Six are deferrable without breaking a rule. `Prerequisite` is not:

- `course-registrations.service.ts:31-50` validates semester registration approval, course
  unit existence, and duplicates — **not prerequisites**, because there is nowhere to
  store them.
- Phase 1's "replacement versus equivalence confusion" and "curriculum drift" failure modes
  depend on these objects existing before students accumulate history, not after.

`Specialization`/`StudentSpecialization` are also load-bearing for requirement counting if
the institution ever offers majors/tracks; `curriculum_requirements` has a specialization
column, so the schema anticipates them without the parent objects.

### G5 — Contract surface is thinner than the baseline (Medium) — **RESOLVED**

> Fixed: the baseline surface now exists.
>
> | Contract | Before | Now |
> | --- | --- | --- |
> | Policy | graduation only | `getLatestExamEligibility`, `getCurrentAcademicStanding`, `getLatestProgressEvaluation`, `getLatestGraduationDecision` |
> | Finance | `getStudentBalance` | + `listInvoiceStatuses` (billing status) and `getStudentStatement` (settlement position: billed / paid / outstanding / overdue, with the invoices and settled payments behind each total) |
> | Reporting | no contract | `REPORTING_CONTRACT` — `listStudentReports`, `listIssuedTranscripts` |
>
> Policy and Reporting now provide their contract through a read-only query
> facade (`policy-query.service.ts`, `reporting-query.service.ts`) instead of
> pointing the token at whichever service happened to be biggest; the services
> that *produce* those artifacts keep their write paths. Covered by
> `policy-query.spec.ts`, `student-statement.spec.ts`, and
> `reporting-query.spec.ts`.
>
> Note: `getStudentStatement` deliberately excludes `reversed`/`refunded`/
> `pending` payments from "paid" — money received is only money that settled.

#### Original finding

Phase 1 §"Domain Contracts" says each module should expose a stable contract, with named
examples:

| Spec expectation | Contract today |
| --- | --- |
| Academic Lifecycle: enrollment + registration state | ✅ 4 methods |
| Curriculum: requirements under a version | ✅ 3 methods (units only; no requirement counting) |
| Teaching: offering → unit → semester | ✅ 3 methods |
| Assessment: approved outcomes per attempt | ✅ 2 methods |
| Finance: billing status / settlement position | ✅ `getStudentBalance` only — no invoice status, no allocation view |
| Policy: eligibility, standing, progression, graduation | ⚠️ **graduation only** |
| Reporting: generated views and documents | ⚠️ **no contract at all** |

`policy.contract.ts` exposes one method. Reporting exposes nothing, which is defensible
(nothing consumes Reporting) but leaves the baseline's stated surface unmet.

### G6 — Applicant→student conversion is not atomic (Medium, known) — **RESOLVED**

> Fixed: `ConvertApplicantToStudentAction.execute()` now runs the whole
> conversion in one transaction, and `IdentityContract.createStudentFromConversion(input, tx?)`
> accepts the caller's transaction, so the Student insert is no longer its own
> commit. The conversion row, the applicant status flip, and the audit row join
> the same unit of work. A unique-constraint conflict (`23505`) from a
> concurrent attempt now surfaces as `ConflictException` *after* that attempt's
> student insert has rolled back — no orphan, and the retry takes the idempotent
> path. Covered by `convert-applicant-to-student.action.spec.ts` (including the
> rollback and blocking-document cases).

#### Original finding

Phase 0 requires idempotent conversion so one accepted application cannot produce two
students. Student creation commits in Identity, then Admissions writes the conversion
record. A crash in between leaves an orphan student invisible to the idempotency check.
Already tracked in `README.md` and `AGENTS.md`; repeated here because it is the only
finding that can produce duplicate institutional identity records.

### G7 — Registration and attempt uniqueness rely on application checks only (Medium) — **RESOLVED**

> Fixed: three unique indexes now carry the rules the guards could only check
> sequentially — `course_registrations (semester_registration_id, course_unit_id)`,
> `course_attempts (student_id, course_unit_id, attempt_number)`, and
> `course_attempts (course_registration_id)`. `register()` catches `23505` and
> reports it as the same `ConflictException` a sequential duplicate gets, so a
> lost race is a clean 409 with the half-written registration rolled back rather
> than a 500 or a corrupted attempt history. Verified against the live database
> (no pre-existing duplicates) and covered by `registration-uniqueness.spec.ts`.

#### Original finding

Both guards are read-then-write:

- `course_registrations` (`teaching.schema.ts:110-133`): index on
  `(student_id, semester_registration_id)`, **no unique constraint** on
  `(semester_registration_id, course_unit_id)`, which is the duplicate the service checks.
- `course_attempts` (`teaching.schema.ts:137-161`): `attemptNumber` computed as
  `max + 1` (`course-registrations.service.ts:68-71`), **no unique constraint** on
  `(student_id, course_unit_id, attempt_number)` and no unique on `course_registration_id`.

Two concurrent registrations for the same course can therefore both pass the guard and
create two attempts numbered identically. For attempt history — phase 1's "attempts are
historical academic truth" — duplicated attempt numbers are corruption, not a nuisance.

Contrast: `results.courseAttemptId` **is** unique (`.unique()`), so the one-result-per-attempt
rule survives concurrency. The pattern exists; it was just not applied here.

### G8 — Derived records keep only prose explanations (Low) — **RESOLVED**

> Fixed: `exam_eligibility`, `progress_evaluations`, `academic_standing`, and
> `graduation_decisions` all carry `derivation_context` (jsonb), written at
> evaluation time with the source values actually read, the threshold or rule
> applied, and the outcome. Concretely: the finance balance and clearance
> threshold; each attempt's grade and status with the "two failures triggers a
> repeat" rule; the prior standing history with the escalation rule applied; and
> the graduation clearance test with the values it saw. Prose reasons are kept —
> they are what a human reads first — but they no longer stand alone.
> `transcripts.content_snapshot` remains the model. Covered by
> `derivation-context.spec.ts`.

#### Original finding

Phase 1 warns that stored derived objects must preserve generation logic. Today:

- `exam_eligibility`: `evaluationReason` (string), rule id, override reason — no input snapshot.
- `progress_evaluations`: `resultSummary` (string).
- `academic_standing`: `evaluationReference` → progress evaluation.
- `graduation_decisions`: `decisionReason` (string), `classificationReference` (string).
- `transcripts`: `contentSnapshot` (`jsonb`) ✅ — the good pattern.

Policy decisions are reproducible only by re-running evaluation against data that may have
changed. Acceptable for now; becomes a problem once a graduation decision is disputed years
later.

### G9 — Document foundation is metadata-only (Low, known) — **RESOLVED**

> Fixed: `src/platform/documents/` builds a **data-driven** document foundation,
> not a list of hard-coded document types. Five tables —
> `document_equivalence_groups` (UACE/A-level, UCE/O-level, and international
> equivalents are rows, not code), `document_types`, `document_requirements`,
> `documents`, `document_waivers` — with requirement scoping on independent
> nullable dimensions (cycle, program, applicant category), so one rule can
> apply to all programs while another narrows to a single cycle, and national
> and international applicants are covered without a second code path.
> Requirements can block a decision or a conversion (`blocks_decision`,
> `blocks_conversion`), both defaulting to `false`. Uploads are checksum-verified
> on download, storage sits behind `DocumentStorage` (local driver today), and
> upload/verify/reject/waive/catalogue changes all emit audit rows. The starter
> catalogue (8 equivalence groups, 18 document types) is seeded **as editable
> data**; requirement rows are deliberately not seeded, because which documents
> a school demands is an institutional decision, not a fixture.
>
> The legacy `application_documents` table was dropped — it had no write path
> and zero rows.
>
> Still open under this heading: **notifications**. There is no delivery log and
> nothing notifies an applicant that a document was rejected; that remains a
> platform gap, recorded in `AGENTS.md`.

#### Original finding

`application_documents` stores metadata. There is no upload, verification, storage-backend,
or retrieval service, and no notification/delivery module. Phase 1 §4 calls document
handling a platform concern; today it is a table.

### G10 — Status vocabularies are inconsistently validated (Low) — **RESOLVED**

> Fixed: `src/platform/common/vocabularies.ts` holds the closed vocabularies
> (`STAFF_ASSIGNMENT_TYPES`, `SCOPE_TYPES`, `AWARD_TYPES`, `STUDY_LEVELS`,
> `ENTRY_MODES`, `COURSE_LEVELS`, `FEE_CATEGORIES`) and the DTOs that had none
> now validate against them: `AssignStaffPositionDto.assignmentType`/`scopeType`,
> `CreateProgramDto.awardType`/`studyLevel`/`entryMode`,
> `CreateCourseUnitDto.courseLevel`, `CreateFeeTypeDto.feeCategory`/`studyLevel`.
> `"HOD"`, `"hod "`, and `"Head of Department"` are now rejected at the boundary
> instead of persisting as three positions. Covered by `vocabularies.spec.ts`.
>
> Deliberately left free-text: fields whose meaning is genuinely open (notes,
> reasons, references). Constraining those would be cargo-cult validation.

#### Original finding

29 status-like string DTO fields; 17 use `@IsIn`, 15 do not — including
`StaffAssignmentDto.assignmentType` and `scopeType`, which are controlled vocabularies
(`hod|dean|coordinator|lecturer|registrar`). `"HOD"`, `"hod "`, and `"Head of Department"`
all persist. Phase 1's vocabulary discipline ("controlled set of allowable values") is
enforced ad hoc.

### G11 — Tests cover the platform, not the academic guards (Low) — **RESOLVED**

> Fixed: every guard the finding named as untested now has a spec, and each one
> asserts the *refusal* first — a guard that only has a happy-path test is not
> a tested guard.
>
> | Guard | Spec | Tests |
> | --- | --- | --- |
> | Mark entry/moderation/lock, component maximum, wrong-offering mark | `assessment/mark-guards.spec.ts` | 6 |
> | Result approval (one per attempt, no marks), publication requires approval, attempt outcome hand-off | `assessment/results-outcome.spec.ts` | 6 |
> | Semester registration (one active, ownership, concurrent duplicate, approval decision) | `academic-lifecycle/enrollment-guards.spec.ts` | 5 |
> | Course registration approval chain | `teaching/registration-approval.spec.ts` | 3 |
> | Course registration uniqueness under concurrency | `teaching/registration-uniqueness.spec.ts` | 2 |
> | Prerequisite enforcement at registration | `teaching/prerequisite-enforcement.spec.ts` | 5 |
> | Prerequisite catalogue (self-reference, duplicate pair, audit) | `curriculum/prerequisites.service.spec.ts` | 7 |
> | Invoice generation (unapproved registration, foreign student, missing fee structure, totals, audit-in-transaction) | `finance/actions/generate-semester-invoice.action.spec.ts` | 7 |
> | Transcript issue/revoke (graduation gate, finance gate, revocation keeps the row) | `reporting/transcript-guards.spec.ts` | 5 |
> | Derivation context for every policy evaluation | `policy/derivation-context.spec.ts` | 4 |
> | Contract facades (policy, finance settlement, reporting) | `policy-query.spec.ts`, `student-statement.spec.ts`, `reporting-query.spec.ts` | 13 |
> | Shared approval pattern, including the pending-index race | `platform/approval/approval.service.spec.ts` | 6 |
> | Controlled vocabularies at the DTO boundary | `platform/common/vocabularies.spec.ts` | 8 |
> | Conversion atomicity and rollback | `admissions/actions/convert-applicant-to-student.action.spec.ts` | 5 |
>
> One real defect surfaced by writing these: `createSemesterRegistration()`
> relied on a read-then-write duplicate check with no database constraint
> behind it, so two concurrent requests could both succeed. It now has a
> partial unique index (`semester_registrations (student_id, semester_id,
> program_enrollment_id) WHERE deleted_at IS NULL`) and maps `23505` to a
> `ConflictException`, matching the course-registration treatment in G7.
>
> #### Original finding

6 spec files, 31 tests, against 32 services. Covered: token rotation, conversion
idempotency, payment allocation, env validation, numbering, audit enrichment.

Not covered by any spec: result approval/publication guards, mark moderation/lock,
enrollment one-current guard, semester/course registration approval chains, invoice
generation, exam eligibility/graduation rules, transcript issue/revoke.

`AGENTS.md` asks for unit tests "that protect money, results, and identity". Results are
untested; identity has one conversion spec.

### G12 — Timetable conflicts are venue-only (Low) — **RESOLVED**

> Fixed: `TimetableSlotsService.create()` now blocks both conflict kinds. The
> venue block remains, and a new lecturer block reads the offering's active
> `teaching_assignments` — every instructor, not just the lead — and rejects a
> slot that overlaps any of their other active slots on the same day. Both
> comparisons run through a minutes-since-midnight helper, because the `time`
> column returns `HH:MM:SS` while a DTO carries `HH:MM`; string comparison
> treated `09:00` and `09:00:00` as different instants and let genuine overlaps
> through. The venue check also collapsed from two queries to one. Covered by
> `timetable-conflicts.spec.ts` (including the back-to-back case, which must
> still be allowed).
>
> #### Original finding

`course-offerings.service.ts:116-141` detects overlapping bookings for a venue on a day.
No lecturer-level conflict check, so a staff member can be scheduled in two rooms at once.
Phase 4 scope, recorded here because delivery context is a phase-1 domain responsibility.

---

## 4. What the audit confirms is compliant

| Phase-1 rule | Result |
| --- | --- |
| One owning domain per object | ✅ 45/45 assigned; 39 built (6 deliberately deferred) |
| No domain imports another's Drizzle tables | ✅ zero cross-domain `schema/` imports |
| Dependency direction | ✅ all 12 module edges within the matrix |
| Reporting does not write back into source domains | ✅ writes only `transcripts`, `reports` |
| UUID primary keys | ✅ 63 of 65 tables use `uuid` + `gen_random_uuid()`; the two counter tables are the documented exception |
| PostgreSQL-only target | ✅ documented and implemented (`jsonb`, `gen_random_uuid()`, triggers) |
| Numbering foundation | ✅ 7 formats, atomic `ON CONFLICT` counter, no ad-hoc refs |
| Audit append-only | ✅ DB triggers reject UPDATE/DELETE/TRUNCATE; verified in e2e |
| High-trust records never deleted | ✅ `results`, `invoices`, `payments`, audit rows have no `deletedAt` |
| One current program enrollment | ✅ `enrollments.service.ts:64-76` |
| One result per attempt | ✅ DB unique + service guard |
| One active semester registration per enrollment | ✅ partial unique index + service guard |
| One active course registration per unit per semester | ✅ unique index + service guard |
| A timetable slot has both a venue and its lecturers free | ✅ venue + lecturer conflict checks |
| Raw marks vs published results separated | ✅ `marks` / `results` distinct; publication guard |
| Modular monolith | ✅ single deployable, one database |
| Naming conventions | ✅ plural snake_case, `id`, `<table>_<column>_unique`, `<table>_<purpose>_idx` |
| Permission checks on staff routes | ✅ every staff route decorated; only portal + auth routes public |

---

## 5. Recommended remediation order

This is the order the audit proposed, and the order the work was done in. It is kept
as written so the reasoning is still visible; every item is now closed.

1. **G1 + G3 together** — introduce the audit entries and the approval columns in one pass,
   so the four approval flows converge instead of being patched separately. Cheapest
   immediate step: emit audit rows from the three domains that currently emit none
   (`policy`, `teaching`, `academic-lifecycle`).
2. **G2** — inject `IDENTITY_CONTRACT` into Academic Lifecycle, Curriculum, and Finance; add
   existence checks to `department_id`, `student_id`, `program_enrollment_id` writes.
   This is the finding most likely to hide a real data defect.
3. **G7** — add unique constraints for `(semester_registration_id, course_unit_id)` and
   `(student_id, course_unit_id, attempt_number)`; keep the service guards as friendly
   errors. Then G6 (conversion transaction) as the follow-up.
4. **G4** — decide explicitly: either build `Prerequisite` (+ enforcement in registration)
   before the first real intake, or record the deferral as an accepted institutional risk.
5. **G5, G8, G10, G11** — contract completion, structured decision snapshots, `@IsIn` on
   the remaining vocabularies, and specs for the results/enrollment/policy guards.
6. **G9, G12** — phase-0/phase-4 work; keep on the roadmap, not blocking phase 1.

---

## 6. Deliberately out of scope

- Phase-4 delivery completeness (timetable optimisation, offering capacity rules) beyond G12.
- Phase-5–8 workflow depth (correction workflows, moderation committees, transcript templates).
- Phase-9 operational concerns (CI, backups, Redis provisioning).
