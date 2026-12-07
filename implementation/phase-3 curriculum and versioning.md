# Phase 3: Curriculum and Versioning

## Purpose
This phase defines the academic obligation model of the institution. It determines what a student is expected to study, under which rules, under which version of those rules, and how that obligation changes over time.

This phase is one of the most important in the entire platform. If curriculum is modeled weakly, the system will fail later in registration validation, prerequisite enforcement, result interpretation, progression checks, transcript generation, and graduation decisions.

This is not just a course catalog exercise. It is the academic rules engine foundation for the institution.

## Relationship To Earlier Phases
This phase depends directly on:

- Phase 0 for admissions and student origin context
- Phase 1 for domain ownership and architectural boundaries
- Phase 2 for `Student`, `Program`, `AcademicYear`, `Semester`, and `ProgramEnrollment`
- Phase 2b for workflow, audit, and cross-cutting architectural rules

This phase begins after a student exists in the academic system. It defines what that student is required to complete academically.

## Phase Scope
This phase covers the following curriculum-domain objects:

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

## Phase Objectives
At the end of this phase, the system should be able to answer:

- which curriculum applies to a student
- which version of the curriculum applies
- which course units belong to a program structure
- which requirements are general, cognate, core, elective, major, minor, or other grouped obligations
- which major or minor structure applies to the student
- whether one course may replace or be equivalent to another
- how an older curriculum is transitioned to a newer one
- how requirement completion can later be evaluated consistently

## Why This Phase Is High Risk
Curriculum errors are often invisible until late in the student lifecycle. By the time they are noticed, they affect:

- registration permissions
- result interpretation
- progression checks
- transcript contents
- graduation decisions

The most common institutional failures in academic systems are:

- students not tied to explicit curriculum versions
- curriculum edits applied retroactively to historical students
- replacement and equivalence logic handled informally
- major and minor requirements mixed into flat course lists
- elective requirements modeled without clear counting rules

This phase exists to prevent those failures.

## Architectural Constraints
This phase must preserve the project-wide rules already established.

### 1. UUID-only primary keys
All persistent tables in this phase must use UUID primary keys.

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively (decision recorded in `phase-1 domain boundaries.md` §3).

This means:

- statuses, requirement types, and unit types remain constrained strings or lookup tables, not native enums
- rule logic stays in the application layer
- curriculum evaluation (requirement counting, prerequisite checking) belongs in application services, never in stored procedures
- PostgreSQL features (`jsonb` where a snapshot is genuinely useful, `gen_random_uuid()` defaults) are used deliberately and documented where introduced

### 3. Version preservation
Curriculum versions must be treated as historical academic truth.

Architectural rule:
Once students are assigned to a curriculum version, that version must not be casually mutated in a way that changes historical academic obligation.

### 4. Source-of-truth discipline
Curriculum structure defines expectation, not performance.

Architectural rule:

- curriculum tells you what should be completed
- attempts, marks, and results tell you what was actually done
- progression and graduation later compare those two worlds

## Core Curriculum Modeling Principles

### 1. Separate curriculum identity from curriculum version
`Curriculum` and `CurriculumVersion` must be distinct.

Why:

- the curriculum concept may remain the same while rules evolve
- students must be attached to the correct historical rule set
- institutions often revise requirements without creating a completely new program identity

### 2. Student obligation must always be version-specific
A student must never be treated as following a program's "current" curriculum implicitly.

Architectural rule:
Student academic obligation should always be traceable to a specific `CurriculumVersion`.

### 3. Requirement blocks must be explicit
Do not flatten all course units directly under a curriculum and assume meaning later.

You need explicit structures for:

- general courses
- cognate courses
- core requirements
- major requirements
- minor requirements
- electives
- special institutional blocks

### 4. Course relationships must be modeled explicitly
Do not encode prerequisite, replacement, or equivalence behavior as informal text notes.

These are different concepts and need different structures.

### 5. Old curriculum handling must be formal
When students move from one curriculum version to another, the transition must be recorded explicitly.

Do not "fix" old students by silently reassigning them to the current curriculum.

