# Phase 2: Core Data Model

## Purpose
This phase defines the foundational persistent model of the institution. It establishes the minimum entities required to identify students, organize academic structure, attach students to programs, and place those students into academic periods.

This is the first schema phase that should be implemented physically in the database. It must therefore be conservative, stable, and extensible.

This phase must be interpreted as the first academic schema phase, not the first institutional phase overall. Phase 0 defines how a person becomes eligible to enter this model as a `Student`.

The design decisions in this phase directly affect every later module:

- curriculum assignment depends on student and program identity
- course registration depends on semester registration
- assessment depends on a valid academic period and student context
- finance depends on enrollment and semester activity
- policy and reporting depend on the integrity of these records

If Phase 2 is implemented carelessly, later modules will be forced to compensate for missing structure, ambiguous ownership, or weak historical tracking.

## Relationship To Phase 0
Phase 0 defines the pre-academic lifecycle:

- `Applicant`
- `Application`
- `AdmissionDecision`
- `AdmissionOffer`
- `OfferAcceptance`
- user and staff access foundation
- applicant-to-student conversion rules

Phase 2 begins only after that conversion boundary has been crossed.

This means:

- not every applicant is a student
- `Student` should normally come from an approved admissions process
- controlled direct student creation may exist for approved exceptional cases
- admissions concerns should not be retrofitted into `Student` and `ProgramEnrollment`
- academic workflows should assume the person has already become an admitted academic identity

## Phase Scope
This phase covers the following core objects:

- `Student`
- `Department`
- `Program`
- `AcademicYear`
- `Semester`
- `ProgramEnrollment`
- `SemesterRegistration`

These entities form the foundational institutional and academic lifecycle backbone.

Scope boundary:
This phase does not model applications, admission decisions, or offers. Those belong to Phase 0.

## Phase Objectives
At the end of this phase, the system should be able to answer the following reliably:

- who a student is
- which department and program structures exist
- which academic years and semesters are valid
- which program a student is or was enrolled in
- whether a student is active in a given semester
- what the student's current and historical academic registration context is

In addition, this phase should make it clear how academic identity begins:

- which admitted person became a student
- when the student record was created
- how student identity connects to later enrollments

## Architectural Constraints Carried Forward From Phase 1
This phase must comply with the architectural rules already established.

### 1. UUID-only primary keys
All entity tables in this phase must use UUID primary keys.

Rules:

- no integer auto-increment primary keys
- all foreign keys must reference UUID primary keys
- public APIs should expose UUIDs consistently
- if user-facing registration numbers or codes are needed, they must be modeled as separate business identifiers
- dedicated counter rows are the only non-UUID keys; they identify a sequence, not an entity

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively (decision recorded in
`phase-1 domain boundaries.md` §3). This means:

- statuses remain constrained strings, not native enums
- UUIDs come from the `gen_random_uuid()` column default (application code may supply one explicitly where needed)
- defaults, constraints, and timestamps are PostgreSQL-native
- triggers are permitted for structural invariants (append-only audit rows), not for core business behaviour such as enrollment or numbering

### 3. Modular ownership
These entities belong primarily to the Identity and Academic Lifecycle domains. Later modules may reference them, but should not redefine their meaning.

### 4. Student records must have a controlled origin
`Student` should be created through a controlled institutional process.

The normal path is admissions conversion from Phase 0, but the model may also allow approved direct student creation for exceptional institutional scenarios.

This means:

- `Student` is not an applicant placeholder
- `Student` is not a draft pre-admission person
- the academic model should preserve a traceable origin of student creation
- direct creation must be governed, auditable, and not treated as an unrestricted shortcut

## Foundational Data Modeling Principles

### 1. Separate identity from activity
`Student` is not the same thing as `ProgramEnrollment`, and `ProgramEnrollment` is not the same thing as `SemesterRegistration`.

This distinction is critical:

