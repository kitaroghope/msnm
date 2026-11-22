# Phase 7: Policy and Graduation

## Purpose
This phase defines how the institution interprets source records from the academic, assessment, and finance domains in order to make formal control decisions.

These decisions include:

- whether a student may access examinations
- whether the student is in good academic standing
- whether the student is progressing appropriately
- whether the student is eligible for graduation
- whether a final graduation decision has been approved

This phase must be designed carefully because it sits above multiple source domains. It should consume authoritative records, not replace them.

The goal is not merely to encode rules. The goal is to make policy evaluation reproducible, explainable, auditable, and institutionally governable.

## Relationship To Earlier Phases
This phase depends directly on:

- Phase 0 for user, staff, workflow, and approval foundations
- Phase 1 for domain boundaries and source-of-truth discipline
- Phase 2 for student, enrollment, and semester context
- Phase 2b for workflow, audit, document, notification, and cross-cutting governance patterns
- Phase 3 for curriculum obligation and specialization context
- Phase 4 for registration, attempts, and operational academic activity
- Phase 5 for results, grading, and academic performance outcomes
- Phase 6 for debt position, payment clearance, and financial status

This phase should read from those domains without becoming the new source of truth for them.

## Phase Scope
This phase covers the following policy and governance objects:

- `ExamAccessRule`
- `ExamEligibility`
- `AcademicStanding`
- `ProgressEvaluation`
- `GraduationDecision`

## Phase Objectives
At the end of this phase, the system should be able to answer:

- what rules determine exam access
- whether a student currently meets those rules
- what academic standing the student holds
- whether the student is progressing, repeating, probating, or otherwise under academic decision
- whether the student has met graduation requirements
- whether the institution has approved the final graduation outcome

## Why This Phase Is High Risk
Policy and graduation are dangerous areas to model casually because they can appear simple while depending on many other domains.

Poor modeling here causes:

- hidden hardcoded business rules scattered across the system
- conflicting outcomes between departments
- inability to explain why a student was blocked or approved
- unreliable graduation checks
- governance disputes due to missing evaluation history

This phase must therefore enforce strong separation between:

- rule definition
- evaluated outcome
- final governance decision

## Architectural Constraints
This phase must preserve the project-wide rules already established.

### 1. UUID-only primary keys
All persistent tables in this phase must use UUID primary keys.

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively (decision recorded in `phase-1 domain boundaries.md` §3).

This means:

- policy evaluation logic stays in application services; there is no database-side rule engine
- rule parameters may be stored as `jsonb`, but the evaluation itself is code
- statuses and controlled vocabularies remain constrained strings, not native enums
- evaluation results are persisted as explainable records, not recomputed silently at read time

### 3. Policy must consume source records, not replace them
This phase is not the ledger of academics, finance, or assessment.

Architectural rule:

- finance remains the source of financial truth
- assessment remains the source of result truth
- curriculum remains the source of academic obligation
- policy consumes these sources to produce control decisions

### 4. Evaluations and final decisions are not the same thing
An evaluated outcome may recommend or indicate something, but institutional approval may still be needed.

Architectural rule:

- evaluation is analytical or rule-driven output
- decision is governed institutional action

This distinction matters especially for graduation and progression.

## Core Policy Modeling Principles

### 1. Separate policy definitions from policy outcomes
`ExamAccessRule` defines the policy.

`ExamEligibility`, `AcademicStanding`, and `ProgressEvaluation` represent evaluated outcomes under those policies.

`GraduationDecision` represents a governed decision rather than only a computed status.

### 2. Preserve evaluation explainability
The institution should always be able to explain:

- which rule set was applied
- which source records were considered
- when the evaluation occurred
- why the outcome was produced

### 3. Preserve history when rules change
Policy changes over time.

Architectural rule:
Do not allow a later rule change to erase the explainability of earlier eligibility, standing, progression, or graduation decisions.

### 4. Keep outcome state separate from approval state
The fact that a student appears eligible does not automatically mean the institution has approved or published that conclusion.

This matters for:

- graduation
- progression board decisions
- withheld results affecting standing
- exam access under manual override

## Core Entity Definitions

## 1. ExamAccessRule

### Purpose
Represents a rule set that determines whether a student may access an examination or equivalent final assessment opportunity.

### Primary Responsibility
- policy definition for exam access
- linking institutional control conditions to exam eligibility evaluation

