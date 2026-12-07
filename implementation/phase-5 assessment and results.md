# Phase 5: Assessment and Results

## Purpose
This phase defines the academic performance ledger of the institution. It determines how student performance is captured, calculated, approved, published, and preserved.

This phase is one of the most sensitive parts of the system because marks and results are high-trust institutional records. Errors in this area damage transcript accuracy, progression decisions, graduation decisions, and confidence in the platform as a whole.

The goal is not just to store marks. The goal is to produce a defensible academic outcome model with traceable source data, clear grading policy, and strong control over changes and publication.

## Relationship To Earlier Phases
This phase depends directly on:

- Phase 0 for staff identity, roles, permissions, and document/control foundations
- Phase 1 for domain ownership and source-of-truth rules
- Phase 2 for student, semester, and program context
- Phase 2b for workflow, audit, concurrency, and publication safeguards
- Phase 3 for curriculum and course obligation
- Phase 4 for `CourseAttempt`, `CourseOffering`, `TeachingAssignment`, and semester delivery context

This phase uses `CourseAttempt` from Phase 4 as the core anchor for academic performance.

## Phase Scope
This phase covers the following academic performance objects:

- `AssessmentComponent`
- `Mark`
- `Result`
- `GradingRule`

## Phase Objectives
At the end of this phase, the system should be able to answer:

- what assessment components exist for a course attempt context
- what marks were entered for a student
- whether marks were raw, moderated, corrected, or finalized
- what final result was approved and published
- which grading rule produced the final grade
- how missing, withheld, deferred, supplementary, or incomplete outcomes are represented

## Why This Phase Is High Risk
Assessment and results are often the most institutionally sensitive data in the platform.

Poor modeling here causes:

- incorrect grade calculation
- lost auditability for mark changes
- conflict between raw marks and published results
- inability to explain grade outcomes
- transcript and progression errors
- governance problems around withheld or corrected results

This phase must therefore be stricter than many others in both data model and workflow discipline.

## Architectural Constraints
This phase must preserve the project-wide rules already established.

### 1. UUID-only primary keys
All persistent tables in this phase must use UUID primary keys.

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively (decision recorded in `phase-1 domain boundaries.md` §3).

This means:

- grade calculation stays in application services, never in stored procedures
- moderation, approval, and publication logic stay in the application layer, inside transactions
- statuses and vocabularies remain constrained strings, not native enums
- uniqueness rules (one result per attempt, one moderated mark per component) are enforced by database constraints where they can be expressed exactly

### 3. Raw data and published outcomes must be separated
Marks and final results are related, but they are not the same thing.

Architectural rule:

- `Mark` captures component-level performance evidence
- `Result` captures the approved course-level academic outcome

### 4. Published results are controlled records
Published results must not be casually editable.

Architectural rule:
Correction should occur through structured workflows, not silent overwrites.

## Core Assessment Modeling Principles

### 1. Use CourseAttempt as the performance anchor
Assessment should attach to `CourseAttempt`, not only to `CourseRegistration` or `CourseUnit`.

Why:

- attempts carry repeat/retake meaning
- multiple attempts may exist for the same course
- final academic outcome belongs to the attempt context

### 2. Separate assessment structure from assessment outcome
`AssessmentComponent` defines how performance is measured.

`Mark` records what score was achieved in that measurement.

`Result` records the final approved outcome for the attempt.

### 3. Grade calculation must be explainable
The institution should always be able to explain:

- which components contributed
- which weighting was used
- which grading rule applied
- whether moderation or correction occurred

### 4. Results require workflow, not only arithmetic
A mathematically calculated outcome is not always the same as an institutionally approved result.

Examples:

- result withheld for disciplinary or fee reasons
- deferred assessment
- supplementary exam opportunity
- moderation changes
- board-approved corrections

### 5. Grading policy must be version-aware
Institutions change grade boundaries, grading scales, and classification policies.

Do not assume one permanent grading scale for the life of the system.

## Core Entity Definitions

## 1. AssessmentComponent

### Purpose
Represents a defined component used to assess performance for a course offering or attempt context.