### 6. Specialization must be attached to curriculum logic, not only to the student profile
A major or minor is not merely descriptive. It changes academic obligation and therefore must connect to curriculum requirements.

## Core Entity Definitions

## 1. Curriculum

### Purpose
Represents the long-lived academic structure associated with a program or academic offering family.

This is the conceptual curriculum container, not the student-bound historical ruleset.

### Primary Responsibility
- curriculum identity
- program linkage
- high-level academic structure ownership

### Suggested Core Fields
- `id` UUID primary key
- `program_id`
- `code`
- `name`
- `description`
- `status`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- a curriculum should normally belong to a valid program
- curriculum code should be unique according to institutional policy
- curriculum should remain stable even when versions change

### Notes
Think of `Curriculum` as the academic rule family, while `CurriculumVersion` is the exact rule edition.

## 2. CurriculumVersion

### Purpose
Represents a specific version of a curriculum that can be assigned to students.

### Primary Responsibility
- versioned academic obligation
- effective academic structure for a given period or cohort
- traceable change history of requirements

### Suggested Core Fields
- `id` UUID primary key
- `curriculum_id`
- `version_code`
- `version_name`
- `effective_start_date`
- `effective_end_date`
- `status`
- `change_summary`
- `approval_reference`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- each version must belong to a valid curriculum
- version identity must be unique within the curriculum
- effective dates must be coherent
- once assigned to students, the version should be treated as historically controlled

### Notes
It is acceptable to create a new version for changes that would otherwise alter student obligations retroactively.

## 3. StudentCurriculumAssignment

### Purpose
Represents the specific curriculum version assigned to a student.

This is one of the most important academic-truth records in the system.

### Primary Responsibility
- binding a student to a curriculum version
- preserving academic obligation history
- enabling later progression and graduation checks

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `curriculum_version_id`
- `assignment_date`
- `status`
- `assignment_reason`
- `is_current`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- each assignment must reference a valid student and curriculum version
- where program enrollment is used, it must match the same student context
- a student should normally have one current curriculum assignment per active program enrollment
- new assignments should preserve prior assignment history

### Notes
Do not infer a student's curriculum version only from admission year or program defaults once the system is in production. Store it explicitly.

## 4. CurriculumTransition

### Purpose
Represents a formal move from one curriculum version to another for a student or cohort.

### Primary Responsibility
- old-curriculum handling
- controlled academic rule migration
- preserving why and when a transition occurred

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `from_curriculum_version_id`
- `to_curriculum_version_id`
- `transition_date`
- `reason`
- `approval_status`
- `approved_by`
- `approved_at`
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- transition must preserve both source and target curriculum version
- transition should be approved through institutional workflow where required
- transition should not destroy the student's prior curriculum assignment history

### Notes
This object should not exist only for manual exceptions. It is the formal mechanism for structured curriculum migration.

## 5. CourseUnit

### Purpose
Represents an academic unit that may appear within one or more curriculum versions.

Examples:

- Introduction to Programming
- Mathematics for Scientists
- Research Methods

### Primary Responsibility
- course identity
- academic credit and descriptive structure
- reusable catalog definition

### Suggested Core Fields
- `id` UUID primary key
- `code`
- `title`
- `short_title`
- `credit_units`
- `contact_hours`
- `course_level`
- `description`
- `status`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- course code should be unique according to institutional policy
- retired courses must remain referenceable historically
- course units must not be deleted if referenced by curriculum, attempts, or transcript logic

### Notes
`CourseUnit` is catalog data. Delivery, teaching, and attempts belong to later phases.

### Programme semester plans and shared course units

- Programme and curriculum setup is available to signed-in staff initially.
  Do not tie the workflow to the Head of Department position. Keep access
  checks separate from the academic rules so a permission can narrow access
  later without changing programme or curriculum records.
- Place a course unit in a year and semester of a specific curriculum version.
  Its planned study semester belongs to the curriculum, since the same unit
  can be taught at different points in different programmes.
- Model aliases for a shared class with a nullable `parent_course_unit_id`
  that references `course_units.id`. A unit with no parent is a scheduling
  parent or a standalone unit. A child points directly to a parent. Reject
  self-links and links to another child.