- a student can exist before joining a program
- a student can change program over time
- a student can be enrolled in a program but inactive in a specific semester
- semester registration is period-specific and transactional

This distinction sits on top of an earlier one established in Phase 0:

- an applicant is not the same thing as a student

### 2. Preserve history instead of overwriting state
Do not overwrite historical academic relationships when the student's current situation changes.

Examples:

- when a student changes program, record a new `ProgramEnrollment`
- when a student registers for a new semester, create a new `SemesterRegistration`
- when a student defers, withdraws, or resumes, preserve prior records rather than replacing them

### 3. Use explicit status and lifecycle fields
Do not infer institutional status only from record existence. State transitions should be visible and governable.

Examples:

- student status
- program status
- enrollment status
- semester registration status

### 4. Keep reference codes separate from primary keys
Institutions often need human-readable identifiers such as:

- student number
- department code
- program code
- academic year label
- semester code

These are business identifiers, not database keys. They should be modeled separately with uniqueness rules and validation.

### 5. Model time intentionally
Academic systems are time-sensitive. You must be explicit about:

- effective dates
- start and end dates
- active periods
- closure states
- historical versus current records

This prevents confusion when building progression, registration, and transcript logic later.

## Core Entity Definitions

## 1. Student

### Purpose
Represents the person recognized by the institution as a student record holder.

This object should represent institutional identity for academic processing. It should not be overloaded with temporary enrollment or curriculum state.

It should also not be overloaded with pre-admission application state. Admissions history belongs to Phase 0.

A student may originate either from admissions conversion or from an approved administrative pathway such as migration, partner intake, or exceptional registry action.

### Primary Responsibility
- student identity
- student reference number
- demographic and contact baseline
- institutional record status

### Suggested Core Fields
- `id` UUID primary key
- `origin_type`
- `origin_reference_id`
- `origin_reason`
- `applicant_id` where admissions conversion lineage is stored directly
- `student_number`
- `first_name`
- `middle_name`
- `last_name`
- `preferred_name`
- `gender`
- `date_of_birth`
- `nationality`
- `email`
- `phone`
- `admission_date`
- `status`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Optional Future Fields
These may exist later but should not distract the first schema pass:

- national ID or passport references
- guardian details
- disability support metadata
- photo reference
- emergency contacts
- address records in a separate structure

### Required Business Rules
- `student_number` must be unique within the institution
- every student must have a traceable origin
- student creation should normally be traceable to an upstream admissions conversion event
- if direct student creation is allowed, it must record origin type, origin reason, and responsible actor
- a student record must exist before any enrollment or semester registration is created
- student status must support lifecycle transitions such as active, inactive, suspended, withdrawn, graduated, and archived
- personally sensitive fields should be designed with privacy controls in mind

### Notes
Do not store program membership directly on `Student` as the source of truth. Program attachment belongs to `ProgramEnrollment`.
If the system implements applicant conversion lineage, preserve it explicitly rather than relying only on loose audit text.

Recommended origin policy:

- `admissions_conversion` for the standard path
- `administrative_entry` for controlled manual creation
- `legacy_import` for migration from older systems
- `partner_import` for external institutional intake

The exact set of origin values may vary, but the design should not assume admissions conversion is the only possible path.

## 2. Department

### Purpose
Represents an academic or administrative department responsible for programs, teaching ownership, or institutional organization.

### Primary Responsibility
- organizational grouping
- ownership of academic units and programs
- institutional code reference

### Suggested Core Fields
- `id` UUID primary key
- `code`
- `name`
- `short_name`
- `description`
- `status`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- `code` must be unique
- department names should be unique or constrained by institutional policy
- departments should not be hard deleted if referenced by programs or historical records

### Notes
Departments are relatively stable master data and should be treated as such.

## 3. Program

### Purpose
Represents an academic program offered by the institution.

Examples:

- Bachelor of Science in Computer Science
- Diploma in Nursing
- Master of Education

