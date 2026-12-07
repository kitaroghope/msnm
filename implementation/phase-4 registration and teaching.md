# Phase 4: Registration and Teaching

## Purpose
This phase defines how a student interacts operationally with the academic model during a semester. It connects the curriculum obligation defined in Phase 3 to actual semester-based study activity, course delivery, lecturer assignment, venues, timetable structure, and attempt history.

This is the phase where the system stops being only structural and starts becoming transactional at scale.

If this phase is modeled incorrectly, later assessment, transcript, progression, finance, and reporting behavior will become inconsistent or difficult to trust.

## Relationship To Earlier Phases
This phase depends directly on:

- Phase 0 for access, applicant-to-student lineage, and staff/user foundations
- Phase 1 for domain ownership and dependency rules
- Phase 2 for `Student`, `ProgramEnrollment`, and `SemesterRegistration`
- Phase 2b for workflow, audit, concurrency, and cross-cutting rules
- Phase 3 for curriculum obligation, prerequisites, replacements, equivalence, and specialization context

This phase is where academic obligation meets actual semester operations.

## Phase Scope
This phase covers the following operational academic objects:

- `CourseRegistration`
- `CourseAttempt`
- `CourseOffering`
- `Lecturer`
- `TeachingAssignment`
- `Venue`
- `TimetableSlot`

## Phase Objectives
At the end of this phase, the system should be able to answer:

- which courses a student registered for in a specific semester
- which offering instance a student is attached to
- whether the registration was normal, repeat, retake, or otherwise exceptional
- which lecturers are assigned to deliver an offering
- where and when a course is taught
- how theory, practical, and parallel groups are structured
- how a student's attempt history for a course is preserved over time

## Why This Phase Is High Risk
This phase looks operational, but it has serious long-term academic consequences.

Poor modeling here causes:

- incorrect retake and repeat handling
- duplicate or conflicting registrations
- broken links between delivery and assessment
- unclear lecturer accountability
- timetable conflicts
- transcript errors caused by weak attempt history

This phase is also where concurrency and workflow control start to matter significantly.

## Architectural Constraints
This phase must preserve the project-wide decisions established earlier.

### 1. UUID-only primary keys
All persistent tables in this phase must use UUID primary keys.

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively (decision recorded in `phase-1 domain boundaries.md` §3).

This means:

- validation and workflow logic stay in the application layer
- registration guards (no duplicate active registration, capacity checks) are enforced with transactions plus unique constraints, not triggers
- status fields and value vocabularies remain constrained strings, not native enums
- attempt numbering and offering allocation use explicit application logic and the shared numbering service

### 3. Registration is transactional and auditable
Registration and attempt history must be preserved and explainable.

Architectural rule:
Do not treat registration as disposable temporary data.

### 4. Attempts are historical academic truth
Course attempts must remain intact even when students repeat, retake, withdraw, or improve grades.

One course registration may anchor more than one attempt when an approved
exam-only retake is linked to the original registration. Full course repeats
still create a new registration. Attempt numbers remain unique per student and
course unit.

Architectural rule:
Never overwrite a prior attempt merely because a later attempt exists.

## Core Operational Modeling Principles

### 1. Separate semester activation from course registration
`SemesterRegistration` gives the student institutional activation for a semester.

`CourseRegistration` records which specific courses the student intends or is allowed to take in that semester.

These are not the same thing and must not be collapsed.

### 2. Separate registration from attempt
`CourseRegistration` is the operational act of taking or being scheduled for a course.

`CourseAttempt` is the academic history of trying that course and later receiving assessment outcomes.

Why this matters:

- a course may be registered but dropped or cancelled before becoming an academically relevant attempt
- a course may be attempted multiple times over different semesters
- transcript and progression logic later depend on attempt history, not just current registration

### 3. Separate course unit from course offering
`CourseUnit` is the catalog identity from Phase 3.

