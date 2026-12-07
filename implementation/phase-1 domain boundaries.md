# Phase 1: Domain Boundaries

## Purpose
This phase defines the architectural boundaries of the entire academic management platform before any database schema, service layer, API design, or UI implementation begins.

If this phase is weak, later phases will become tightly coupled, difficult to test, and expensive to change. If this phase is correct, the rest of the implementation can evolve in a controlled and predictable way.

This phase must now be read together with Phase 0. Phase 0 defines how a non-student enters the institution and becomes eligible for conversion into a student. Phase 1 defines the full domain architecture of the platform after that pre-academic foundation is acknowledged.

The objective is to answer four foundational questions:

1. What are the major domains of the system?
2. Which objects belong to each domain?
3. Which objects are authoritative records and which are derived outcomes?
4. How are domains allowed to depend on each other?

This document should be treated as an architectural baseline. Later phases should refine it, but not casually violate it.

## Relationship To Phase 0
Phase 0 is the predecessor to this phase and establishes the pre-academic foundation:

- applicant intake
- admissions workflow
- user and access foundation
- document handling strategy
- applicant-to-student conversion

Phase 1 should therefore not be interpreted as saying the institutional lifecycle begins at `Student`.

The correct high-level lifecycle is:

1. `Applicant`
2. `Application`
3. `AdmissionDecision`
4. `AdmissionOffer`
5. `OfferAcceptance`
6. `Student`
7. `ProgramEnrollment`
8. `SemesterRegistration`

This matters because the domain map in this phase is focused on the academic management platform, but the platform itself still depends on pre-academic and cross-cutting capabilities defined earlier.

## Phase Outcomes
At the end of Phase 1, the project should have:

- a domain map for the full system
- a clean ownership assignment for all objects
- a classification of objects by implementation importance
- dependency rules between modules
- persistence guidance for what should be stored versus computed
- architectural constraints that prevent the system from collapsing into one monolithic data model

## Core Architectural Principles

### 1. Model the institution as domains, not as one giant schema
The system covers admissions-era records, curriculum, teaching, assessment, finance, progression, graduation, and official outputs. Those concerns change at different rates and are owned by different business processes. They must not be modeled as one flat unit.

### 2. Keep the source of truth explicit
Every important decision in the system should be traceable to authoritative records.

Examples:

- graduation should be traceable to curriculum completion, results, and finance/policy checks
- transcript data should come from attempts, marks, and results
- exam eligibility should come from policy evaluation against registration, finance, and academic records

### 3. Separate master data from transactional data
Master data changes slowly and defines the environment of the institution.

Examples:

- `Department`
- `Program`
- `CourseUnit`
- `CurriculumVersion`
- `FeeType`

Transactional data records real activity over time.

Examples:

- `SemesterRegistration`
- `CourseRegistration`
- `CourseAttempt`
- `Invoice`
- `Payment`
- `Mark`

This distinction matters because master data is versioned and governed, while transactional data is auditable and historically preserved.

### 4. Version what changes over time
Do not overwrite academic rules or financial structures when they change. Preserve old versions and assign students or transactions to the correct version at the correct time.

Critical examples:

- `CurriculumVersion`
- `StudentCurriculumAssignment`
- `GradingRule`
- `FeeStructure`

### 5. Derived outputs must not become hidden primary records
Some objects may need persistence for audit, issuance, or workflow reasons, but they still should not become the primary truth if they can be reproduced from more granular records.

Examples:

- `Transcript`
- `Report`
- `ExamEligibility`
- `AcademicStanding`
- `ProgressEvaluation`
- `GraduationDecision`

## Recommended Domain Map
The system should be divided into the following modules.

### 1. Identity and Institutional Structure
This domain defines the people and organizational units that anchor the institution.

Primary responsibility:

- who the actors are
- which department or organizational structure they belong to

Objects:

- `Student`
- `Department`
- `Lecturer` (represented through `StaffProfile` + `StaffAssignment`; no separate table)