### Primary Responsibility
- academic offering identity
- departmental ownership
- qualification structure
- lifecycle of the program as an institutional offering

### Suggested Core Fields
- `id` UUID primary key
- `department_id`
- `code`
- `name`
- `award_type`
- `duration_value`
- `duration_unit`
- `status`
- `description`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended Additional Fields
- `study_level`
- `normal_load_policy_reference`
- `minimum_completion_period`
- `maximum_completion_period`

### Required Business Rules
- `department_id` must reference a valid department
- `code` must be unique
- inactive programs must remain referenceable for historical students
- program duration should be modeled as an explicit value + unit pair (`duration_value`, `duration_unit`), not a database interval type

### Notes
Do not store curriculum directly here as the only truth. A program may map to multiple curriculum versions over time.

## 4. AcademicYear

### Purpose
Represents a top-level academic period used to group semesters and institutional operations.

Examples:

- 2025/2026
- 2026/2027

### Primary Responsibility
- academic calendar framing
- parent period for semesters
- operational state for institutional timelines

### Suggested Core Fields
- `id` UUID primary key
- `code`
- `name`
- `start_date`
- `end_date`
- `status`
- `is_current`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- `code` must be unique
- start date must be before end date
- **academic year date ranges must not overlap with other academic years** (strict non-overlap policy — resolved)
- `is_current` must be controlled carefully and should not allow multiple conflicting current years

### Notes
Prefer explicit start and end dates over loose labels only.

## 5. Semester

### Purpose
Represents a sub-period within an academic year in which registration, teaching, assessment, billing, and reporting occur.

### Primary Responsibility
- period-specific academic activity
- registration and operational timeline
- link between year-based and term-based processes

### Suggested Core Fields
- `id` UUID primary key
- `academic_year_id`
- `code`
- `name`
- `sequence_number`
- `start_date`
- `end_date`
- `registration_start_date`
- `registration_end_date`
- `status`
- `is_current`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- `academic_year_id` must reference a valid academic year
- `code` should be unique, either globally or within academic year according to naming policy
- semester dates must fall within the parent academic year's valid range
- **semester date ranges must not overlap with other semesters within the same academic year** (strict non-overlap policy — resolved)
- registration dates must be logically ordered
- the system should be able to distinguish planned, open, closed, and archived semesters

### Notes
Model semester as an explicit object rather than inferring it from dates or labels.

## 6. ProgramEnrollment

### Purpose
Represents a student's formal attachment to a program over a period of time.

This is one of the most important lifecycle tables in the system.

