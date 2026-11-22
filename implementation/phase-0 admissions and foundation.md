# Phase 0: Admissions and Foundation

## Purpose
This phase defines everything that must exist before a person becomes a student in the academic system.

The earlier phases assumed a `Student` record already exists. In a production institution, that is only one point in a larger lifecycle. Before a person becomes a student, the institution must usually support:

- account access for staff and applicants
- admissions cycles and intake windows
- applications to programs
- document submission and verification
- admission review and decision workflows
- offer issuance and acceptance
- controlled conversion from applicant to student

This phase exists to ensure the academic model starts at the correct boundary. It prevents pre-admission workflows from being mixed into `Student`, `ProgramEnrollment`, and `SemesterRegistration`.

## Why This Phase Matters
Without a Phase 0 foundation, the system usually develops one of these problems:

- applicants are incorrectly stored as students before admission
- admissions decisions become ad hoc fields attached to student records
- documents are handled outside the system or in inconsistent ways
- login and permissions are added too late and tightly coupled to domain records
- applicant conversion into student records becomes manual and error-prone

Phase 0 solves that by defining the pre-academic lifecycle and the platform foundation it depends on.

## Phase Scope
This phase covers five major areas:

1. Institutional setup and reference foundations
2. User, staff, and access foundation
3. Applicant intake and application submission
4. Admissions review, decision, and offer workflow
5. Applicant-to-student conversion

## Primary Outcomes
At the end of this phase, the institution should be able to answer:

- who is using the system
- who has applied
- what they applied for
- what documents they submitted
- what decision was made
- whether they accepted an offer
- whether and when they were converted into a student

## Architectural Position of Phase 0
Phase 0 sits before Phase 1 and Phase 2 conceptually, even though it is being written afterward.

Recommended lifecycle:

1. outsider or prospect
2. applicant
3. application submitted
4. admission reviewed
5. decision issued
6. offer accepted
7. applicant converted to `Student`
8. `ProgramEnrollment`
9. `SemesterRegistration`

This means:

- `Applicant` is not the same as `Student`
- `Application` is not the same as `ProgramEnrollment`
- `AdmissionDecision` is not the same as enrollment approval

## Architectural Constraints
This phase must inherit the same project-wide rules already established.

### 1. UUID-only primary keys
All entity tables must use UUID primary keys.

Rules:

- no integer primary keys on entity tables
- the only non-UUID keys are dedicated counter rows (`student_number_sequences`, `number_sequences`), which identify a sequence, not an entity
- UUIDs are supplied by the PostgreSQL column default (`gen_random_uuid()`); application code may also generate one explicitly where it needs the id before insert
- external APIs should expose UUIDs consistently
- human-readable application references or applicant numbers should be separate business identifiers

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively. This decision is recorded in
`phase-1 domain boundaries.md` §3, and it permits:

- native `jsonb` for JSON state and snapshots
- `gen_random_uuid()` column defaults
- `ON CONFLICT ... DO UPDATE` for race-free counter increments
- PL/pgSQL triggers where an invariant must hold regardless of application discipline (e.g. append-only audit rows)

It also means:

- vendor-neutral enum avoidance is retained as a design style, not a portability requirement — statuses remain constrained strings
- workflow and business logic still live in the application layer; the database enforces structural invariants, not policy
- migrations are written and tested for PostgreSQL only

### 3. Clear identity separation
The platform must distinguish clearly between:

- `User` as a system login identity
- `Applicant` as a pre-student domain identity
- `Student` as an admitted academic identity
- `StaffProfile` or equivalent as an internal institutional actor

One person may eventually map to more than one of these concerns, but the concerns should not be collapsed into one table.

## Phase 0 Domain Areas

## 1. Institutional Setup and Reference Foundation

### Purpose
Provide the stable reference and configuration layer needed before admissions and academic operations begin.

### What This Area Should Define
- status vocabularies
- document type vocabularies
- entry modes
- study levels
- award types
- intake types
- admission categories
- country and nationality references if required
- identifier and numbering policies