Important note:
This domain does not replace the pre-academic identity objects from Phase 0 such as `Applicant`, `User`, or `StaffProfile`. It begins at the academic identity boundary.

### 2. Academic Lifecycle
This domain defines academic periods, program attachment, and the student's formal progression through the institution.

Primary responsibility:

- when a student belongs to a program
- when a student is active in a semester
- the academic timeline in which other actions occur

Objects:

- `Program`
- `AcademicYear`
- `Semester`
- `ProgramEnrollment`
- `SemesterRegistration`

### 3. Curriculum and Specialization
This domain defines what a student is expected to study under a particular version of academic rules.

Primary responsibility:

- academic requirements
- course relationships
- curriculum version control
- majors, minors, and tracks

Objects:

- `Curriculum`
- `CurriculumVersion`
- `StudentCurriculumAssignment`
- `CurriculumTransition`
- `CourseUnit`
- `Prerequisite`
- `CourseUnitReplacement`
- `CourseUnitEquivalence`
- `RequirementCategory`
- `CurriculumRequirement`
- `CurriculumRequirementUnit`
- `Specialization`
- `StudentSpecialization`

### 4. Teaching and Delivery
This domain defines how course units are delivered in a specific semester.

Primary responsibility:

- the actual offering of a course
- lecturer assignment
- space and scheduling

Objects:

- `CourseRegistration`
- `CourseAttempt`
- `CourseOffering`
- `TeachingAssignment`
- `Venue`
- `TimetableSlot`

### 5. Assessment and Results
This domain defines how a student's academic performance is captured and finalized.

Primary responsibility:

- assessment structure
- mark capture
- result computation and publication
- attempt history

Objects:

- `AssessmentComponent`
- `Mark`
- `Result`
- `GradingRule`

Note:
`CourseRegistration` and `CourseAttempt` sit operationally close to semester workflow and
are consumed by assessment, but they are owned by Teaching and Delivery — see the ownership
note after the object table. Assessment reads them through the Teaching contract.

### 6. Finance and Billing
This domain defines institutional charges, billing, payment, and settlement.

Primary responsibility:

- what the student is charged
- when charges are raised
- how payments are recorded and allocated

Objects:

- `FeeType`
- `FeeStructure`
- `ChargeRule`
- `Invoice`
- `InvoiceItem`
- `Payment`
- `PaymentAllocation`

### 7. Policy and Governance
This domain applies institutional rules to source records in order to produce control decisions.

Primary responsibility:

- eligibility decisions
- standing and progress evaluation
- graduation decision workflow

Objects:

- `ExamAccessRule`
- `ExamEligibility`
- `AcademicStanding`
- `ProgressEvaluation`
- `GraduationDecision`

### 8. Reporting and Official Outputs
This domain produces official and operational outputs for internal and external use.

Primary responsibility:

- transcript generation
- institutional reports
- printable and issued outputs

Objects:

- `Transcript`
- `Report`

## Cross-Cutting Foundations
The following capabilities are intentionally treated as architectural foundations that cut across the domain map rather than belonging to one academic module.

These were surfaced more explicitly in Phase 0 and must be preserved in every later phase.

### 1. User and Access Control Foundation
This includes:

- `User`
- `Role`
- `Permission`
- `StaffProfile`

These are not optional implementation details. They are platform-level concerns required for secure admissions, registration, finance, results, and reporting workflows.

Architectural rule:
Domain entities such as `Student` and `Lecturer` must not be treated as the only login identities in the system.

### 2. Workflow and Approval Foundation
The system should establish a consistent approval pattern for institutional actions such as:

- admissions decisions
- semester registration approval
- result publication
- graduation approval
- transcript issuance

Architectural rule:
Do not implement incompatible workflow logic independently in every module without a common pattern.

### 3. Audit and Activity Foundation
Audit fields are necessary, but not sufficient.

The platform should also support traceable activity history for high-risk actions involving:

- admissions outcomes
- academic status changes
- result publication
- finance posting and reversal
- graduation decisions