### Examples
- coursework
- midterm
- practical
- oral exam
- final exam
- project

### Primary Responsibility
- assessment structure definition
- weighting metadata
- sequencing and visibility of components

### Suggested Core Fields
- `id` UUID primary key
- `course_offering_id`
- `course_unit_id` if needed as a fallback reference
- `component_code`
- `name`
- `component_type`
- `weight_percentage`
- `maximum_mark`
- `minimum_pass_mark` where applicable
- `sequence_number`
- `status`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- component must belong to a valid offering or defined assessment context
- total component weighting should be institutionally valid
- component codes should be unique within the offering context where required
- assessment structure should remain historically understandable after marks are entered

### Notes
The institution must decide whether components are defined per offering, per course unit, or through inherited templates. This phase supports offering-level definition as the most operationally flexible anchor.

## 2. Mark

### Purpose
Represents a student's mark for a specific assessment component under a specific course attempt.

### Primary Responsibility
- raw or moderated score capture
- component-level performance evidence
- traceable academic input into final result computation

### Suggested Core Fields
- `id` UUID primary key
- `course_attempt_id`
- `assessment_component_id`
- `student_id`
- `raw_mark`
- `adjusted_mark`
- `mark_status`
- `entered_by`
- `entered_at`
- `modified_by`
- `modified_at`
- `moderated_by`
- `moderated_at`
- `moderation_reason`
- `remarks`
- `created_at`
- `updated_at`

### Recommended `mark_status` Examples
- draft
- submitted
- moderated
- approved
- locked
- voided

### Required Business Rules
- mark must reference a valid attempt and component
- marks should remain within valid ranges unless override policy explicitly allows otherwise
- raw marks and adjusted marks should be distinguishable
- sensitive changes must be auditable
- locked marks should not be editable through ordinary workflows

### Notes
If the institution does not permit moderated marks to overwrite the originally entered value, preserve both explicitly.

## 3. Result

### Purpose
Represents the course-level academic outcome of a specific attempt.

### Primary Responsibility
- final approved academic outcome
- grade, status, and classification of the attempt
- institutional result publication record

### Suggested Core Fields
- `id` UUID primary key
- `course_attempt_id`
- `student_id`
- `course_unit_id`
- `grading_rule_id`
- `raw_total_mark`
- `final_mark`
- `grade_code`
- `grade_point`
- `result_status`
- `publication_status`
- `published_at`
- `published_by`
- `approved_at`
- `approved_by`
- `remarks`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `result_status` Examples
- pending
- passed
- failed
- incomplete
- deferred
- supplementary
- withheld
- cancelled

### Recommended `publication_status` Examples
- draft
- approved
- published
- corrected
- withdrawn

### Required Business Rules
- one attempt should have at most one current authoritative final result record unless controlled versioning of results is adopted
- result must be explainable from marks, grading rule, and workflow decisions
- publication state must be distinct from academic status
- withheld results must remain auditable

### Notes
The institution must decide whether corrections overwrite the current result record in a controlled way or create a superseding result record. Either approach can work if governance is explicit.

## 4. GradingRule

### Purpose
Represents the grading policy used to interpret marks into grades and grade points.

### Primary Responsibility
- grade boundaries
- grading scale semantics
- versioned interpretation of marks

### Suggested Core Fields
- `id` UUID primary key
- `code`
- `name`
- `grading_scale_type`
- `effective_start_date`
- `effective_end_date`
- `status`
- `rule_definition_reference`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- grading rules must be version-aware
- institutions must define whether a rule applies by course, program, level, or offering context
- old grading rules must remain referenceable for historical results

### Notes
Grade boundaries themselves may live in child structures or structured policy metadata. The exact physical design can be refined later, but the versioned rule concept must be explicit now.

## Assessment Structure Guidance

## 1. Component Weighting
The institution should define whether:

- all components total exactly 100 percent
- some components are optional or conditional
- some components must be passed independently of total mark

This should be documented before implementation.

## 2. Offering-Level Versus Course-Level Component Setup
You should decide whether assessment components are:

- defined per offering each semester
- inherited from a reusable template
- copied from course defaults and then adjusted per offering

