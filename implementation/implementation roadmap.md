# Implementation Roadmap

## Purpose
This roadmap converts the planning documents in the `implementation` folder into an execution sequence.

The phase files define what the system should become. This roadmap defines:

- what should be built first
- what can wait
- what depends on what
- how to move from architecture into delivery without losing control

This roadmap assumes the system will be implemented as a modular monolith with UUID-only identifiers on PostgreSQL (the single target database — see `phase-1 domain boundaries.md` §3).

## Roadmap Principles

### 1. Build foundational truth before derived decisions
Source-of-truth records should exist before:

- policy evaluations
- transcript generation
- institutional reporting

### 2. Build by domain dependency, not by excitement
Some parts of the system are attractive to build early, such as transcript views or graduation checks, but they depend on accurate upstream records. Build the ledger before the output.

### 3. Keep the first release narrow but structurally correct
Do not try to deliver every advanced extension in the first implementation wave.

The first goal is:

- correct identity
- correct curriculum
- correct registration
- correct results
- correct finance

Advanced governance, scheduling complexity, and specialized reporting can come after the backbone is stable.

### 4. Production discipline starts immediately
Phase 9 is not something to postpone to the end. Security, migrations, audit, testing, and environment strategy must be introduced from the start.

## Recommended Delivery Strategy
Use a staged delivery model with milestone-based implementation.

Recommended milestone structure:

1. Platform foundation
2. Admissions and academic foundation
3. Curriculum backbone
4. Registration and assessment backbone
5. Finance backbone
6. Policy and official outputs
7. Hardening and production readiness

This gives you controlled functional growth without losing architectural integrity.

## Phase Dependency Summary

### Foundational Dependencies
- `Phase 0` enables controlled student creation and user/access foundation.
- `Phase 1` defines architectural boundaries and cross-domain ownership.
- `Phase 2b` defines cross-cutting operational architecture.
- `Phase 9` should begin in parallel as a standing implementation discipline.

### Core Domain Dependencies
- `Phase 2` depends on Phase 0 and Phase 1.
- `Phase 3` depends on Phase 2.
- `Phase 4` depends on Phases 2 and 3.
- `Phase 5` depends on Phase 4.
- `Phase 6` depends on Phases 2, 4, and partly 5 depending on charge policy.
- `Phase 7` depends on Phases 3, 5, and 6.
- `Phase 8` depends on nearly all prior business phases.

## Milestone Roadmap

## Milestone 0: Delivery Foundation

### Objective
Establish the engineering and operational base before domain implementation begins.

### Use These Planning Files
- `phase-1 domain boundaries.md`
- `phase-2b cross-cutting architecture.md`
- `phase-9 production hardening.md`

### Deliverables
- repository structure aligned to domain modules
- environment strategy
- migration approach
- authentication and access baseline
- audit/logging baseline
- testing baseline
- secrets/configuration handling

### Must-Have Decisions
- application framework and module layout
- migration tooling
- ORM or data-access strategy
- UUID strategy (PostgreSQL `gen_random_uuid()` default; application-generated where the id is needed before insert)
- production database default
- queue/background job strategy

### Exit Criteria
- project structure exists
- environments are defined
- local development can run consistently
- migrations can be created and applied
- audit/auth baseline is not deferred

## Milestone 1: Admissions and Identity Foundation

### Objective
Build the pre-academic lifecycle and the academic identity entry point.

### Use These Planning Files
- `phase-0 admissions and foundation.md`
- `phase-2 core data model.md`

### Implement First
- user and role foundation
- applicant intake basics
- applicant to student conversion
- student
- department
- program
- academic year
- semester

### Suggested Scope
Keep first delivery focused on:

- creating applicants
- creating students through controlled origin paths
- defining departments and programs
- setting up academic years and semesters

### Optional To Defer
- advanced admissions workflow detail
- transcript request workflow
- scholarship/sponsorship

### Exit Criteria
- a student can be created through approved origin paths
- academic periods exist
- programs and departments exist
- core identity data is stable