Architectural rule:
Every sensitive workflow should be explainable in terms of actor, action, time, and target record.

### 4. Document and Attachment Foundation
Documents may originate in admissions but continue to matter later for:

- supporting academic exceptions
- finance evidence
- graduation approval
- transcript issuance

Architectural rule:
Document storage and metadata should be handled as a platform concern, not ad hoc inside each domain.

### 5. Numbering and Reference Generation Foundation
UUIDs are the technical identifiers, but the institution also needs business identifiers such as:

- applicant number
- student number
- invoice number
- receipt number
- transcript number

Architectural rule:
Reference generation should follow a controlled policy and should not be treated as a random local implementation detail.

## Full Object Classification
This section classifies all objects into implementation priority groups. This classification is not only conceptual; it should shape migration order, schema rollout, service design, and delivery planning.

Important scope note:
This classification applies to the 45-object academic management model already identified. It does not include the Phase 0 admissions and platform-foundation objects, which should be treated as predecessor architecture rather than omitted concerns.

## A. Must-Have Core Objects
These should be implemented first because they form the minimum durable institutional backbone.

- `Student`
- `Department`
- `Program`
- `AcademicYear`
- `Semester`
- `Curriculum`
- `CurriculumVersion`
- `StudentCurriculumAssignment`
- `CourseUnit`
- `RequirementCategory`
- `CurriculumRequirement`
- `CurriculumRequirementUnit`
- `ProgramEnrollment`
- `SemesterRegistration`
- `CourseRegistration`
- `CourseAttempt`
- `CourseOffering`
- `AssessmentComponent`
- `Mark`
- `Result`
- `FeeType`
- `FeeStructure`
- `Invoice`
- `InvoiceItem`
- `Payment`

Why they are core:

- they define who studies, what they study, when they study, how they are assessed, and what they owe
- they form the base record set from which almost all reports and policy decisions can be derived
- without them, the platform cannot execute its primary institutional workflows

## B. Secondary Support Objects
These add realism, flexibility, and production completeness, but can be introduced after the core ledger is stable.

- `CurriculumTransition`
- `Prerequisite`
- `CourseUnitReplacement`
- `CourseUnitEquivalence`
- `Specialization`
- `StudentSpecialization`
- `Lecturer`
- `TeachingAssignment`
- `Venue`
- `TimetableSlot`
- `GradingRule`
- `ChargeRule`
- `PaymentAllocation`
- `ExamAccessRule`

Why they are support objects:

- they refine institutional logic rather than define the minimum system backbone
- some are policy amplifiers and relationship tables rather than first-order institutional records
- the system can be bootstrapped with simplified behavior before these become fully mature

## C. Derived, Evaluated, or Output Objects
These are outcomes generated from primary records. They may still be stored for workflow, audit, issuance, or performance reasons.

- `ExamEligibility`
- `AcademicStanding`
- `ProgressEvaluation`
- `GraduationDecision`
- `Transcript`
- `Report`

Why they are derived:

- they are produced by evaluating or presenting other records
- they should be explainable from source data
- storing them without preserving generation logic creates long-term inconsistency risk

## Persistence Guidance
Not every object has the same persistence requirement. Use the following categories.

### Persistent Authoritative Tables
These should exist as durable system-of-record tables.

Examples:

- `Student`
- `Program`
- `CourseUnit`
- `CurriculumVersion`
- `ProgramEnrollment`
- `SemesterRegistration`
- `CourseRegistration`
- `CourseAttempt`
- `Invoice`
- `Payment`
- `Mark`
- `Result`

### Persistent Relationship or Rule Tables
These should also be stored, but their purpose is to define structure, mapping, or rule metadata.

Examples:

- `Prerequisite`
- `CourseUnitReplacement`
- `CourseUnitEquivalence`
- `CurriculumRequirementUnit`
- `TeachingAssignment`
- `ChargeRule`
- `ExamAccessRule`

### Computed-Then-Stored Snapshots
These should only be stored if there is a clear operational need such as approval, issuance, audit, or historical trace.