### Suggested Core Fields
- `id` UUID primary key
- `code`
- `name`
- `rule_scope`
- `rule_type`
- `effective_start_date`
- `effective_end_date`
- `status`
- `description`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `rule_scope` Examples
- institution_wide
- program
- course_offering
- semester

### Recommended `rule_type` Examples
- finance_clearance
- attendance_threshold
- registration_required
- result_required_prerequisite

### Required Business Rules
- rule meaning must be explicit and documented
- rule effective periods must be coherent
- rules should be version-aware where institutional policy changes

### Notes
This object defines policy, not student outcome.

## 2. ExamEligibility

### Purpose
Represents the evaluated result of applying exam access rules to a student in a specific context.

### Primary Responsibility
- student-specific exam access outcome
- preserving why the student was eligible, blocked, or conditionally allowed

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `semester_id`
- `course_offering_id` where relevant
- `exam_access_rule_id`
- `eligibility_status`
- `evaluation_date`
- `evaluation_reason`
- `is_override`
- `override_reason`
- `approved_by`
- `approved_at`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `eligibility_status` Examples
- eligible
- ineligible
- conditionally_eligible
- pending
- overridden

### Required Business Rules
- eligibility outcome must be traceable to source context
- override behavior must be auditable
- ineligibility reasons should be explainable and not hidden in vague text

### Notes
Depending on the institution, exam eligibility may be stored as an evaluated snapshot or calculated live. If stored, preserve evaluation history.

## 3. AcademicStanding

### Purpose
Represents the student's academic standing under institutional policy.

### Primary Responsibility
- capturing a governed interpretation of academic performance state
- supporting warnings, probation, or good-standing decisions

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `semester_id`
- `standing_status`
- `effective_date`
- `evaluation_reference`
- `evaluation_reason`
- `approved_by`
- `approved_at`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `standing_status` Examples
- good_standing
- warning
- probation
- suspended
- withdrawn
- cleared

### Required Business Rules
- academic standing should be tied to a clear evaluation context
- standing changes must preserve historical sequence
- final standing meaning should be institutionally documented

### Notes
Some institutions may treat standing as an outcome of progress evaluation; others may keep it as a separately governed object. This phase allows either, as long as boundaries are explicit.

## 4. ProgressEvaluation

### Purpose
Represents the institution's evaluation of whether a student is progressing appropriately through academic requirements.

### Primary Responsibility
- progression analysis
- identifying continuation, repeat, probation, deferment, or exclusion conditions
- preserving evaluation history over time

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `semester_id`
- `evaluation_status`
- `evaluation_date`
- `evaluation_reason`
- `result_summary`
- `approved_by`
- `approved_at`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `evaluation_status` Examples
- progressing
- conditional_progress
- repeat_required
- probation
- exclusion_recommended
- completed

### Required Business Rules
- progress evaluation must be explainable from curriculum, result, and policy context
- stored evaluations must preserve the timing and basis of the judgment
- evaluation outcome and final administrative action should not be confused

### Notes
This object should be able to support both semester-based and milestone-based progression models depending on institutional policy.

## 5. GraduationDecision

### Purpose
Represents the formal institutional decision on whether a student is cleared for graduation.

### Primary Responsibility
- final graduation governance
- preserving approval context and outcome
- recording final institutional decision rather than only calculated readiness

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `decision_status`
- `decision_date`
- `decision_reason`
- `approved_by`
- `approved_at`
- `graduation_period_reference`
- `classification_reference`
- `remarks`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `decision_status` Examples
- eligible_for_review
- approved
- conditionally_approved
- pending
- rejected
- deferred

### Required Business Rules
- graduation decision must be traceable to curriculum completion, results, and policy requirements
- final approval should remain auditable
- graduation decisions should not overwrite the academic records they depend on

### Notes
Graduation is never only a calculation. It is an institutional decision informed by calculation and policy review.

## Policy Evaluation Guidance

## 1. Live Evaluation Versus Stored Evaluation
The institution should decide which outcomes are:

- computed live on demand
- stored as snapshots
- stored only once formally approved

Recommended architectural position:

- use source records as truth
- store evaluated outcomes where governance, audit, or time-sensitive institutional decisions require historical preservation

## 2. Rule Explainability
Every policy outcome should ideally be explainable through:

- source records considered
- rule set applied
- evaluation date
- evaluator or approving authority