### Important Guidance
Do not hardcode every status or option deep inside application logic.

Use one of these patterns:

- reference tables seeded by migrations
- controlled configuration records
- a mixed approach where legally or operationally stable values are seeded while institution-specific values remain configurable

### Key Decisions
- which values are global and fixed
- which values are configurable by institution
- which values need full tables versus constants or seed data

### Production Note
If this layer is ignored, later phases will repeat the same values inconsistently across modules.

## 2. User, Staff, and Access Foundation

### Purpose
Define who can log into the system and what they are allowed to do before academic domain workflows begin.

### Recommended Core Objects
- `User`
- `Role`
- `Permission`
- `UserRole`
- `RolePermission`
- `StaffProfile`

You may implement permissions in a lighter way initially, but the architecture should assume these concerns exist.

### Responsibility of This Area
- authentication identity
- login credentials or identity-provider linkage
- internal staff profiles
- role assignment
- permission boundaries
- access to admissions, academics, finance, and reporting functions

### Key Distinctions
- `User` is the login entity
- `StaffProfile` represents institutional staff context
- `Applicant` may optionally have portal access
- `Student` may later also have portal access

This means the login model should not be embedded only in `Student` or `Applicant`.

### Suggested Core Fields for `User`
- `id` UUID primary key
- `username`
- `email`
- `password_hash` or external auth reference
- `status`
- `last_login_at`
- `created_at`
- `updated_at`

### Suggested Core Fields for `StaffProfile`
- `id` UUID primary key
- `user_id`
- `staff_number`
- `first_name`
- `last_name`
- `email`
- `phone`
- `department_id`
- `status`
- `created_at`
- `updated_at`

### Business Rules
- users must not be deleted if referenced by audit trails
- permissions should be role-based by default
- sensitive operations such as admissions approval, result publication, and finance reversal should require explicit permission boundaries

### Production Note
Access control should be designed now, even if only a minimal first version is implemented.

## 3. Applicant Intake

### Purpose
Define how a non-student enters the system to seek admission.

### Recommended Core Objects
- `Applicant`
- `Application`
- `ApplicationChoice`
- `AdmissionCycle` or `IntakePeriod`
- `ApplicationDocument`

### Object Responsibilities

#### `Applicant`
Represents a person in the pre-student stage.

Suggested concerns:

- applicant identity
- contact details
- demographic baseline
- applicant reference number
- current applicant status

Important rule:
Do not convert every applicant into a student immediately. `Applicant` must stand alone.

#### `Application`
Represents a formal submission by an applicant into a particular admissions cycle.

Suggested concerns:

- applicant linkage
- application reference
- submission date
- current workflow state
- intake or cycle reference
- overall application status

Important rule:
One applicant may submit more than one application over time depending on institutional policy.

#### `ApplicationChoice`
Represents a program choice within an application if the institution allows multiple choices.

Suggested concerns:

- application linkage
- selected program
- choice ranking
- choice status

Important rule:
This avoids overloading `Application` when applicants may select first choice, second choice, or alternative program options.

#### `AdmissionCycle` or `IntakePeriod`
Represents the admission window or intake context under which applications are received and processed.

Suggested concerns:

- cycle code
- name
- start and end dates
- linked academic period if relevant
- status

Important rule:
Admissions should not float without a time-bound cycle or intake reference.

#### `ApplicationDocument`
Represents evidence submitted in support of an application.

Suggested concerns:

- application linkage
- document type
- file location or attachment reference
- verification status
- uploaded date
- verified by
- verified at

Important rule:
Document handling should be first-class because admissions often depends on evidence review.

## 4. Admissions Review and Decision Workflow

### Purpose
Define how applications move from submission to institutional decision.

### Recommended Core Objects
- `AdmissionDecision`
- `AdmissionOffer`
- `OfferAcceptance`

Depending on implementation style, review steps may also use workflow records rather than standalone tables, but the architecture should cover these outcomes explicitly.

### Object Responsibilities

#### `AdmissionDecision`
Represents the formal institutional outcome of application review.