`CourseOffering` is the actual delivered instance of that course in a specific semester.

Why this matters:

- one course can be offered multiple times across semesters
- one semester can have multiple parallel offerings of the same course
- teaching, venue, timetable, and assessment all attach to the offering, not the generic unit

### 4. Retakes and repeats must be modeled intentionally
Do not represent retakes as only a boolean on registration.

You need clear attempt history and registration semantics so the institution can distinguish:

- first sitting
- repeat due to failure
- retake for grade improvement if policy allows
- supplementary or deferred continuation if policy allows later

### 5. Delivery structure may be more complex than one class per course
A single course unit may involve:

- theory sessions
- practical sessions
- tutorials
- multiple lecturer roles
- multiple parallel groups

The model should allow this without forcing artificial duplication of the course catalog.

## Core Entity Definitions

### Shared teaching and examination delivery

Resolve a registered unit to its scheduling parent, or to itself when it has
no parent. Create one offering for the shared class group and calendar
semester against that scheduling identity. A parent's and its children's
codes should lead to the same offering for that group. Separate sections may
have their own offerings when the university runs separate classes.

Attach the timetable, venue, teaching staff and combined roster to the shared
offering. Run clash checks against the actual timetable slots, venues and
staff assignments. Listing another programme's unit code for the same shared
class adds no new slot. Two real sections still follow the normal clash
rules.

Keep the student's programme unit on their course registration, attempt and
result. An add or drop updates that student's membership of the shared
offering. When the examinations workflow supports shared delivery, create one
exam sitting and one roster for the shared offering. Record each student's
mark once and link it to their own attempt. A missed exam or retake remains
an individual case tied to that student's registration or prior attempt.