## 3. Override Governance
Some policy outcomes may allow manual override.

Examples:

- temporary exam access approval
- progression exception
- graduation conditional approval

Important rule:
Overrides must be auditable and should require explicit reason and authority.

## Exam Eligibility Guidance

## 1. Common Input Domains
Exam eligibility may depend on:

- semester registration validity
- course registration status
- attendance thresholds
- finance clearance
- prerequisite or attempt conditions
- disciplinary or governance flags

## 2. Scope of Evaluation
The institution should decide whether exam eligibility is determined at:

- semester level
- course offering level
- exam event level

## 3. Timing
Eligibility may be checked:

- continuously
- before exam timetable release
- at exam access time
- after late finance settlement cutoffs

This timing must be explicit.

## Academic Standing Guidance

## 1. Typical Inputs
Academic standing may depend on:

- semester GPA or equivalent
- cumulative GPA or equivalent
- failed course count
- repeated attempts
- progression board decisions

## 2. Standing History
Standing should remain historically preserved because it may affect:

- future progression
- sponsorship or support
- disciplinary review
- institutional reporting

## Progression Guidance

## 1. Progress Evaluation Inputs
Progression commonly depends on:

- curriculum requirements completed
- accumulated credits
- results and grade points
- repeats and retakes
- institutional thresholds

## 2. Progress Outcome Types
Common outcome meanings may include:

- continue normally
- continue conditionally
- repeat semester or year
- probation
- discontinue or exclude
- complete academic requirements

## 3. Semester Versus Stage-Based Progression
The institution should define whether progression is evaluated:

- every semester
- every academic year
- at defined stage milestones

The model should support whichever approach the institution uses.

## Graduation Guidance

## 1. Graduation Is a Composite Decision
Graduation readiness may depend on:

- curriculum completion
- specialization completion
- passing all mandatory requirements
- GPA or classification rules
- finance clearance where policy requires it
- disciplinary or governance clearance

## 2. Evaluation Versus Approval
There may be a difference between:

- system-detected eligibility for review
- board-approved graduation clearance

This distinction must remain explicit.

## 3. Graduation Period and Publication
Institutions often need to tie graduation decisions to:

- academic year
- ceremony period
- clearance cycle
- graduation list publication

This should be preserved where relevant.

## Advanced Extensions and Known Gaps
The current Phase 7 model is strong enough for a serious first implementation, but some institutions may later require additional governance depth.

## 1. Policy Rule Detail Structures
If rules become more configurable and less code-driven, later support may be needed for detailed rule definitions.

Possible future objects:

- `PolicyCondition`
- `PolicyRuleVersion`
- `PolicyActionDefinition`

Reason this matters:
Explainability becomes much stronger when evaluated outcomes can point to the exact versioned rule definition that was applied.

## 2. Evaluation Evidence or Explanation Records
Some institutions may later need explicit structured evidence behind outcomes.

Possible future objects:

- `EvaluationEvidence`
- `PolicyEvaluationDetail`

Reason this matters:
Statuses alone may not explain why a student was blocked, warned, probated, or approved.

## 2b. Override Records
Overrides are acknowledged in the current core model, but some institutions may later require a more formal override structure.

Possible future objects:

- `PolicyOverride`
- `EligibilityOverrideRecord`
- `GraduationExceptionApproval`

Reason this matters:
High-stakes institutional exceptions should not live only in generic text fields.

## 3. Progression Board or Senate Decision Records
If progression and graduation decisions are formally approved in committees, later support may be needed for:

- `DecisionSession`
- `DecisionAgendaItem`
- `BoardResolution`

Reason this matters:
Formal governance often occurs in grouped board or senate sessions rather than as isolated per-student actions.

## 4. Graduation Checklist Detail
If graduation checking becomes more operationally detailed, the institution may later need:

- `GraduationChecklistItem`
- `GraduationClearanceRecord`

## 4b. Graduation Evaluation Before Final Decision
Some institutions may later want a formal intermediate object between raw source analysis and final graduation approval.

Possible future objects:

- `GraduationEvaluation`
- `GraduationChecklistResult`

Reason this matters:
This separates system-detected readiness from final institutional graduation approval.

## 5. Hold and Clearance Domains Beyond Finance
If exam access or graduation requires other forms of institutional clearance, later support may be needed for:

- library clearance
- hostel clearance
- disciplinary hold
- administrative hold

Possible future object:

- `StudentHold`

Reason this matters:
Multiple governance domains often converge into a common hold/clearance model.

## 6. Notification and Publication Workflow Detail
If policy outcomes trigger communication, later support may be needed for:

- graduation approval notifications
- probation notifications
- exam ineligibility alerts

## 7. Rule Precedence and Scope Resolution
Where multiple policies can apply at once, the institution may later need explicit rule resolution behavior.

Examples:

- institution-wide rule plus program-specific rule
- semester-level rule plus course-specific exception
- normal rule plus approved override

Possible future approaches:

- precedence definitions
- most-specific-rule resolution
- layered rule composition policy

Reason this matters:
Rule conflicts are common once policy configuration becomes richer.

## 8. Outcome Validity Periods
Some policy outcomes may need explicit validity periods rather than only an evaluation date.

Examples:

- probation valid for one semester
- exam override valid for one sitting
- conditional graduation clearance expires if unmet conditions remain

Possible future approaches:

- add effective start/end fields to policy outcomes
- introduce validity metadata structures

Reason this matters:
Not all governance outcomes remain valid indefinitely.

## 9. Appeal and Review Workflow
Students or institutional actors may later need a structured way to challenge policy outcomes.

Examples:

- appeal exam ineligibility
- appeal progression exclusion
- request review of graduation rejection

Possible future objects:

- `PolicyAppeal`
- `DecisionReviewRequest`

Reason this matters:
If review and appeal processes are real, they should not remain entirely outside the system.

## 10. Evaluation Cycles and Policy Runs
Where outcomes are computed in batches, institutions may later need a stronger operational anchor for evaluation periods.

Possible future objects:

- `EvaluationCycle`
- `PolicyRun`

Reason this matters:
This can help with reproducibility, reruns, and audit of periodic policy processing.

## Minimum Integrity Rules
These should be treated as non-negotiable.

- no policy outcome should exist without traceable source context
- policy outcomes must not replace academic, finance, or assessment source records
- overrides must be explicitly reasoned and auditable
- graduation decisions must remain explainable from underlying academic and policy context
- evaluation timing and rule context should be historically preservable

## PostgreSQL Implementation Guidance
PostgreSQL implementation guidance:

- keep policy evaluation logic in application services
- keep policy evaluation in application services; there is no database rule engine
- use constrained status fields and controlled vocabularies
- keep auditability and explainability in application records rather than engine-specific features

## Suggested Implementation Order Within Phase 7
Implement in the following sequence:

1. `ExamAccessRule`
2. `ExamEligibility`
3. `ProgressEvaluation`
4. `AcademicStanding`
5. `GraduationDecision`

Reason:

- policy definitions must exist before evaluated outcomes
- progression context often informs standing
- graduation decision should come only after broader academic-policy evaluation structure is understood

## Expected Deliverables
By the end of this phase, the project should produce:

- a policy model
- a rule evaluation strategy
- exam eligibility policy definition
- progression and standing policy definition
- graduation checklist and decision flow

## Open Decisions To Resolve Before Physical Implementation

### Rule Strategy
- Which rules are computed live and which are stored as snapshots?
- How configurable versus code-driven should policy logic be?

### Exam Access
- Is exam eligibility evaluated per course, per semester, or per exam event?
- Which domains can block exam access: finance, attendance, registration, discipline, or others?

### Academic Standing
- What standing categories are institutionally valid?
- Is standing purely computed or board-approved?

### Progression
- Is progression semester-based, year-based, or milestone-based?
- Which thresholds lead to warning, probation, repeat, or exclusion?

### Graduation
- Is graduation determined automatically, manually, or through a mixed workflow?
- Which clearances are mandatory before final approval?
- Who is the final approving authority?

## Exit Criteria
Do not proceed to Phase 8 until:

- rule definitions and evaluated outcomes are clearly separated
- policy outputs are traceable to source records
- override governance is documented
- progression, standing, and graduation concepts are clearly defined
- UUID rules and the PostgreSQL target are preserved
- the model is credible for institutional decision-making and official clearance

## Recommended Next Action
After this phase is approved, proceed to Phase 8 and define the institutional output layer through:

- `Transcript`
- `Report`

That phase will turn authoritative academic, finance, and policy outcomes into official and operational outputs without becoming the underlying source of truth.