Possible decision states:

- pending
- shortlisted
- conditionally_admitted
- admitted
- rejected
- waitlisted
- deferred
- cancelled

Suggested concerns:

- application linkage
- decision type
- decision date
- decision reason
- decided by
- validity window if needed

Important rule:
The decision must be an auditable institutional action, not just a status string on `Application`.

#### `AdmissionOffer`
Represents a formal offer issued to an applicant.

Suggested concerns:

- linked decision
- offer reference number
- issue date
- expiry date
- offer terms
- status

Important rule:
Not every decision necessarily becomes an offer immediately, especially where approval steps exist.

#### `OfferAcceptance`
Represents the applicant's response to an offer.

Possible outcomes:

- accepted
- declined
- expired
- deferred
- withdrawn

Suggested concerns:

- offer linkage
- response date
- response status
- notes

Important rule:
Conversion to `Student` should normally require a valid accepted offer or equivalent institutional confirmation.

## 5. Applicant-to-Student Conversion

### Purpose
Define the boundary where a pre-admission person becomes an academic person in the core academic system.

This is one of the most important design points in the entire platform.

### Core Rule
`Applicant` and `Student` must be separate objects.

Conversion should be deliberate and controlled, not implied by decision status alone.

### Recommended Conversion Trigger
A person should be converted into `Student` only when institutional conditions are met, such as:

- admission decision approved
- offer accepted
- required documents verified
- required fees paid if applicable
- admission record finalized by authorized staff

### Recommended Conversion Output
The conversion process should:

1. create a `Student` record
2. generate a unique student number according to institutional policy
3. preserve a reference to the source applicant and application
4. prepare the person for `ProgramEnrollment` in Phase 2

### Recommended Conversion Tracking
Use a conversion log or traceable reference such as:

- `applicant_id` on `Student` if allowed by design
- a dedicated `ApplicantStudentConversion` record
- audit events showing who converted the applicant and when

### Important Rules
- conversion should be idempotent to prevent duplicate student creation
- one accepted application should not produce multiple student records accidentally
- rejected applicants should remain in admissions without becoming students
- deferred applicants may remain applicants until a later intake depending on policy
- applicant history must remain accessible after conversion

## Cross-Cutting Platform Features That Belong in Phase 0

## 1. Numbering and Identifier Policies
Even though technical IDs use UUIDs, the institution still needs business identifiers.

Examples:

- applicant number
- application reference number
- offer number
- student number
- staff number

This phase should define:

- formatting policy
- uniqueness scope
- generation point
- whether numbering is sequential, date-based, department-based, or opaque

Important guidance:
Keep numbering logic in the application service layer (a shared numbering service), not inside database triggers.

## 2. Document and Attachment Strategy
Admissions depends heavily on documents.

The architecture should define:

- file storage approach
- metadata model
- verification workflow
- file access permissions
- versioning or replacement policy
- retention policy

Recommended architectural stance:

- store file metadata in the database
- store file content in managed disk or object storage
- never rely on untracked filesystem naming as the only document reference

## 3. Workflow and Approval Pattern
Admissions is usually the first place where structured workflow becomes necessary.

The platform should decide whether to use:

- explicit status-driven workflows in each module
- a reusable workflow engine pattern
- a hybrid approach with common approval abstractions

At minimum, the following must be traceable:

- who reviewed an application
- who verified documents
- who approved or rejected a decision
- who issued an offer
- who converted the applicant to student

## 4. Audit and Activity Tracking
Admissions decisions are sensitive and must be reviewable.

At minimum, track:

- actor
- action
- target object
- timestamp
- previous state
- new state
- optional reason

Auditability is especially important for:

- admissions decisions
- offer issuance
- document verification
- applicant-to-student conversion

## 5. Communication and Notifications
Applicants must receive messages before they are students.

Examples:

- application received
- missing document alert
- admission decision issued
- offer expiry reminder
- acceptance confirmation

The system should define:

- notification channels
- templates
- event triggers
- delivery logs