### Primary Responsibility
- connecting student to program
- recording entry, continuation, change, deferral, exit, or completion states
- preserving the history of academic program membership

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_id`
- `admission_semester_id`
- `start_date`
- `end_date`
- `status`
- `entry_mode`
- `exit_reason`
- `is_current`
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended Additional Fields
- `admission_category`
- `sponsorship_type`
- `expected_completion_date`
- `completion_date`

### Required Business Rules
- `student_id` must reference a valid student
- `program_id` must reference a valid program
- only one active current program enrollment should exist per student unless institutional policy explicitly supports concurrent programs
- a student changing programs should normally result in a new enrollment record, not mutation of the old one
- completed, withdrawn, or transferred enrollments must remain historically preserved

### Notes
This table should be treated as the source of truth for student-program affiliation over time.

## 7. SemesterRegistration

### Purpose
Represents the student's academic activation within a specific semester.

This is not the same as course registration. It represents permission and status to participate academically in that term.

### Primary Responsibility
- student semester activation
- registration state and approval
- connection between institutional status and term-level operations

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `semester_id`
- `registration_date`
- `status`
- `approval_status`
- `registered_by`
- `approved_by`
- `approval_date`
- `financial_clearance_status`
- `academic_clearance_status`
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- `student_id` must reference a valid student
- `program_enrollment_id` must reference a valid program enrollment belonging to the same student
- `semester_id` must reference a valid semester
- a student should normally have at most one active semester registration per semester per program enrollment
- semester registration should not exist for a closed or invalid semester state unless explicitly allowed by administrative override
- course registration in later phases must depend on a valid semester registration

### Notes
This table is the institutional gateway into term activity. Treat it as a controlled workflow record.

## Shared Field Standards
The following field categories should be applied consistently across this phase where relevant.

### Primary Keys
- all primary keys use UUID
- UUIDs default at the database (`gen_random_uuid()`); application code may generate one when the id is needed before insert
- UUID format should be consistent across environments

### Status Fields
Do not use free-form status text. Use a controlled set of allowable values enforced at the application and migration level.

Examples:

- `active`
- `inactive`
- `suspended`
- `withdrawn`
- `completed`
- `archived`
- `open`
- `closed`
- `approved`
- `pending`

Prefer constrained strings or lookup references instead of native enum types.

### Audit Fields
Recommended baseline for all persistent tables in this phase:

- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

For workflow-heavy tables, also consider:

- `approved_at`
- `approved_by`
- `archived_at`
- `archived_by`

Important note:
The actors referenced in audit fields should come from the platform access model defined in Phase 0, not from ad hoc free-text usernames.

### Business Identifier Fields
Use dedicated fields for institutional reference numbers and codes.

Examples:

- `student_number`
- `department_code`
- `program_code`
- `academic_year_code`
- `semester_code`

These must have clear uniqueness rules and documented formatting policies.

## Recommended Relationship Structure
The core relationships in this phase should be understood as follows:

- `Department` 1 -> many `Program`
- `AcademicYear` 1 -> many `Semester`
- `Student` 1 -> many `ProgramEnrollment`
- `Program` 1 -> many `ProgramEnrollment`
- `Student` 1 -> many `SemesterRegistration`
- `ProgramEnrollment` 1 -> many `SemesterRegistration`
- `Semester` 1 -> many `SemesterRegistration`

These relationships should remain simple and explicit in the first implementation.

## Lifecycle and State Guidance

## Student Lifecycle
Possible high-level states:

- newly_admitted
- active
- inactive
- suspended
- withdrawn
- graduated
- archived

Implementation note:
Do not overload student status to mean semester activity. Semester-level activation belongs to `SemesterRegistration`.

## Program Lifecycle
Possible high-level states:

- draft
- active
- suspended
- retired
- archived

Implementation note:
Retired programs must remain available for historical reference.

## Academic Year Lifecycle
Possible high-level states:

- planned
- active
- closed
- archived

## Semester Lifecycle
Possible high-level states:

- planned
- registration_open
- registration_closed
- active
- completed
- archived

## Program Enrollment Lifecycle
Possible high-level states:

- pending
- active
- deferred
- suspended
- transferred
- withdrawn
- completed
- closed

Implementation note:
This lifecycle is essential for progression, finance, and transcript logic later.

## Semester Registration Lifecycle
Possible high-level states:

- draft
- pending_approval
- approved
- rejected
- deferred
- cancelled
- completed

Implementation note:
Separate workflow approval status from business activity status if necessary. Do not collapse all meaning into a single field unless the institution has a very simple process.

## Minimum Constraint Strategy
The first implementation should include constraints strong enough to preserve integrity, but not so rigid that legitimate institutional edge cases become impossible.

Recommended minimum constraints:

- unique student number
- unique department code
- unique program code
- unique academic year code
- unique semester code or unique `(academic_year_id, sequence_number)` depending on policy
- foreign key integrity across all direct relationships
- date ordering checks where supported by the chosen migration tool
- uniqueness preventing duplicate active semester registration for the same student and semester context

When a constraint cannot be expressed cleanly in PostgreSQL, or would duplicate application logic, enforce the invariant in the application service layer and document it explicitly.

## Data Integrity Rules
These rules should be treated as non-negotiable.

### Student Integrity
- every student must have a declared origin path
- no student should be created twice from the same admissions outcome where conversion lineage is enforced
- no enrollment without a valid student
- no semester registration without a valid student
- no duplicate institutional student number

### Program Integrity
- every program belongs to a valid department
- historical program references remain resolvable after program retirement

### Period Integrity
- every semester belongs to an academic year
- semester boundaries should not contradict institutional calendar policy

### Enrollment Integrity
- a program enrollment must point to a valid student and valid program
- overlapping active enrollments for the same student require explicit institutional allowance

### Registration Integrity
- semester registration must reference a valid semester and enrollment context
- course registration in later phases must be blocked if semester registration is invalid

## PostgreSQL Implementation Guidance
Because PostgreSQL is the only target database, the following practices are recommended.

### Use UUID primary keys
- entity tables use `uuid` with `gen_random_uuid()` as the column default
- application code may generate an id explicitly when it must reference the row before insert
- business identifiers (student number, invoice number) live in their own columns and are allocated by the numbering service

### Use appropriate temporal fields
Store:

- `date` for institutional period boundaries where time of day is irrelevant
- `timestamp with time zone` for audit and workflow events

Keep timezone handling consistent at the application level.

### Avoid native enums
Represent statuses using:

- constrained strings
- lookup tables
- application-level validation

This keeps migrations reviewable and status vocabularies stable.

### Keep business logic out of the database
Do not rely on triggers or stored procedures for:

- generating student numbers
- enforcing enrollment workflow
- auto-registering semesters
- resolving current enrollment

Those behaviours belong in the application service layer. Triggers are reserved for invariants that must hold even if application code is wrong (audit append-only).

## Suggested Implementation Order Within Phase 2
Implement these objects in the following sequence:

1. `Department`
2. `Program`
3. `Student`
4. `AcademicYear`
5. `Semester`
6. `ProgramEnrollment`
7. `SemesterRegistration`

Reason:

- programs depend on departments
- semesters depend on academic years
- enrollments depend on students and programs
- semester registrations depend on students, enrollments, and semesters

## Expected Deliverables
By the end of this phase, the project should produce:

- a finalized ERD for these seven objects
- a field-level data dictionary
- lifecycle and status definitions
- uniqueness and foreign key policy
- database target notes and any platform-specific behaviour
- service-layer rules for enrollment and semester registration workflows

## Open Decisions To Resolve Before Physical Implementation
These decisions should be answered before migrations are written.

### Student
- What format will `student_number` use?
- Which student origin types are institutionally allowed?
- Which roles are allowed to create students directly without an applicant flow?
- Will applicant-to-student lineage be stored through `applicant_id`, a conversion table, or an admission reference?
- Will administrative direct entry require mandatory reason codes and approval?
- What statuses are institutionally approved?

### Program
- Can a department own multiple active versions of similarly named programs?
- How will program duration be represented institutionally?

### Academic Calendar
- Will semester codes be globally unique or only unique within an academic year?
- Can semesters overlap for special sessions?

### Enrollment
- Can a student have concurrent enrollments in more than one program?
- How are transfers, deferrals, and resumptions represented?

### Semester Registration
- Is approval mandatory for all registrations?
- Should academic and financial clearance be stored here or derived from other modules later?

## Exit Criteria
Do not proceed to Phase 3 until:

- Phase 0 assumptions are reflected correctly in the student boundary
- all seven entities have approved definitions
- UUID-only key usage is preserved consistently
- foreign key and uniqueness policies are documented
- status lifecycles are defined
- the PostgreSQL-only target is accepted (see phase 1 §3)
- student creation origin strategy is decided
- admissions lineage strategy is decided where applicable
- the ERD and service responsibilities are internally consistent

## Recommended Next Action
After this phase is approved, proceed to Phase 3 and define the versioned curriculum backbone:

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

That phase will build on the student, program, and semester foundations defined here.