Examples:

- `ExamEligibility`
- `AcademicStanding`
- `ProgressEvaluation`
- `GraduationDecision`
- `Transcript`
- some `Report` outputs

### Purely Generated Outputs
Some reports may not need a dedicated table and can be generated on demand from source records.

Use this approach when:

- the report is operational rather than official
- there is no approval workflow
- there is no legal or institutional need to preserve an issued copy

## Domain Ownership by Object
Each object should have one primary owning domain. Other domains may reference it, but they should not redefine its meaning.

| Object | Owning Domain | Implementation Type |
| --- | --- | --- |
| `Student` | Identity and Institutional Structure | Core authoritative |
| `Department` | Identity and Institutional Structure | Core authoritative — the table and its service live in Identity; Academic Lifecycle only references `department_id` |
| `Lecturer` | Identity and Institutional Structure | Support authoritative — represented by `StaffProfile` + `StaffAssignment` (`assignmentType = lecturer`), not a separate table |
| `Program` | Academic Lifecycle | Core authoritative |
| `AcademicYear` | Academic Lifecycle | Core authoritative |
| `Semester` | Academic Lifecycle | Core authoritative |
| `Curriculum` | Curriculum and Specialization | Core authoritative |
| `CurriculumVersion` | Curriculum and Specialization | Core authoritative |
| `StudentCurriculumAssignment` | Curriculum and Specialization | Core authoritative |
| `CurriculumTransition` | Curriculum and Specialization | Support authoritative |
| `CourseUnit` | Curriculum and Specialization | Core authoritative |
| `Prerequisite` | Curriculum and Specialization | Support rule/relationship |
| `CourseUnitReplacement` | Curriculum and Specialization | Support rule/relationship |
| `CourseUnitEquivalence` | Curriculum and Specialization | Support rule/relationship |
| `RequirementCategory` | Curriculum and Specialization | Core authoritative |
| `CurriculumRequirement` | Curriculum and Specialization | Core authoritative |
| `CurriculumRequirementUnit` | Curriculum and Specialization | Core authoritative |
| `Specialization` | Curriculum and Specialization | Support authoritative |
| `StudentSpecialization` | Curriculum and Specialization | Support authoritative |
| `ProgramEnrollment` | Academic Lifecycle | Core transactional |
| `SemesterRegistration` | Academic Lifecycle | Core transactional |
| `CourseRegistration` | Teaching and Delivery (see note) | Core transactional |
| `CourseAttempt` | Teaching and Delivery (see note) | Core transactional |
| `CourseOffering` | Teaching and Delivery | Core transactional |
| `TeachingAssignment` | Teaching and Delivery | Support relationship |
| `Venue` | Teaching and Delivery | Support authoritative |
| `TimetableSlot` | Teaching and Delivery | Support transactional |
| `AssessmentComponent` | Assessment and Results | Core authoritative |
| `Mark` | Assessment and Results | Core transactional |
| `Result` | Assessment and Results | Core transactional |
| `GradingRule` | Assessment and Results | Support rule |
| `FeeType` | Finance and Billing | Core authoritative |
| `FeeStructure` | Finance and Billing | Core authoritative |
| `ChargeRule` | Finance and Billing | Support rule |
| `Invoice` | Finance and Billing | Core transactional |
| `InvoiceItem` | Finance and Billing | Core transactional |
| `Payment` | Finance and Billing | Core transactional |
| `PaymentAllocation` | Finance and Billing | Support transactional |
| `ExamAccessRule` | Policy and Governance | Support rule |
| `ExamEligibility` | Policy and Governance | Derived/evaluated |
| `AcademicStanding` | Policy and Governance | Derived/evaluated |
| `ProgressEvaluation` | Policy and Governance | Derived/evaluated |
| `GraduationDecision` | Policy and Governance | Derived/evaluated |
| `Transcript` | Reporting and Official Outputs | Derived/output |
| `Report` | Reporting and Official Outputs | Derived/output |