## Milestone 2: Enrollment and Curriculum Backbone

### Objective
Attach students to programs and define what they are supposed to study.

### Use These Planning Files
- `phase-2 core data model.md`
- `phase-3 curriculum and versioning.md`

### Implement Next
- program enrollment
- semester registration
- course unit catalog
- curriculum
- curriculum version
- requirement category
- curriculum requirement
- curriculum requirement unit
- student curriculum assignment
- semester placement of course units in each curriculum version
- parent and child course-unit codes for shared delivery

### Suggested Scope
Support:

- one student attached to one active program enrollment
- one current curriculum version assignment
- explicit general/core/elective/cognate structure
- programme setup available to signed-in staff, with no dependency on the HOD position

### Optional To Defer
- advanced specialization handling
- curriculum transition workflow
- exemptions and waivers
- requirement subgroup logic

### Exit Criteria
- the system can state what a student is expected to complete
- curriculum is versioned
- students are explicitly tied to curriculum versions

## Milestone 3: Registration and Delivery Backbone

### Objective
Allow semester activity to occur against the curriculum structure.

### Use These Planning Files
- `phase-4 registration and teaching.md`

### Implement Next
- lecturer
- venue
- course offering
- teaching assignment
- timetable slot
- course registration
- course attempt

### Suggested Scope
Support:

- course offerings per semester
- student course registration
- attempt creation
- first version of repeat/retake distinction
- one scheduled offering per shared class group, using the parent unit
  while preserving each student's programme-specific registration code

### Optional To Defer
- waitlists
- attendance
- complex student grouping
- advanced add/drop history

### Exit Criteria
- a student can register for courses in a semester
- offerings are tied to real semester delivery
- attempts are historically preserved

### Closeout

The staff registration and delivery backbone meets the exit criteria. Staff can
register a student against an approved calendar semester and the study period in
their assigned curriculum, schedule one shared class for linked programme course
codes, and print its timetable and class register. Approved adds and drops use
the shared approval queue. Dropped attempts remain in academic history.

Student self-service and automated add/drop deadlines are registration
follow-ups. Student self-service needs an authenticated account linked to the
student record. Changes to issued invoices belong to Finance. Regular exam
sittings for retakes and separate sittings for missed or special exams belong
to Assessment.

## Milestone 4: Assessment and Results Backbone

### Objective
Capture marks and publish final academic outcomes.

### Use These Planning Files
- `phase-5 assessment and results.md`

### Implement Next
- grading rule
- assessment component
- mark
- result

### Suggested Scope
Support:

- component-based marking
- approved result generation
- result publication
- mark correction audit baseline

### Optional To Defer
- result boards
- structured amendment records
- complex supplementary/deferred workflow
- detailed grade boundary child tables

### Exit Criteria
- marks can be captured against attempts
- final results can be approved and published
- academic outcomes are auditable

## Milestone 5: Finance Backbone

### Objective
Enable charging, invoicing, payment capture, and settlement.

### Use These Planning Files
- `phase-6 finance and billing.md`

### Implement Next
- fee type
- fee structure
- charge rule
- invoice
- invoice item
- payment
- payment allocation

### Suggested Scope
Support:

- semester billing
- manual and rule-driven charges
- partial payments
- outstanding balance calculation

### Optional To Defer
- sponsorship and bursary coverage
- installment plans
- refund workflow
- credit notes/write-offs
- detailed reconciliation tooling

### Exit Criteria
- students can be billed
- payments can be posted
- balances are explainable from source transactions

## Milestone 6: Policy and Governance Layer

### Objective
Turn source records into institutional decisions.

### Use These Planning Files
- `phase-7 policy and graduation.md`

### Implement Next
- exam access rule
- exam eligibility
- progress evaluation
- academic standing
- graduation decision

### Suggested Scope
Support:

- first version of exam eligibility
- first version of progression evaluation
- first version of graduation readiness and decision

### Optional To Defer
- detailed board/senate workflow
- appeals
- structured evaluation evidence
- shared hold model