Recommended architectural position:
Allow offering-level control, even if templates exist, because real delivery often varies slightly by semester.

## 3. Practical and Mixed Assessment
Where theory and practical are distinct, decide whether:

- each gets separate components under one offering
- separate offerings are assessed independently
- practical pass/fail rules affect the overall result separately

## Mark Entry and Moderation Guidance

## 1. Mark Entry Workflow
Typical flow may include:

1. draft entry
2. submission by lecturer
3. moderation or verification
4. approval
5. locking

Not every institution uses all stages, but the pattern should be explicit.

## 2. Moderation
The platform should support moderated marks where policy allows.

Important rule:
Moderation should be auditable and should not erase the fact that a change occurred.

## 3. Locking
After approval or publication, ordinary editing should be blocked.

If corrections are needed later, they should go through:

- controlled unlock workflow
- superseding record logic
- formal correction approval

## Result Computation Guidance

## 1. Result Inputs
Final result should be derived from:

- component marks
- weighting rules
- grading rule
- institutional exception policy

## 2. Result Status Versus Publication Status
These must not be collapsed into one field.

Examples:

- academically passed but not yet published
- failed but withheld
- supplementary decision approved but not yet released

## 3. Special Outcomes
The model must support outcomes such as:

- incomplete
- deferred
- supplementary
- withheld
- cancelled
- absent

Even if not all are implemented immediately, the system should not assume only pass or fail.

## Grading Policy Guidance

## 1. Grade Boundaries
Grade boundaries should be version-aware and historically preserved.

Examples:

- A, B+, B
- pass, fail
- distinction, credit, pass, fail

## 2. Grade Points
If GPA or CGPA matters, result records should preserve grade point interpretation explicitly or in a reliably derivable way.

## 3. Program-Specific or Level-Specific Rules
Some institutions use different grading rules for:

- postgraduate versus undergraduate
- pass/fail practicum
- thesis or research work
- foundation or certificate levels

The grading rule design must allow this.

## Publication and Correction Guidance

## 1. Result Approval
A final result should normally be approved before publication.

Approving actors may include:

- lecturer
- department board
- faculty board
- examinations office

The exact workflow may vary, but the approval concept must be explicit.

## 2. Publication
Publication should be a distinct institutional event.

This matters because:

- not all approved results are instantly visible to students
- official release timing may be controlled
- reporting and transcripts may depend on publication state

## 3. Corrections
Result corrections should preserve history.

Recommended approaches:

- superseding result record
- controlled correction state
- audit-linked amendment process

Do not silently rewrite published academic truth.

## Advanced Extensions and Known Gaps
The current Phase 5 model is strong enough for a serious first implementation, but some institutions may eventually need additional controls.

## 1. Grade Boundary Detail Structure
You may later need a child structure for explicit grade boundaries.

Possible future objects:

- `GradingRuleBand`
- `GradeBoundary`

This becomes useful when scales are complex or versioned in detail.

## 2. Assessment Templates
Where many offerings reuse the same structure, institutions may later need:

- `AssessmentTemplate`
- `AssessmentTemplateComponent`

## 3. Result Amendment Records
If correction history must be strongly formalized, institutions may later need:

- `ResultAmendment`
- `MarkCorrectionRequest`

## 4. Supplementary and Deferred Workflow Records
If supplementary and deferred cases become operationally complex, later objects may be required:

- `SupplementaryEligibility`
- `DeferredAssessmentRecord`

## 5. Result Board or Approval Session Records
Some institutions formally approve results through academic boards.

Possible future objects:

- `ResultApprovalSession`
- `BoardDecisionRecord`

## 6. Attendance or Eligibility Linkage
If exam eligibility depends on attendance or finance status, later phases may require stronger integration between result publication and governance decisions.

## 7. Component Pass Rules and Mandatory Component Logic
Some institutions require certain assessment components to be passed independently of the total aggregated score.

Examples:

- final exam must be passed separately
- practical must be passed separately
- project component must be completed before grade release

Possible future approaches:

- stronger rule fields on `AssessmentComponent`
- dedicated component pass policy structures