### Note on CourseRegistration and CourseAttempt ownership
This table originally assigned `CourseRegistration` to Academic Lifecycle and listed
`CourseAttempt` under Assessment without assigning an owner. Both live in the Teaching
and Delivery domain in the implementation, because they depend structurally on
`CourseUnit` (Curriculum) and `CourseOffering` (Teaching) — placing them in Academic
Lifecycle would create a reverse dependency the matrix below forbids. Write-authority
intent is unchanged; only the physical module location differs. See the comment above
`courseRegistrations` in `teaching.schema.ts`.

### Implementation status of the object set
The codebase implements 38 of the 45 objects above. The remainder are deliberately
deferred, not forgotten:

- **Not yet built:** `CurriculumTransition`, `Prerequisite`, `CourseUnitReplacement`,
  `CourseUnitEquivalence`, `Specialization`, `StudentSpecialization`, `Lecturer` (as a table).
- The implementation roadmap defers curriculum transitions, specializations, and
  exemptions/waivers as optional scope for the core releases.
- `CourseAttempt` and `CourseRegistration` are built, but in Teaching and Delivery.

Treat this list as the delta between the architecture baseline and the current schema.
`../AGENTS.md` records the decisions behind it ("Decisions recorded in the phase docs")
and what is still unfinished ("Known divergences (open)").

## Cross-Domain Dependency Rules
These rules are critical. They protect the system from accidental coupling and uncontrolled side effects.

### Allowed Direction of Dependency
The recommended dependency direction is:

1. Identity and Institutional Structure
2. Academic Lifecycle
3. Curriculum and Specialization
4. Teaching and Delivery
5. Assessment and Results
6. Finance and Billing
7. Policy and Governance
8. Reporting and Official Outputs

This does not mean each module depends on the next. It means dependencies should generally flow downward or laterally toward foundational records, not upward into consumer modules.

### Practical Dependency Matrix

- Identity should depend on no business module.
- Academic Lifecycle may depend on Identity.
- Curriculum may depend on Academic Lifecycle and Identity for ownership references, but not on Finance or Reporting.
- Teaching may depend on Academic Lifecycle, Curriculum, and Identity.
- Assessment may depend on Academic Lifecycle, Curriculum, Teaching, and Identity.
- Finance may depend on Academic Lifecycle and Identity. It reads approved
  course registrations and their credits through the Teaching contract for
  credit-based billing.
- Policy may read from Curriculum, Assessment, Finance, Academic Lifecycle, and Identity.
- Reporting may read from all relevant authoritative domains, but should not push business changes back into them.

### Disallowed Patterns
Avoid these patterns from the beginning:

- Finance directly changing assessment records
- Reporting becoming the only place where some official values exist
- Policy rules being hardcoded into registration or results tables
- Curriculum logic depending on reporting formats
- Transcript data being manually edited to correct source record problems
- Multiple domains owning the same business meaning

## Domain Contracts
Each module should expose a stable contract to the rest of the system.

Examples:

- Academic Lifecycle should expose whether a student is enrolled and registered in a semester.
- Curriculum should expose what requirements apply to a student under a specific version.
- Teaching should expose which offering delivered which course unit in which semester.
- Assessment should expose final approved outcomes for each attempt.
- Finance should expose billing status and settlement position.
- Policy should expose evaluated eligibility, standing, progression, and graduation outcomes.
- Reporting should expose generated views and official documents.

The purpose of these contracts is to reduce direct table-level coupling in later implementation.

## Recommended Data Ownership Rules

### Identity and Institutional Structure
This domain owns person and organizational identity. Other domains may reference students, lecturers, and departments, but should not redefine those records.

### Academic Lifecycle
This domain owns period-based student attachment to the institution.

It should answer:

- which program the student belongs to
- whether the student is active
- which semester the student is registered in

### Curriculum and Specialization
This domain owns academic obligation.

It should answer:

- what the student is expected to complete
- what rules apply to that student
- what substitutions or equivalences are accepted

### Teaching and Delivery
This domain owns the real scheduled delivery context.