- Keep each programme's own unit code and title in its curriculum. A parent
  can also be a programme unit where it is explicitly listed. The parent
  groups units for shared teaching and exams. Credit recognition continues to
  follow separate university rules.

The catalogue now records each child’s parent, and draft curriculum versions
can place units by study year and semester. Earlier requirement links without
a period appear as unassigned. The registry can view and print the plan. The
current workspace uses the existing curriculum and registrar permissions.
Shared timetable and exam delivery belong to the Teaching and Assessment
workflows.

## 6. Prerequisite

### Purpose
Represents an academic dependency rule between course units.

### Primary Responsibility
- prerequisite enforcement metadata
- dependency structure between units

### Suggested Core Fields
- `id` UUID primary key
- `course_unit_id`
- `required_course_unit_id`
- `rule_type`
- `minimum_grade`
- `minimum_mark`
- `notes`
- `status`
- `created_at`
- `updated_at`

### Required Business Rules
- prerequisite relationships must be explicit
- self-reference should be invalid
- **circular prerequisite chains must be blocked at save time** — the service layer must detect cycles when a prerequisite is added and reject the operation with a validation error listing the cycle path

### Cycle Detection Policy (Resolved)
When a prerequisite is added to a CourseUnit:
1. Build a directed graph of prerequisite relationships for the curriculum version
2. Run cycle detection (depth-first traversal from the target course)
3. If a cycle is detected, reject the save and return a validation error identifying the cycle
4. This check must run synchronously at save time, not asynchronously

### Notes
Prerequisites may later require more sophisticated grouping logic, but start with explicit unit-to-unit relationships and well-documented rule types.

## 7. CourseUnitReplacement

### Purpose
Represents a rule that one course unit replaces another in a curriculum context.

### Primary Responsibility
- handling discontinued or superseded courses
- preserving academic substitution logic

### Suggested Core Fields
- `id` UUID primary key
- `replaced_course_unit_id`
- `replacement_course_unit_id`
- `effective_start_date`
- `effective_end_date`
- `reason`
- `status`
- `created_at`
- `updated_at`

### Required Business Rules
- replacement should preserve directionality
- replacement is not necessarily the same as equivalence
- replacement logic should be time-aware where institutional policy requires it

### Notes
Use this when a specific old course is formally replaced by another course.

## 8. CourseUnitEquivalence

### Purpose
Represents the academic recognition that two course units can satisfy the same requirement under defined conditions.

### Primary Responsibility
- equivalence mapping
- supporting exemptions, recognized alternatives, or cross-version satisfaction

### Suggested Core Fields
- `id` UUID primary key
- `course_unit_id`
- `equivalent_course_unit_id`
- `equivalence_type`
- `effective_start_date`
- `effective_end_date`
- `notes`
- `status`
- `created_at`
- `updated_at`

### Required Business Rules
- equivalence should be explicitly documented
- equivalence may be symmetric or directional depending on institutional policy, but the design must define which meaning is intended
- equivalence is not a replacement unless policy says so

### Notes
This is one of the most commonly confused academic concepts. Document institutional meaning clearly before implementation.

## 9. RequirementCategory

### Purpose
Represents a classification used to group curriculum requirements.

### Examples
- general
- cognate
- core
- elective
- major
- minor
- specialization

### Primary Responsibility
- requirement grouping vocabulary
- consistent classification across curriculum structures

### Suggested Core Fields
- `id` UUID primary key
- `code`
- `name`
- `description`
- `status`
- `sort_order`
- `created_at`
- `updated_at`

### Required Business Rules
- categories should be stable and intentionally governed
- codes should be unique

### Notes
This table should classify requirement structures, not replace them.

## 10. CurriculumRequirement

### Purpose
Represents a requirement block within a curriculum version.

This is the main object that defines how groups of courses are counted and interpreted.

### Primary Responsibility
- defining requirement blocks
- counting logic for a block
- tying requirement groups to categories and possibly specialization contexts