Reason this matters:
Total score alone may not be enough to determine a valid academic result.

## 8. Result Amendment and Correction Workflow Detail
The current model supports correction conceptually, but some institutions need a stronger structured workflow.

Examples:

- correction request raised
- correction reviewed
- correction approved
- result superseded
- transcript reissue triggered

Possible future objects:

- `ResultAmendment`
- `MarkCorrectionRequest`
- `ResultCorrectionApproval`

Reason this matters:
Correction history often becomes a major governance issue once results have already been published or transcripts issued.

## 9. Supplementary and Deferred Process Detail
Statuses alone may not be sufficient where supplementary and deferred cases involve a full operational process.

Examples:

- supplementary eligibility decision
- deferred approval and reason capture
- scheduled supplementary attempt
- deferred assessment completion

Possible future objects:

- `SupplementaryEligibility`
- `DeferredAssessmentRecord`
- `SupplementarySchedulingRecord`

Reason this matters:
These cases usually affect progression, exam access, and final result closure.

## 10. GPA / Aggregate Contribution Rules
Some results may not contribute equally to GPA, CGPA, or award classification.

Examples:

- audit courses excluded from GPA
- pass/fail practicum excluded from grade-point average
- retake result replaces prior attempt for GPA
- repeated failed attempt still counts in institutional analytics

Possible future approaches:

- result-level contribution flags
- explicit GPA contribution policy
- supersession rules for repeated attempts

Reason this matters:
Academic aggregates often behave differently from transcript display logic.

## 11. Result Versioning Strategy
The current phase allows either controlled overwrite or superseding records, but institutions should eventually choose a stronger explicit strategy.

Possible approaches:

- one result row updated under strict audit
- immutable result versions with superseding records
- current-result pointer plus historical versions

Reason this matters:
Transcript accuracy, audit, and correction governance all depend on this decision.

## 12. Result Approval and Publication Batches
Some institutions approve or publish results in grouped batches rather than as isolated records.

Examples:

- by course offering
- by department
- by semester
- by faculty board session

Possible future objects:

- `ResultApprovalBatch`
- `ResultPublicationBatch`

Reason this matters:
Batch governance can become critical for rollback, release timing, approvals, and audit reporting.

## 13. Missing, Absent, Malpractice, and Nullification Distinctions
Many institutions need sharper separation between special non-standard academic outcomes.

Examples:

- absent
- missing mark
- script missing
- academic malpractice
- nullified result
- pending moderation

Possible future approaches:

- richer result status vocabularies
- incident-linked academic outcome records

Reason this matters:
These are not academically equivalent cases and should not be collapsed carelessly under generic failure states.

## Examination timetable and repeat sittings

The application records assessment outcomes and course attempts. The staff
Exams workspace supports one regular and one special window per calendar
semester. Staff can schedule a component in an active venue, publish a
nonempty draft timetable, and print either timetable using the shared layout.
Draft changes and publication are audited. A venue cannot host overlapping
sittings, including across regular and special windows. Staff enter the
actual dates inside the semester, so the first-month convention for special
exams is a scheduling choice.

Candidate requests now reference the original course attempt and use the
shared approval queue. A failed attempt approved for a retake creates a new
linked retake attempt and can only be placed in a matching regular sitting.
An incomplete, deferred or in-progress attempt approved for a missed or
special exam keeps the original attempt and can only use a matching special
sitting. Approved candidates may wait for placement. Booking checks the
shared course group, venue capacity, overlapping student bookings and one
active request per exam obligation. Staff can print the booked attendance
list for either timetable.

Automatic placement of ordinary eligible registrations, invigilator clashes,
evidence documents, rescheduling and cancellation, absence recording and
personal student schedules remain open.

### Exam windows

- Schedule two windows for each calendar semester: regular and special or
  deferred. The special exam window normally falls in the first month of the
  new semester. The examinations office enters the actual dates.
- Retake candidates join the next scheduled regular sitting for the same
  course or its shared delivery group. Their candidate record identifies them
  as retaking the exam.
- Staff prepare drafts and publish separate regular and special exam
  timetables. Restrict access to application reasons and evidence.