It should answer:

- which course was offered
- who taught it
- where and when it was delivered

### Assessment and Results
This domain owns academic performance evidence and the approved academic outcome.

It should answer:

- how the student was assessed
- what marks were recorded
- what result was published
- what attempt history exists

### Finance and Billing
This domain owns charge and payment records.

It should answer:

- what the student owes
- what has been paid
- what remains outstanding

### Policy and Governance
This domain owns the logic that interprets source data for control decisions.

It should answer:

- whether the student is eligible for exam access
- whether the student is progressing acceptably
- whether the student qualifies for graduation

### Reporting and Official Outputs
This domain owns presentation and issuance, not institutional truth.

It should answer:

- what an official transcript looks like at issuance time
- what reports management or operations need

## Foundational Implementation Decisions
These decisions should be frozen before Phase 2 begins.

### 1. Use a modular monolith first unless scale clearly requires distributed services
Given the size and maturity of this project, the safest production path is a modular monolith with clean domain separation inside one deployable application and one primary database.

Reasons:

- academic and finance workflows are tightly related
- transactional consistency matters
- premature service decomposition creates operational complexity without immediate benefit
- domain boundaries can still be enforced in code and schema design

### 2. Use UUID as the primary identifier strategy across all tables
All persistent tables should use UUID-based primary keys rather than integer auto-increment IDs.

This decision should be treated as global and non-optional unless a later technical constraint forces a carefully reviewed exception.

Reasons:

- UUIDs are safer for distributed generation and offline-capable workflows
- UUIDs reduce ID predictability in external APIs
- UUIDs simplify future replication, migration, and cross-environment data movement
- UUIDs avoid collision between data imported from multiple sources
- UUIDs align well with long-term modular growth

Implementation guidance:

- every primary table should have a UUID primary key
- foreign keys should reference UUID primary keys consistently
- avoid mixing UUID primary keys with integer surrogate IDs
- if human-readable reference numbers are needed, store them as separate business identifiers rather than replacing UUIDs

Recommended standard:

- use canonical UUID text format consistently at the application boundary
- PostgreSQL native `uuid` is used internally, with `gen_random_uuid()` as the column default
- the only non-UUID keys are dedicated counter rows (`student_number_sequences`, `number_sequences`); they identify a sequence, not an entity

### 3. Target PostgreSQL as the single database engine
The platform targets PostgreSQL exclusively. An earlier draft of this phase called for
SQLite/MySQL/PostgreSQL portability; that constraint was dropped deliberately, because
the implementation depends on properties the other engines do not share:

- native `jsonb` for audit state snapshots and transcript/report content
- `gen_random_uuid()` column defaults
- `ON CONFLICT ... DO UPDATE` for atomic business-identifier allocation
- transactional DDL, so reviewable migrations can be rehearsed and rolled back
- row and statement triggers for invariants such as append-only audit records

Rationale:

- every deployment target (Neon, RDS, Supabase, self-hosted) is managed PostgreSQL
- SQLite cannot provide the concurrency guarantees the numbering and audit designs rely on
- maintaining a lowest-common-denominator schema would tax every domain for no deployment benefit

What is retained from the old portability rules:

- statuses and types remain constrained strings or lookup tables, not native enums (stable vocabularies and readable migrations)
- business logic stays in the application layer; the database enforces structural invariants only
- database-specific behaviour is confined to platform code and explained in the migration that introduces it

### 4. Introduce naming boundaries early
The implementation uses one PostgreSQL schema (`public`) with unprefixed, plural,
snake_case table names:

- `students`, `departments`
- `program_enrollments`, `semester_registrations`
- `curriculum_versions`, `student_curriculum_assignments`
- `course_offerings`, `teaching_assignments`
- `marks`, `results`, `assessment_components`
- `invoices`, `payments`, `payment_allocations`
- `exam_eligibility`, `graduation_decisions`
- `transcripts`, `reports`

Ownership is expressed by the domain folder and the Nest module boundary, not by a
table-name prefix: prefixes add noise to every query and foreign key without
preventing a cross-domain join.