This does not need full implementation immediately, but the architecture should assume it.

## Recommended Phase 0 Object Set
The following object set is the minimum credible structure for this phase.

### Core Pre-Academic Objects
- `Applicant`
- `Application`
- `AdmissionCycle`
- `AdmissionDecision`

### Strongly Recommended Support Objects
- `ApplicationChoice`
- `ApplicationDocument`
- `AdmissionOffer`
- `OfferAcceptance`
- `User`
- `Role`
- `Permission`
- `StaffProfile`

### Cross-Cutting Logical Components
- numbering policy
- workflow pattern
- audit log strategy
- document storage strategy
- notification strategy

## Suggested Relationships
The core relationships in this phase should generally look like this:

- `Applicant` 1 -> many `Application`
- `AdmissionCycle` 1 -> many `Application`
- `Application` 1 -> many `ApplicationChoice`
- `Application` 1 -> many `ApplicationDocument`
- `Application` 1 -> many `AdmissionDecision`
- `AdmissionDecision` 1 -> zero or many `AdmissionOffer` depending on policy
- `AdmissionOffer` 1 -> zero or one `OfferAcceptance`
- `User` 1 -> zero or one `StaffProfile`

If applicant portal access is supported:

- `User` 1 -> zero or one `Applicant`

Important note:
Do not force all applicants to have `User` records unless self-service portal access is required.

## Lifecycle Guidance

## Applicant Lifecycle
Possible states:

- draft
- active
- submitted
- under_review
- admitted
- rejected
- deferred
- converted_to_student
- archived

## Application Lifecycle
Possible states:

- draft
- submitted
- incomplete
- under_review
- decision_pending
- decided
- closed
- withdrawn

## Admission Offer Lifecycle
Possible states:

- drafted
- issued
- accepted
- declined
- expired
- cancelled

## User Lifecycle
Possible states:

- invited
- active
- suspended
- locked
- archived

## Minimum Integrity Rules
These should be treated as baseline protections.

- no admission decision without a valid application
- no application without a valid applicant
- no offer without a valid decision context
- no acceptance without a valid offer
- no student conversion without a valid approved admissions outcome
- no duplicate conversion of one admissions outcome into multiple student records

## PostgreSQL Implementation Guidance
Because PostgreSQL is the only target database:

- use UUID primary keys on entity tables, with `gen_random_uuid()` as the default
- use constrained strings or lookup tables for statuses rather than native enums
- keep document metadata relational; file content lives in managed storage
- keep workflow enforcement in application services
- use database triggers only for invariants that must survive a misbehaving application (audit immutability), never as the home of admissions logic

## Recommended Implementation Order
If this phase is ever implemented physically, the sequence should be:

1. reference/configuration foundation
2. `User`, `Role`, `Permission`, `StaffProfile`
3. `AdmissionCycle`
4. `Applicant`
5. `Application`
6. `ApplicationChoice`
7. `ApplicationDocument`
8. `AdmissionDecision`
9. `AdmissionOffer`
10. `OfferAcceptance`
11. applicant-to-student conversion flow

## Deliverables
By the end of Phase 0, the project should have:

- a pre-student lifecycle definition
- a clear distinction between applicant and student
- admissions object definitions
- access-control foundation guidelines
- document handling strategy
- conversion rules into the academic model

## Exit Criteria
Do not consider the pre-academic architecture complete until:

- the applicant and student boundary is explicit
- admissions workflow stages are defined
- user and access-control foundations are acknowledged
- document strategy is defined
- conversion into `Student` is controlled and auditable
- UUID rules and the PostgreSQL target are preserved

## Recommended Next Action
Phase 0 now provides the missing predecessor to the academic model.

Use it as the precondition for:

- [phase-1 domain boundaries.md](./phase-1%20domain%20boundaries.md)
- [phase-2 core data model.md](./phase-2%20core%20data%20model.md)

In practical implementation terms:

- Phase 0 answers how a non-student enters the institution
- Phase 2 answers how an admitted person becomes part of the academic system