### Suggested Core Fields
- `id` UUID primary key
- `curriculum_version_id`
- `requirement_category_id`
- `specialization_id` where relevant
- `code`
- `name`
- `description`
- `min_units_required`
- `min_credit_units_required`
- `max_credit_units_allowed`
- `selection_rule_type`
- `sort_order`
- `status`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- requirement must belong to a valid curriculum version
- requirement category must be explicit
- counting rules must be documented and not implied by category names alone
- specialization-linked requirements should clearly define whether they are mandatory or conditional

### Notes
This is where you model requirement blocks such as:

- all general courses
- all cognate courses
- core major block
- minor block
- elective basket

## 11. CurriculumRequirementUnit

### Purpose
Represents the mapping between a requirement block and a specific course unit.

### Primary Responsibility
- assigning units to requirement blocks
- defining which courses can satisfy which requirement

### Suggested Core Fields
- `id` UUID primary key
- `curriculum_requirement_id`
- `course_unit_id`
- `is_mandatory`
- `minimum_grade`
- `sort_order`
- `notes`
- `status`
- `created_at`
- `updated_at`

### Required Business Rules
- each mapping must reference a valid requirement and course unit
- the same course unit may appear in multiple requirement contexts only when academically justified
- mandatory and selectable behavior must be clear

### Notes
This is a mapping table, but it carries important academic meaning and should not be treated as trivial join data.

## 12. Specialization

### Purpose
Represents a major, minor, track, concentration, or other specialization option.

### Primary Responsibility
- specialization identity
- describing optional or structured pathways within a program

### Suggested Core Fields
- `id` UUID primary key
- `program_id`
- `code`
- `name`
- `specialization_type`
- `description`
- `status`
- `created_at`
- `updated_at`

### Required Business Rules
- specialization should belong to a valid program or curriculum context according to institutional policy
- specialization type must be controlled
- inactive specializations must remain referenceable historically

### Notes
Examples of `specialization_type` may include:

- major
- minor
- track
- concentration

## 13. StudentSpecialization

### Purpose
Represents the specialization choice attached to a student.

### Primary Responsibility
- recording student major, minor, or track choices
- tying specialization choice to time and academic context

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `specialization_id`
- `selection_date`
- `status`
- `is_primary`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- specialization choice must reference a valid student and specialization
- specialization should be compatible with the student's academic program context
- historical specialization changes must be preserved

### Notes
This object is not enough by itself; specialization must still connect to curriculum requirement logic for correct graduation checking.

## Requirement Modeling Guidance
This section is critical because requirement structure determines whether the system can support real institutional rules.

## 1. General Courses
Use a `RequirementCategory` such as `general` and create one or more `CurriculumRequirement` blocks for the general education structure.

Examples:

- institutional general studies
- communication skills block
- foundation studies block

## 2. Cognate Courses
Model cognates as their own requirement category or clearly named requirement block.

This allows them to be counted separately from core or elective requirements.

## 3. Core / Major Requirements
Do not assume every course in the program is automatically a core requirement.

Model core requirements explicitly through `CurriculumRequirement` and `CurriculumRequirementUnit`.

## 4. Minor Requirements
Minor requirements should usually be represented through:

- `Specialization`
- specialization-linked `CurriculumRequirement`
- `StudentSpecialization`

This keeps the student's chosen minor tied to the correct requirement blocks.

## 5. Electives
Electives must not be modeled as "all courses not otherwise assigned."

Instead:

- define elective requirement blocks
- define which units satisfy them
- define how many units or credits must be chosen

## 6. Special Requirement Blocks
Some institutions require:

- internship
- research project
- industrial training
- community engagement

These should be requirement blocks with explicit counting logic rather than informal notes.

## Versioning Policy

## 1. When To Create a New Curriculum Version
Create a new `CurriculumVersion` when any change would alter student academic obligation materially.

Examples:

- adding or removing required courses
- changing prerequisite structure materially
- changing elective baskets
- introducing new major/minor pathways
- replacing discontinued courses in a way that affects requirement satisfaction

## 2. What Not To Do
Do not edit an old curriculum version in place when:

- students are already assigned to it
- transcripts or graduation checks may depend on the prior structure