### Exit Criteria
- the institution can evaluate eligibility and standing from real source records
- graduation logic is not hardcoded in reporting or UI

## Milestone 7: Reporting and Official Outputs

### Objective
Expose trusted outputs after the core system is stable.

### Use These Planning Files
- `phase-8 reporting and transcript.md`

### Implement Next
- report generation metadata
- transcript generation
- transcript issuance policy

### Suggested Scope
Support:

- live transcript preview
- issued transcript snapshot metadata
- a small set of critical operational reports

### Optional To Defer
- template versioning
- transcript request workflow
- external authenticity verification
- scheduled reporting

### Exit Criteria
- outputs are traceable to source data
- transcript issuance is governed
- reports do not become substitute truth

## Milestone 8: Hardening and Rollout

### Objective
Prepare the platform for controlled real-world use.

### Use These Planning Files
- `phase-9 production hardening.md`
- all earlier phases as validation context

### Finalize
- backups and restore drills
- migration rehearsal
- permission review
- observability and alerting
- operational runbooks
- rollout and cutover plan

### Exit Criteria
- go-live path is documented
- rollback or forward-fix strategy is known
- critical workflows are tested
- support and escalation responsibilities are defined

## Recommended Build Order by Data Criticality

### Tier 1: Absolute First Implementation
- access and user foundation
- student/program/semester backbone
- curriculum versioning
- course registration and attempts
- results

### Tier 2: Must Follow Soon After
- invoice and payment backbone
- policy evaluation basics
- official transcript generation

### Tier 3: Controlled Expansion
- advanced admissions workflow
- advanced curriculum exceptions
- advanced finance controls
- decision sessions and appeals
- advanced report governance

## Suggested Release Plan

## Release 1: Internal Academic Foundation
Focus:

- identity
- academic periods
- program enrollment
- curriculum structure
- course registration
- attempt history

Audience:

- internal registrar/admin users only

## Release 2: Assessment and Results
Focus:

- component marking
- grading
- result publication

Audience:

- registrar and academic staff

## Release 3: Finance and Clearance
Focus:

- invoices
- payments
- allocation
- finance-aware restrictions

Audience:

- finance and registrar teams

## Release 4: Policy and Transcript
Focus:

- eligibility
- standing
- graduation decisions
- transcript generation

Audience:

- institution-wide operational users

## Release 5: Advanced Governance and Automation
Focus:

- advanced workflows
- reporting maturity
- reconciliation
- scaling and automation

Audience:

- full institutional production use

## Recommended Implementation Team Focus

### Track A: Platform Foundation
Responsible for:

- auth/access
- migrations
- environments
- audit/logging
- background jobs

### Track B: Academic Core
Responsible for:

- student/program/semester
- curriculum
- registration
- attempts
- results

### Track C: Finance and Governance
Responsible for:

- billing
- payments
- policy evaluation
- transcript/output governance

This split works best if the system remains a modular monolith and ownership boundaries stay explicit.

## Cross-Cutting Checklist For Every Milestone
Before closing any milestone, confirm:

- UUID rules are preserved
- the PostgreSQL target and its documented consequences are respected
- migrations are reviewable
- auditability is present
- permissions are explicit
- source-of-truth boundaries are still respected
- advanced extensions were not prematurely forced into the core model

## What Not To Do

- Do not begin with transcripts or graduation before results and curriculum are stable.
- Do not let finance mutate academic truth directly.
- Do not let reporting become the place where record corrections happen.
- Do not skip audit and migration discipline just because the first release is internal.
- Do not implement every advanced extension before the core flows are working.

## Immediate Next Step
The best immediate move is to start Milestone 0 and Milestone 1 together:

1. establish the platform foundation
2. implement admissions and academic identity foundation

In practical terms, that means the first real schema and code work should center on:

- user/role foundation
- applicant and student creation boundary
- department
- program
- academic year
- semester
- program enrollment

That gives the rest of the roadmap a stable base.