See [Examination timetable and repeat sittings](phase-5%20assessment%20and%20results.md#examination-timetable-and-repeat-sittings)
for exam windows, candidate approval and scheduling.

New shared offerings use the active parent course unit. Offering creation
checks for existing active offerings under the parent or its child codes in
the same semester and group. The staff Teaching workspace can create
offerings and venues, assign lecturers, schedule slots, register eligible
students, and print the timetable and class register. For a shared class,
staff select the student's course code from their assigned curriculum.
Existing offerings and student records retain their original codes.

Staff record the student's study year and semester alongside their calendar
semester registration. Standard class registration checks the student's assigned
curriculum for that exact study period. Existing registrations with a blank
study period can have it recorded once by enrollment staff. Historical records
are preserved and study periods are assigned individually because the calendar
semester does not determine progression for transfers, returning students, or
repeats.

Staff can request an add for an active offering in the student's calendar
semester when the unit belongs to their assigned curriculum, including units
planned for another study period. Staff can request a drop for an approved
registration. Decisions use the shared approval queue, with a reason required
for rejection. Successful adds enter the active roster and create an approved
registration and attempt. Successful drops retain academic history, withdraw
the attempt from GPA, and update the roster and course load used for future
invoices. A drop cannot be approved once assessment activity exists. Issued
invoices retain their original amounts.

Student self-service, automated add/drop deadlines, fee adjustments for
issued invoices, and shared exam sittings remain open.

## 1. CourseRegistration (Resolved)

### Purpose
Represents a student's registration for a specific course in a specific semester context.

### Primary Responsibility
- connecting a student to a course offering or course unit for semester participation
- preserving registration intent and workflow status
- supporting validation against curriculum and semester rules

### Ownership
**Owned by Academic Lifecycle domain.** Assessment treats CourseRegistration as an upstream dependency for exam eligibility and grading, not as an owned entity.

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `semester_registration_id`
- `program_enrollment_id`
- `course_unit_id`
- `course_offering_id`
- `registration_type`
- `registration_status`
- `registration_date`
- `approval_status`
- `approved_by`
- `approved_at`
- `registration_reason`
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `registration_type` Examples
- normal
- repeat
- retake
- supplementary
- deferred_continuation
- audit

### Required Business Rules
- course registration must reference a valid student and semester registration
- where `program_enrollment_id` is used, it must belong to the same student context
- course registration should normally be blocked if semester registration is invalid
- registration should be validated against curriculum, prerequisites, and semester rules
- duplicate active registration for the same course in the same semester should be prevented unless institutional policy explicitly allows it

### Domain Contract
- Academic Lifecycle owns CourseRegistration as the authoritative enrollment intent record
- Assessment domain reads CourseRegistration to determine eligibility for attempts, exam access, and grading
- Finance domain reads CourseRegistration to determine chargeable events (e.g., retake fees)
- Policy domain reads CourseRegistration to evaluate progression and eligibility

### Notes
If your workflow requires students to register before offering allocation is finalized, `course_offering_id` may be optional at first and resolved later. If not, make it mandatory.

## 2. CourseAttempt

### Purpose
Represents an academic attempt by a student to complete a course unit.

This is one of the most important historical academic records in the system.

### Primary Responsibility
- preserving attempt history
- distinguishing first attempts from repeats and retakes
- acting as the anchor for marks and final results in later phases

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `course_registration_id`
- `course_unit_id`
- `course_offering_id`
- `attempt_number`
- `attempt_type`
- `attempt_status`
- `attempt_date`
- `is_countable_for_gpa`
- `is_repeat`
- `is_retake`
- `supersedes_attempt_id` where relevant
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `attempt_type` Examples
- first_attempt
- repeat_attempt
- retake_attempt
- supplementary_attempt
- deferred_attempt

### Required Business Rules
- each attempt must reference a valid student and course unit
- attempt numbering should be deterministic per student-course context
- prior attempts must remain historically preserved
- the institution must define whether a registration always results in an attempt or only after census/confirmation rules
- repeat and retake semantics must be governed explicitly

### Notes
This table should later become the anchor for `Mark` and `Result`. It should not be treated as disposable helper data.

## 3. CourseOffering

### Purpose
Represents the actual delivery instance of a course unit in a specific semester.

### Primary Responsibility
- semester-based delivery identity
- operational teaching context
- anchor for timetable, teaching assignment, registration, and assessment

### Suggested Core Fields
- `id` UUID primary key
- `course_unit_id`
- `semester_id`
- `program_id` where relevant
- `offering_code`
- `offering_type`
- `delivery_mode`
- `group_code`
- `capacity`
- `status`
- `start_date`
- `end_date`
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `offering_type` Examples
- theory
- practical
- tutorial
- seminar
- combined

### Recommended `delivery_mode` Examples
- in_person
- online
- blended

### Required Business Rules
- each offering must belong to a valid course unit and semester
- a semester may contain multiple offerings of the same course unit
- group and type structure must be documented clearly enough to support timetable and assessment workflows
- cancelled offerings must remain historically referenceable if registrations or attempts point to them

### Notes
Do not confuse the course offering with the course unit. This distinction is critical throughout the rest of the system.

## 4. Lecturer (Resolved)

### Purpose
Represents the teaching role assigned to a staff member for a specific course offering.

### Architecture Decision
`Lecturer` is a **role on StaffProfile**, not a separate identity entity.
- `StaffProfile` holds the login identity and staff-level information
- `TeachingAssignment` links `StaffProfile` to `CourseOffering` with a role (lead_lecturer, co_lecturer, practical_instructor, etc.)
- This keeps `StaffProfile` as a solid, single login identity for all system actors

### Relationship to StaffProfile
- One `StaffProfile` can have multiple `TeachingAssignment` records across different offerings
- A staff member's lecturer role does not require a separate `Lecturer` table
- The `assignment_role` field on `TeachingAssignment` distinguishes the type of teaching involvement

### Required Business Rules
- `TeachingAssignment` must reference a valid `StaffProfile` and `CourseOffering`
- Historical teaching assignments must not be deleted if they are referenced by assessment or records
- StaffProfile should not be hard deleted if referenced by teaching assignments

## 5. TeachingAssignment

### Purpose
Represents assignment of one or more lecturers to a course offering.

### Primary Responsibility
- mapping lecturers to delivery instances
- supporting many-to-many teaching relationships
- allowing role distinctions in teaching responsibility

### Suggested Core Fields
- `id` UUID primary key
- `course_offering_id`
- `lecturer_id`
- `assignment_role`
- `assignment_status`
- `start_date`
- `end_date`
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `assignment_role` Examples
- lead_lecturer
- co_lecturer
- practical_instructor
- tutorial_facilitator
- coordinator

### Required Business Rules
- teaching assignment must reference a valid offering and lecturer
- one offering may have multiple lecturers
- one lecturer may teach multiple offerings
- role meaning should be institutionally defined and not left ambiguous

### Notes
This model supports real teaching complexity better than storing one lecturer directly on `CourseOffering`.

## 6. Venue

### Purpose
Represents a physical or virtual location where course delivery occurs.

### Primary Responsibility
- place identity for scheduling
- capacity and location reference

### Suggested Core Fields
- `id` UUID primary key
- `code`
- `name`
- `venue_type`
- `location_description`
- `capacity`
- `status`
- `created_at`
- `updated_at`

### Recommended `venue_type` Examples
- classroom
- laboratory
- lecture_hall
- online_room
- seminar_room

### Required Business Rules
- venue code should be unique according to institutional policy
- capacity should be meaningful for scheduling rules where used
- historical timetable references should remain resolvable

## 7. TimetableSlot

### Purpose
Represents a scheduled time allocation for a course offering.

### Primary Responsibility
- time-based scheduling of delivery
- linking offerings to venues and delivery windows
- supporting conflict detection

### Suggested Core Fields
- `id` UUID primary key
- `course_offering_id`
- `venue_id`
- `day_of_week`
- `start_time`
- `end_time`
- `slot_type`
- `status`
- `effective_start_date`
- `effective_end_date`
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `slot_type` Examples
- lecture
- practical
- tutorial
- make_up
- exam_related_session

### Required Business Rules
- timetable slot must reference a valid offering
- start time must be before end time
- conflict policy for venue, lecturer, and student group overlap must be defined
- date effectiveness should be clear for semester-long versus temporary schedule variants

### Notes
Some institutions may later require a richer timetable model, but this is a sound first planning structure.

## Registration Workflow Guidance

## 1. Preconditions For Course Registration
A student should normally only register for courses if:

- the student has a valid `SemesterRegistration`
- the student has an active `ProgramEnrollment`
- curriculum assignment exists where required
- prerequisite and policy rules allow the registration
- finance or academic clearance rules are satisfied if enforced at this stage

## 2. Registration Validation
Validation should normally consider:

- course belongs to or is allowed under the student's curriculum context
- replacement and equivalence rules where applicable
- prerequisite satisfaction
- semester registration status
- offering availability and capacity
- timetable conflicts if enforced during registration
- duplicate or conflicting registration attempts

## 3. Approval Workflow
Depending on institutional policy, course registration may be:

- automatic after validation
- submitted for adviser or registry approval
- partially approved with exceptions

The approval pattern should align with the workflow guidance from Phase 2b.

## Attempt and Retake Guidance

## 1. Normal Attempt
The student registers and completes the course in the ordinary way for that semester.

## 2. Repeat
Use repeat when the student is taking the course again after an unsuccessful or incomplete prior outcome under the institution's repeat policy.

## 3. Retake
Use retake when the institution distinguishes retaking from repeating, often for grade improvement or a controlled second opportunity.

Important rule:
The exact institutional meaning of repeat and retake must be documented. Different institutions use these terms differently.

## 4. Supplementary and Deferred Cases
If the institution supports supplementary exams or deferred completion, decide whether these create:

- a new registration and attempt
- a continuation of an existing attempt
- a hybrid workflow recorded through attempt status and assessment policy

This must be defined clearly before implementation.

## Teaching and Delivery Guidance

## 1. Offering Structure
Decide whether theory and practical components are represented as:

- separate offerings
- one offering with multiple timetable slots
- one offering with internal component distinctions handled later in assessment and scheduling

There is no universal answer. The right choice depends on institutional teaching practice.

## 2. Multiple Lecturers
The design should allow:

- one lead lecturer
- co-teaching
- practical instructors
- tutorial staff

Do not assume a course offering has exactly one lecturer.

## 3. Group-Based Delivery
Some offerings may need group codes for:

- parallel classes
- lab groups
- tutorial groups
- large cohort splits

This should be handled through offering or timetable grouping rules, not by duplicating the course catalog.

## Timetable Guidance

## 1. Conflict Management
The institution should decide whether conflict detection is:

- hard blocking
- advisory warning
- administrator override capable

Conflict types may include:

- venue conflict
- lecturer conflict
- student clash
- duplicate slot allocation

## 2. Venue Capacity
If capacity matters operationally, registration or scheduling should eventually consider:

- venue capacity
- offering capacity
- over-enrollment override rules

## 3. Schedule Mutability
Timetables may change during a semester. The model should support changes without erasing history when history matters.

## Advanced Extensions and Known Gaps
The current Phase 4 model is appropriate for a strong first implementation, but some institutions may later require additional operational extensions.

## 1. Waitlisting
Where offerings have limited capacity, institutions may need:

- `CourseWaitlist`

This becomes important when registration demand exceeds offering capacity.

## 2. Add/Drop Period Tracking
The current workflow records requests through `CourseRegistrationChange`.
Calendar rules for add/drop deadlines, late registration and withdrawals
remain optional.

## 3. Student Group or Cohort Timetabling
If timetable management becomes more complex, the system may later need:

- `StudentGroup`
- `OfferingGroupAssignment`

## 4. Attendance and Participation Tracking
If the institution requires attendance control, this will likely need dedicated objects later rather than being mixed into registration.

Possible future objects:

- `AttendanceSession`
- `AttendanceRecord`

## 5. Advanced Delivery Structure
Some institutions may later require:

- nested offering sections
- linked theory/practical bundles
- block teaching windows
- modular or short-course delivery

These should be introduced only when real operational complexity requires them.

## 6. Add / Drop / Withdraw History
Course adds and drops retain their change records and shared approval
history. Dropped registrations and their withdrawn attempts remain available
for audit. Late withdrawals and administrator-forced amendments remain
separate future workflows.

## 7. Registration Overrides and Exception Approval
Institutions often need controlled exceptions during registration.

Examples:

- prerequisite override
- late registration approval
- over-capacity enrollment
- timetable clash override
- special approval for non-standard registration

Possible future objects:

- `RegistrationOverride`
- `RegistrationExceptionApproval`

Reason this matters:
Without an explicit model, exceptional academic decisions may be hidden in notes or handled through unsafe manual edits.

## 8. Course Load and Overload Control
Many institutions need formal control over how many credits or units a student may carry in a semester.

Examples:

- minimum load
- maximum load
- underload approval
- overload approval

Possible future objects:

- `CourseLoadRule`
- `LoadApproval`

Reason this matters:
Load validation is often a formal academic and financial control, not just a UI warning.

## 9. Linked or Bundled Offering Registration
Some institutions require students to register for multiple connected delivery components together.

Examples:

- lecture plus lab
- theory plus tutorial
- clinical plus seminar

Possible future approaches:

- linked offerings
- offering bundle model
- co-registration rules

Reason this matters:
If linked academic components are registered independently without rules, students may end up in invalid partial enrollments.

## 10. Registration Windows and Time-Bound Policy Periods
Some institutions need explicit control of the periods during which registration actions are allowed.

Examples:

- normal registration window
- late registration window
- add/drop period
- withdrawal deadline

Possible future objects:

- `RegistrationWindow`
- `RegistrationPolicyPeriod`

Reason this matters:
When registration timing carries institutional consequences, the rules should not live only in informal administrator practice.

## 11. Attempt Confirmation or Census Logic
The current phase correctly separates registration from attempt, but some institutions need an explicit rule for when a registration becomes an official academic attempt.

Examples:

- after add/drop closure
- after fee clearance
- after lecturer confirmation
- after census date

Possible future approaches:

- attempt-confirmation policy
- registration confirmation event
- census checkpoint logic

Reason this matters:
This affects transcript history, failure counting, progression rules, and finance interaction.

## 12. Offering Ownership and Academic Responsibility
`TeachingAssignment` covers lecturer mapping well, but some institutions also need a stronger operational owner for the offering.

Examples:

- offering coordinator
- convener
- examiner of record
- department owner

Possible future approaches:

- strengthen `assignment_role`
- add `OfferingResponsibility`

Reason this matters:
Academic delivery accountability is not always fully represented by generic lecturer assignment.

## Minimum Integrity Rules
These should be treated as non-negotiable.

- no course registration without a valid semester registration context
- no attempt without valid student and course context
- no offering without valid course unit and semester context
- no teaching assignment without valid offering and lecturer context
- no timetable slot without valid offering context
- prior attempts must not be overwritten by later attempts
- repeat and retake semantics must be institutionally defined before implementation

## PostgreSQL Implementation Guidance
PostgreSQL implementation guidance:

- keep registration validation logic in application services
- keep timetable conflict logic in application services
- avoid depending on database triggers for attempt numbering or offering allocation
- keep role and status vocabularies constrained through strings or lookup references

## Suggested Implementation Order Within Phase 4
Implement in the following sequence:

1. `Lecturer` (resolved as `StaffProfile` + a `TeachingAssignment` role — no separate table)
2. `Venue`
3. `CourseOffering`
4. `TeachingAssignment`
5. `TimetableSlot`
6. `CourseRegistration`
7. `CourseAttempt`

Reason:

- teaching identities and spaces should exist before allocation
- offerings must exist before assignments and timetable slots
- registrations depend on valid semester and offering context
- attempts should be introduced after registration rules are defined clearly

## Expected Deliverables
By the end of this phase, the project should produce:

- a registration workflow definition
- a teaching and scheduling ERD
- attempt and retake policy
- timetable conflict policy
- offering structure policy
- lecturer assignment policy

## Open Decisions To Resolve Before Physical Implementation

### Registration
- Is course registration always tied to a specific offering, or can it begin at course-unit level and be allocated later?
- Which validations are hard blockers and which are warnings?
- Is approval required for all registrations or only exceptions?

### Attempts
- When exactly does a registration become an academic attempt?
- How does the institution distinguish repeat from retake?
- How are supplementary and deferred cases represented?

### Offerings
- Will theory and practical be separate offerings or one offering with multiple slots?
- How are parallel groups represented?
- Are capacities enforced strictly?

### Teaching
- Can more than one lead lecturer exist?
- Which teaching roles are operationally significant?

### Timetable
- Are timetable conflicts blocking or advisory?
- How are schedule changes during the semester recorded?

## Exit Criteria
Do not proceed to Phase 5 until:

- registration and attempt are clearly separated
- course offering is clearly separated from course unit
- retake and repeat handling is defined
- lecturer assignment rules are documented
- timetable and venue structures are defined
- UUID rules and the PostgreSQL target are preserved
- the model is credible as the operational base for marks and results

## Recommended Next Action
After this phase is approved, proceed to Phase 5 and define the academic performance model through:

- `AssessmentComponent`
- `Mark`
- `Result`
- `GradingRule`

That phase will use `CourseAttempt` from this phase as the anchor for performance capture and final outcome calculation.