## 3. Effective Dates
Version dates should describe institutional validity, but student truth should still come from explicit assignment.

Institutional effective periods do not eliminate the need for `StudentCurriculumAssignment`.

## 4. Change Governance
Curriculum changes should follow a controlled approval process.

At minimum, track:

- who created the version
- who approved it
- what changed
- when it became effective

## Old Curriculum Handling

## 1. Default Rule
Students should remain on the curriculum version they were assigned unless a formal transition occurs.

## 2. Transition Rule
If a student or cohort moves to a new curriculum version, create a `CurriculumTransition` and a new `StudentCurriculumAssignment`.

## 3. Academic Consequence Rule
Transition logic may later require:

- carry-forward of completed units
- equivalence mappings
- replacement rules
- exceptions approved by registry or faculty boards

Those rules should be explicit, not guessed from course titles.

## Replacement vs Equivalence Guidance

## Replacement
Use `CourseUnitReplacement` when:

- a course is discontinued and another course now stands in its place
- the relationship is historically directional

Example:
Old Course A is replaced by New Course B from a given date forward.

## Equivalence
Use `CourseUnitEquivalence` when:

- two courses may satisfy the same requirement
- recognition may occur across versions, institutions, or alternate pathways

Example:
Course X and Course Y are academically recognized as satisfying the same requirement under defined conditions.

## Important Rule
Do not merge replacement and equivalence into one object unless the institution intentionally treats them as the same concept.

## Major / Minor / Track Guidance

## Recommended Pattern
Use the following structure:

- `Specialization` defines the option
- `StudentSpecialization` records the student's choice
- `CurriculumRequirement` defines the requirement blocks affected by that option

This allows:

- one program with multiple majors
- optional minors
- tracks or concentrations
- history of specialization changes

## Important Rule
The student's specialization should affect curriculum evaluation through requirement structure, not just through a profile label.

## Requirement Evaluation Strategy
This phase should not fully implement progression logic, but it must prepare for it.

Two common approaches exist:

### 1. Live Evaluation
Requirement completion is computed on demand from:

- curriculum assignment
- specialization choice
- attempts and results
- equivalence and replacement logic

Advantages:

- always reflects current source data
- avoids stale derived records

Risks:

- more computationally complex
- requires very disciplined source-of-truth design

### 2. Snapshot Evaluation
Requirement completion is periodically computed and stored.

Advantages:

- easier reporting
- easier historical comparison at decision time

Risks:

- can drift from source records if recomputation rules are weak

### Recommended Architectural Position
Use source records as the truth and allow snapshots only for approved evaluations in later governance/reporting phases.

## Advanced Extensions and Known Gaps
The current Phase 3 model is strong enough for a serious first production design, but some institutions will eventually require additional curriculum-control features beyond the current core objects.

These are intentionally documented here as future extensions rather than immediate mandatory tables. The purpose is to prevent accidental misuse of the core model when those edge cases appear later.

## 1. Student Exemptions and Waivers
Some students may be formally exempted from a course or requirement without the case fitting normal replacement or equivalence logic.

Examples:

- approved waiver of a general course
- exemption due to prior certified competence
- faculty-approved removal of one requirement for a specific student

Possible future objects:

- `StudentCourseExemption`
- `StudentRequirementWaiver`
- `PriorLearningRecognition`

Reason this matters:
Without a formal model, staff may try to alter curriculum definitions to solve one student's special case, which would corrupt the shared academic rule structure.

## 2. Requirement Overrides and Exceptional Counting
Institutions often need controlled exceptions that allow a specific course to count toward a requirement block in a student-specific way.

Examples:

- count this course as cognate for one student only
- accept a substitute course for a single academic exception
- override a normal requirement mapping after faculty approval

Possible future objects:

- `StudentRequirementOverride`
- `StudentRequirementAdjustment`

Reason this matters:
This is different from editing shared curriculum data. It is a student-specific academic exception and should be modeled that way.

## 3. Curriculum Assignment Rules by Cohort or Intake
`StudentCurriculumAssignment` correctly stores the result, but some institutions also need a formal rule that explains the default assignment logic.