Conventions:

- tables: plural snake_case; columns: snake_case
- UUID primary key column always named `id`
- foreign keys: `<referenced_entity>_id`
- unique constraints: `<table>_<column>_unique` (Drizzle-generated)
- indexes: `<table>_<purpose>_idx`, e.g. `students_origin_idx`
- the architectural boundary is logical first, physical second

### 5. Adopt immutable history for critical academic and financial records
Do not use overwrite-heavy design for:

- curriculum assignment
- attempts
- marks after publication
- invoices
- payments
- graduation outcomes

Corrections should be represented through controlled revisions, status changes, adjustment records, or replacement snapshots.

### 6. Plan auditability from day one
Every critical transactional table should eventually support:

- created timestamp
- updated timestamp
- created by
- updated by
- status
- optional approval metadata where required

### 7. Treat rules as data where possible
Prerequisites, grading rules, charge rules, and access rules should be structured and version-aware. Hardcoding institutional policy directly in controller logic will make long-term maintenance difficult.

### 8. Preserve the applicant-to-student boundary
The academic model must not absorb admissions concerns by treating every applicant as a student too early.

Architectural rule:

- `Applicant` belongs to the pre-academic lifecycle
- `Student` begins after controlled conversion
- `ProgramEnrollment` begins after academic identity exists

This boundary should remain explicit in database design, service design, and workflow design.

## Naming and Documentation Standards
Before implementation starts, standardize:

- singular object names in documentation
- plural table names or singular table names consistently
- UUID primary key format
- foreign key naming pattern
- status field conventions
- date versus datetime conventions
- versioning conventions
- database target and naming constraints

Each later phase should document:

- object purpose
- ownership
- lifecycle
- invariants
- state transitions
- key validations
- failure conditions

## Risk Areas Identified in Phase 1
The following areas require careful treatment in later phases because they often cause design failure:

### Missing pre-academic boundary
If admissions, applicant identity, and conversion rules are not respected, the academic model will become overloaded with pre-student concerns and difficult to govern.

### Weak access-control architecture
If login identity, staff roles, and permissions are added too late, the platform will develop fragile security boundaries and inconsistent approval behavior.

### Inconsistent workflow patterns
If each module invents its own approval logic independently, auditability and maintainability will degrade quickly.

### Curriculum drift
If students are not attached to explicit curriculum versions, the institution will eventually lose confidence in graduation, transcript, and audit accuracy.

### Retake ambiguity
If retakes are modeled only as flags rather than as full attempt history, result computation and transcript clarity will suffer.

### Replacement versus equivalence confusion
These are not always the same business rule. Model them explicitly and document institutional meaning.

### Finance-policy coupling
Eligibility and access decisions may depend on finance, but finance remains the source of financial truth. Governance consumes finance outcomes; it should not mutate them.

### Reporting as correction layer
If transcript or report generation starts compensating for broken source data, the core model becomes unreliable. Fix source records, not only outputs.

## Exit Criteria for Phase 1
Do not proceed to detailed schema implementation until the following are complete:

- Phase 0 pre-academic assumptions are acknowledged and not contradicted
- all 45 objects have a confirmed owning domain
- the core, support, and derived classification is accepted
- dependency rules are documented and agreed
- source-of-truth rules are defined
- UUID-only primary key strategy is accepted
- the PostgreSQL-only target and its consequences are accepted (see §3)
- cross-cutting foundations for access, workflow, audit, and document handling are acknowledged
- the project has selected a modular monolith approach or consciously chosen another architecture
- naming and documentation conventions are set

## Recommended Next Action
After approving this phase, proceed to Phase 2 and define the foundational institutional entities and academic lifecycle records:

- `Student`
- `Department`
- `Program`
- `AcademicYear`
- `Semester`
- `ProgramEnrollment`
- `SemesterRegistration`

Those should form the first stable academic schema backbone for the platform, assuming the Phase 0 admissions and foundation model remains the upstream source of student creation.