### Sittings and candidate workflow

- Assessment owns exam windows, sittings and candidate rosters. A sitting
  identifies the assessment component or paper, date, time and venue.
  Teaching supplies venue and shared offering information through contracts.
  Keep the scheduling semester distinct from the student’s original course
  semester so a deferred exam can be held in a later semester.
- For a regular exam, combine eligible registrations for the offering with
  approved retake candidates. Programme codes taught and examined together
  use one paper, sitting and marksheet. Each student’s record keeps their
  own course code.
- For a special or missed exam, the student requests a sitting against the
  missed component and original attempt. Staff review the reason and any
  required evidence, record the decision, and book approved candidates.
  The default is to complete the original attempt, subject to university policy.
- For an exam-only retake, staff approve eligibility against a prior attempt.
  Create a linked retake attempt, preserve the original record, and book
  the candidate into the next regular sitting. If a regular sitting has yet
  to be scheduled, keep the approved candidate pending placement. A full
  course repeat follows course registration. Grade treatment, evidence and
  any fee gates remain policy choices.

### Scheduling checks and publication

- Check room capacity and overlapping venue, invigilator and student bookings
  across all exam windows. Recheck before publishing and after roster or
  scheduling changes. Allow one active booking per student and exam obligation.
- Record absences against the sitting and preserve history when a sitting
  moves or is cancelled. Audit approvals, publication and schedule changes.
- Reuse existing UI and the shared print layout for exam timetables,
  personal candidate schedules and staff attendance lists. Students see the
  course code, date, time, venue and schedule status.

## Minimum Integrity Rules
These should be treated as non-negotiable.

- no mark without valid attempt and component context
- no result without valid attempt context
- raw marks and final results must remain distinguishable
- grading rule used for interpretation must remain historically traceable
- published or locked result states must not be casually editable
- moderation and correction actions must be auditable

## PostgreSQL Implementation Guidance
PostgreSQL implementation guidance:

- keep result computation logic in application services
- compute grades in application services, never in stored procedures
- keep mark and result workflow behaviour in application services
- use controlled strings or lookup references for statuses

## Suggested Implementation Order Within Phase 5
Implement in the following sequence:

1. `GradingRule`
2. `AssessmentComponent`
3. `Mark`
4. `Result`

Reason:

- grading policy must exist before final results are interpreted
- component structure must exist before marks are captured
- marks must exist before result calculation and publication

## Expected Deliverables
By the end of this phase, the project should produce:

- an assessment ERD
- mark entry and moderation workflow
- result approval and publication workflow
- grading policy definition
- correction and audit policy for academic outcomes

## Open Decisions To Resolve Before Physical Implementation

### Assessment Structure
- Are components defined per offering, per course, or from reusable templates?
- Must all component weights total exactly 100 percent?
- Can some components be mandatory pass components regardless of total score?

### Mark Governance
- Is moderation allowed, required, or optional?
- Are raw and adjusted marks both persisted?
- When are marks locked?

### Result Logic
- Does every attempt always generate exactly one result?
- How are incomplete, deferred, absent, supplementary, and withheld cases represented?
- Are corrected results overwritten or superseded?

### Grading Policy
- Are grading rules uniform across the institution or context-specific?
- How are grade boundaries versioned?
- How are pass/fail or practicum-only rules handled?

### Publication
- Who approves results?
- Who publishes results?
- What should students see before and after publication?

## Exit Criteria
Do not proceed to Phase 6 until:

- assessment structure is clearly defined
- marks and results are clearly separated
- grading rules are version-aware
- moderation and correction governance is documented
- publication workflow is explicit
- UUID rules and the PostgreSQL target are preserved
- the model is credible as the source of truth for transcript and progression logic

## Recommended Next Action
After this phase is approved, proceed to Phase 6 and define the financial side of student lifecycle through:

- `FeeType`
- `FeeStructure`
- `ChargeRule`
- `Invoice`
- `InvoiceItem`
- `Payment`
- `PaymentAllocation`

That phase will connect institutional charges and payments to the academic and administrative workflows already defined.