Examples:

- all students admitted to Program A in Intake X use Curriculum Version Y
- all direct-entry students in Cohort Z use a different curriculum version

Possible future object:

- `CurriculumAssignmentRule`

Reason this matters:
This can reduce manual error during student onboarding and make academic assignment more reproducible.

## 4. Co-requisites and Concurrent Study Rules
The current `Prerequisite` object handles prior dependency well enough for the first model, but some institutions also need concurrent enrollment rules.

Examples:

- theory and lab must be taken together
- course A may be taken before or together with course B
- practical attachment must accompany a specific course

Possible future approaches:

- add broader rule types to `Prerequisite`
- create a dedicated `Corequisite` object
- create a generalized course relationship model later

Reason this matters:
If co-requisites are treated as prerequisites informally, registration behavior can become ambiguous.

## 5. Requirement Subgroups Within a Requirement Block
Some academic structures are more complex than simple course lists and credit counts.

Examples:

- choose 1 from group A and 2 from group B
- complete at least 1 theory unit and 1 practical unit
- choose any 3 electives, but at least 2 must be from advanced-level offerings

Possible future objects:

- `CurriculumRequirementGroup`
- `CurriculumRequirementGroupUnit`

Reason this matters:
The current `CurriculumRequirement` and `CurriculumRequirementUnit` design is strong for many cases, but some institutions will eventually need nested requirement logic.

## 6. Non-Course Academic Requirements
Some graduation requirements are not ordinary taught course units.

Examples:

- internship completion
- dissertation defense
- thesis submission milestone
- industrial training sign-off
- community engagement requirement
- comprehensive examination

Possible future approaches:

- allow non-course requirement types within `CurriculumRequirement`
- create a dedicated milestone or non-course obligation model

Reason this matters:
If these are not represented properly, graduation logic may become forced into course-only assumptions.

## 7. External Course Mapping and Transfer Credit
`CourseUnitEquivalence` helps with recognition logic, but real transfer-credit handling often needs more detail.

Examples:

- external institution and course reference
- approved transferred credits
- mapped internal course or requirement
- student-specific recognition decision

Possible future objects:

- `ExternalInstitution`
- `ExternalCourse`
- `TransferCreditDecision`
- `StudentCourseRecognition`

Reason this matters:
Transfer recognition is usually part curriculum, part admissions, and part governance. It should not be improvised through generic notes.

## 8. Curriculum Publication and Approval Workflow
The current phase includes `approval_reference`, but some institutions require a stronger governance lifecycle for curriculum versions.

Examples:

- draft
- under review
- approved
- published
- retired

Possible future approach:

- drive this through a workflow pattern from Phase 2b
- add explicit publication states and approval records where required

Reason this matters:
Curriculum governance is often formal and auditable, especially in regulated institutions.

## 9. Specialization Scope by Curriculum Version
The current model links `Specialization` primarily to program context. Some institutions may need specialization availability to be tied more tightly to curriculum version.

Examples:

- major X exists only in curriculum version 2026
- minor Y is discontinued for later cohorts
- track Z is available only under a new structure

Possible future approaches:

- add `curriculum_version_id` to specialization context
- create a specialization availability mapping table

Reason this matters:
Program-level specialization may be too broad if options change across curriculum versions.

## 10. Curriculum-Level Completion Rules
Requirement blocks are essential, but some institutions also define top-level completion rules that sit above individual blocks.

Examples:

- minimum total credits for award
- minimum advanced-level credit load
- minimum residency credits
- maximum transferred credits
- minimum GPA within a category

Possible future objects or rules:

- `CurriculumCompletionRule`
- `ResidencyRule`
- `CategoryThresholdRule`

Reason this matters:
Some graduation conditions are curriculum-wide and not reducible to individual requirement blocks alone.

## 11. Student-Specific Curriculum Snapshots
The current architectural direction prefers source-of-truth evaluation and limited approved snapshots later. Some institutions may still need a frozen planning view for each student.

Examples:

- advisory study plan snapshot
- locked curriculum audit at a transition point
- academic board review snapshot

Possible future object:

- `StudentCurriculumSnapshot`

Reason this matters:
This can be useful when advising, governance, or formal audits need to preserve a planning state at a moment in time.

## Recommended Position On These Gaps
Do not implement all advanced extensions immediately unless current institutional rules already demand them.

Recommended approach:

- keep the current core Phase 3 model lean and stable
- treat these as controlled extensions
- only introduce them when actual academic policy requires them
- document institutional decisions before expanding the schema

## Warning Against Premature Complexity
Curriculum models become fragile when every rare edge case is introduced too early.

A better progression is:

1. build the core versioned curriculum backbone
2. implement real institutional workflows against it
3. add advanced controls only where actual policy exposes a gap

That keeps the system maintainable while still planning for future academic complexity.

## Minimum Integrity Rules
These should be treated as non-negotiable.

- no student should exist without the ability to assign a curriculum version where academically required
- no student curriculum assignment without a valid curriculum version
- no curriculum transition without source and target versions
- no requirement block without a category and curriculum version
- no requirement unit without a valid requirement block and course unit
- no specialization choice without valid specialization context
- no replacement or equivalence mapping without clearly documented meaning

## PostgreSQL Implementation Guidance
PostgreSQL implementation guidance:

- keep requirement counting logic in the application layer
- keep prerequisite evaluation in application services rather than relying on a SQL recursive procedure as the only mechanism
- use controlled strings or reference tables for requirement types and specialization types
- keep version and transition workflow behaviour in application services

## Suggested Implementation Order Within Phase 3
Implement in the following sequence:

1. `CourseUnit`
2. `Curriculum`
3. `CurriculumVersion`
4. `RequirementCategory`
5. `CurriculumRequirement`
6. `CurriculumRequirementUnit`
7. `StudentCurriculumAssignment`
8. `Specialization`
9. `StudentSpecialization`
10. `Prerequisite`
11. `CourseUnitReplacement`
12. `CourseUnitEquivalence`
13. `CurriculumTransition`

Reason:

- course and curriculum identity must exist first
- requirement structure depends on curriculum version
- student assignment depends on stable version records
- specialization depends on curriculum/program context
- course relationships and transitions are safest once the base structure exists

## Expected Deliverables
By the end of this phase, the project should produce:

- a curriculum ERD
- versioning rules
- requirement grouping rules
- replacement versus equivalence policy
- major/minor modeling policy
- student curriculum assignment policy
- old-curriculum transition policy

## Open Decisions To Resolve Before Physical Implementation

### Curriculum Structure
- Does each program always have exactly one curriculum family, or can multiple parallel curricula exist?
- What naming and coding policy will distinguish curriculum from curriculum version?

### Requirement Modeling
- Will requirement satisfaction be based on course count, credit count, or both?
- Can one course satisfy more than one requirement block?
- How will free electives be bounded?

### Specialization
- Are majors and minors mandatory, optional, or program-specific?
- Can a student have more than one minor?
- Can specialization change after initial declaration?

### Course Relationships
- Are equivalence relationships symmetric or directional?
- How will prerequisite overrides be handled later operationally?

### Old Curriculum Handling
- Under what conditions can a student transition to a new curriculum version?
- Is transition individual, cohort-based, or both?
- Who approves curriculum transitions?

## Exit Criteria
Do not proceed to Phase 4 until:

- curriculum and curriculum version are clearly separated
- student curriculum assignment is explicit
- requirement categories and requirement blocks are defined
- general, cognate, core, elective, and specialization-linked structures are representable
- replacement and equivalence are distinguished clearly
- curriculum transition policy is documented
- UUID rules and the PostgreSQL target are preserved
- the model is credible for later progression and graduation evaluation

## Recommended Next Action
After this phase is approved, proceed to Phase 4 and define how students interact operationally with the curriculum through:

- `CourseRegistration`
- `CourseAttempt`
- `CourseOffering`
- `Lecturer`
- `TeachingAssignment`
- `Venue`
- `TimetableSlot`

That phase will connect academic obligation from this phase to actual semester delivery and registration activity.
