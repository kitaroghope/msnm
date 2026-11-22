# Phase 8: Reporting and Transcript

## Purpose
This phase defines the institutional output layer of the system. It determines how authoritative records from earlier phases are turned into:

- transcripts
- operational reports
- official statements
- management summaries
- printable and issued institutional outputs

This phase must be designed carefully because reporting is often the most visible part of the platform to end users, management, regulators, and students. At the same time, it must not be allowed to become an alternative source of truth that compensates for weak upstream records.

The goal is not only to generate documents. The goal is to create a disciplined output layer that is reproducible, auditable, permission-aware, and stable even as reporting needs expand.

## Relationship To Earlier Phases
This phase depends directly on:

- Phase 0 for user, access, document, numbering, and notification foundations
- Phase 1 for domain boundaries and source-of-truth rules
- Phase 2 for student, enrollment, semester, and academic identity context
- Phase 2b for workflow, document handling, background processing, search, notifications, and observability
- Phase 3 for curriculum, requirements, and specialization context
- Phase 4 for registration, offerings, and attempt history
- Phase 5 for marks, results, grading, and publication state
- Phase 6 for finance balances, payment position, and release restrictions where applicable
- Phase 7 for eligibility, standing, progression, and graduation outcomes where required

This phase consumes records from many domains, but it must not redefine those records.

## Phase Scope
This phase covers the following output-domain objects:

- `Transcript`
- `Report`

## Phase Objectives
At the end of this phase, the system should be able to answer:

- how an official transcript is generated
- when transcript data is generated live versus stored as an issued snapshot
- which reports are operational, managerial, regulatory, or official
- who may generate, approve, issue, reissue, or revoke outputs
- how output content remains traceable to source records

## Why This Phase Is High Risk
Reporting may appear straightforward, but it can destabilize the whole platform if handled incorrectly.

Poor modeling here causes:

- report outputs that do not match authoritative records
- transcripts that become manually corrected outside source data
- conflicting numbers across departments
- lack of reproducibility when an old output must be regenerated or verified
- permission leaks exposing sensitive student or finance information

This phase must therefore treat outputs as consumers of truth, not substitutes for truth.

## Architectural Constraints
This phase must preserve the project-wide rules already established.

### 1. UUID-only primary keys
All persistent tables in this phase must use UUID primary keys.

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively (decision recorded in `phase-1 domain boundaries.md` §3).

This means:

- output generation logic stays in application services; official documents are never assembled by database procedures
- issued artifacts keep relational metadata plus a `jsonb` content snapshot frozen at issue time
- document statuses and types remain constrained strings, not native enums
- heavy generation runs in background jobs, not in the request transaction

### 3. Output records are not the primary source of truth
Transcripts and reports must be derived from authoritative source domains.

Architectural rule:

- curriculum remains the source of academic obligation
- attempts and results remain the source of academic outcome
- finance remains the source of financial position
- reporting consumes those sources to present institutional outputs

### 4. Persist only when there is institutional value in persistence
Not every generated output needs a permanent record.

Architectural rule:
Persist a transcript or report only when:

- it has been officially issued
- historical proof of issuance is required
- legal, regulatory, or institutional retention is needed
- regeneration alone would not be sufficient evidence later

## Core Output Modeling Principles

### 1. Separate live views from issued artifacts
Some outputs should be generated live from current source data.

Others should be persisted as historical artifacts once formally issued.

Why this matters:

- operational dashboards need freshness
- official transcripts need historical traceability
- reissued documents may need version history

### 2. Transcript is an official output, not the academic ledger
The transcript should represent an official presentation of academic history, but it should not be treated as the source of the marks, attempts, or results themselves.

### 3. Reports should be classified by purpose
Not all reports are the same.

The system should distinguish between:

- operational reports
- management reports
- regulatory reports
- official student-facing documents

### 4. Output generation must be permission-aware
A report or transcript may contain:

- academic outcomes
- finance status
- progression decisions
- personal data

Access and issuance rights must therefore be governed carefully.

## Core Entity Definitions

## 1. Transcript

### Purpose
Represents an official or generated transcript output for a student.

### Primary Responsibility
- transcript issuance record
- historical artifact when the institution chooses to persist an issued transcript
- traceability for official student-facing academic output

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `transcript_number`
- `generation_date`
- `issue_date`
- `transcript_status`
- `generation_mode`
- `version_number`
- `issued_by`
- `approved_by`
- `approved_at`
- `document_reference`
- `remarks`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `transcript_status` Examples
- draft
- generated
- approved
- issued
- reissued
- revoked

### Recommended `generation_mode` Examples
- live_preview
- issued_snapshot
- regenerated_copy

### Required Business Rules
- transcript must reference a valid student context
- transcript number should be unique where official issuance requires it
- issued transcript content must be traceable to authoritative academic records
- reissue policy should preserve institutional history where required

### Notes
If transcripts are only generated live and never stored, this object may represent issued transcript metadata rather than full transcript content.

## 2. Report

### Purpose
Represents a generated institutional report or a report issuance record, depending on reporting policy.

### Primary Responsibility
- reporting metadata
- report inventory and traceability
- optional persistence of official or scheduled reports

### Suggested Core Fields
- `id` UUID primary key
- `report_code`
- `name`
- `report_type`
- `report_scope`
- `generation_date`
- `generation_status`
- `generated_by`
- `approved_by`
- `approved_at`
- `document_reference`
- `parameter_reference`
- `remarks`
- `created_at`
- `updated_at`

### Recommended `report_type` Examples
- operational
- management
- regulatory
- official
- analytics

### Recommended `report_scope` Examples
- student
- cohort
- program
- department
- institution

### Recommended `generation_status` Examples
- draft
- generated
- approved
- issued
- archived

### Required Business Rules
- report identity should be clear enough to distinguish templates from generated outputs
- official reports should be traceable to source data and generation context
- parameterization should be preserved where reproducibility matters

### Notes
In many cases, `Report` may function more as report-run metadata than as a row containing the full report body.

## Transcript Guidance

## 1. Source Inputs
Transcript content may depend on:

- student and enrollment identity
- curriculum assignment
- specialization history
- course attempts
- results and grades
- repeated and retaken course policy
- graduation or classification context where displayed

## 2. Live Versus Stored Transcript
The institution should decide whether transcripts are:

- generated live on demand
- stored only when officially issued
- stored on every generation event

Recommended architectural position:

- use live generation for previews or internal review
- store issued transcript metadata and snapshot references where official issuance requires long-term proof

## 3. Repeat and Retake Presentation
The transcript policy must clearly define:

- whether all attempts appear
- whether only counted attempts appear
- how repeated and retaken courses are labeled
- whether superseded results remain visible

This cannot be left to ad hoc report formatting decisions.

## 4. Classification and Awards
If the institution prints:

- degree classification
- distinction/merit/pass
- honors status

then transcript generation must align with approved graduation and grading policy, not independently recalculate its own truth.

## 5. Transcript Restrictions
The institution should decide whether transcript generation or issuance depends on:

- finance clearance
- graduation approval
- disciplinary or administrative holds

These should be enforced through policy and permission logic, not by altering transcript data itself.

## Report Guidance

## 1. Report Categories
The system should classify reports clearly.

Typical categories include:

- operational reports for daily management
- academic reports for departments and registrars
- finance reports for collections and balances
- regulatory reports for institutional submission
- executive reports for management

## 2. Live Queries Versus Persisted Reports
Some reports should always be generated from live source data.

Others may need persistence because:

- they were officially submitted
- they must be reproduced later exactly as generated
- they are computationally expensive and need scheduled generation

## 3. Parameter Traceability
If reports are filterable by:

- semester
- program
- department
- student cohort
- date range

then the generation parameters should be preserved for reproducibility where appropriate.

## 4. Permission Boundaries
Not every user should be able to generate or view every report.

Reporting access may depend on:

- role
- department
- program ownership
- sensitivity of data shown

## Output Issuance and Approval Guidance

## 1. Generation Versus Approval Versus Issuance
These should be treated as separate concepts where institutional governance requires it.

Examples:

- a transcript may be generated before being officially approved
- a report may be generated for internal review before formal issuance
- a final graduation list may need approval before publication

## 2. Reissue and Revocation
If a document is reissued or revoked, the institution should preserve:

- why this happened
- who authorized it
- whether prior copies remain institutionally valid

## 3. Document Storage
If output files are stored, the platform should preserve:

- document reference
- generation context
- version or issuance metadata
- access control

## Output Reproducibility Guidance

## 1. Reproducibility Inputs
To reproduce an official output, the system may need:

- source records
- rule version context
- generation parameters
- issuance metadata

## 2. Snapshot Policy
Store snapshots when:

- the institution needs proof of what was issued at that moment
- later source corrections should not erase historical issuance evidence
- regulatory or legal retention requires the artifact

## 3. Avoiding Output-as-Truth Drift
If a transcript or report reveals an error, the preferred action should usually be:

- correct the source record through proper governance
- regenerate or reissue output through controlled workflow

Do not use output files as the hidden correction layer for bad source data.

## Advanced Extensions and Known Gaps
The current Phase 8 model is strong enough for a serious first implementation, but some institutions may later require additional output-governance depth.

## 1. Report Template and Definition Models
If reporting becomes heavily configurable, later support may be needed for:

- `ReportTemplate`
- `ReportDefinition`
- `ReportColumnDefinition`

Reason this matters:
Output layout, wording, and presentation rules may change over time independently of source data.

## 1b. Output Template Versioning
Some institutions may later need explicit versioning of transcript and report templates.

Possible future objects:

- `TranscriptTemplateVersion`
- `ReportTemplateVersion`

Reason this matters:
Reproducing an old official output may require not only old source data, but also the exact template version used at issuance time.

## 2. Transcript Line and Section Snapshots
If transcript reproduction must be exact and independently auditable, later support may be needed for:

- `TranscriptSnapshot`
- `TranscriptLineItem`
- `TranscriptSection`

Reason this matters:
Metadata-only persistence may not always be sufficient for exact historical reproduction.

## 2b. Structured Snapshot Strategy
The institution may later need to choose explicitly between:

- metadata-only persistence
- rendered-file persistence
- structured transcript snapshot persistence
- hybrid persistence

Reason this matters:
This choice affects reissue policy, verification, storage cost, and reproducibility quality.

## 3. Output Batch Generation
If outputs are generated in large groups, later support may be needed for:

- `ReportGenerationBatch`
- `TranscriptGenerationBatch`

## 3b. Report Definition Versus Report Run Separation
As reporting grows, some institutions may later need a clearer distinction between a report's definition and a specific execution of that report.

Possible future objects:

- `ReportDefinition`
- `ReportRun`

Reason this matters:
The report concept and a generated report instance are not always the same thing operationally.

## 4. Submission and Distribution Tracking
If official reports are sent to regulators or external bodies, later support may be needed for:

- `ReportSubmissionRecord`
- `DistributionRecord`

## 4b. Transcript Request and Delivery Workflow
Some institutions treat transcript issuance as a service workflow rather than a simple document generation action.

Possible future objects:

- `TranscriptRequest`
- `TranscriptDeliveryRecord`

Reason this matters:
Transcript generation, payment, approval, issue, and delivery may occur as separate operational steps.

## 4c. Recipient and Delivery Tracking
If documents are delivered externally or collected physically, later support may be needed for:

- recipient identity
- delivery channel
- delivery confirmation
- collection status

Reason this matters:
Official output handling often needs stronger service and compliance traceability.

## 5. Verification and Authenticity Controls
If official transcript authenticity must be verifiable externally, later support may be needed for:

- QR verification
- document hash or verification token
- public verification endpoint references

Reason this matters:
Once official outputs leave the institution, authenticity and revocation handling become operationally important.

## 6. Output Revision and Revocation History
Where reissued or revoked outputs are operationally significant, later support may be needed for stronger version history or document-state modeling.

Possible future approaches:

- `supersedes_output_id`
- revision reason
- explicit validity state history

Reason this matters:
Reissue and revocation are stronger when the supersession chain is explicit.

## 7. Scheduled and Recurring Reporting
Some reports may need to be generated automatically on recurring schedules.

Possible future objects:

- `ScheduledReport`
- `ReportSchedule`
- `ReportRunHistory`

Reason this matters:
Operational reporting often depends on repeatable timed generation rather than only on-demand execution.

## 8. Output Visibility and Redaction Profiles
Some institutions may later need different output views for different audiences.

Examples:

- student-facing view
- registrar-internal view
- regulator submission view
- management summary view

Possible future approaches:

- audience-specific output profile
- redaction policy
- visibility rule set

Reason this matters:
Permission to generate a document is not always the same as permission to see every field within it.

## Minimum Integrity Rules
These should be treated as non-negotiable.

- outputs must be traceable to authoritative source records
- transcript and report records must not replace upstream source truth
- issued outputs must preserve enough metadata for institutional verification
- permissions for generation, approval, and issuance must be explicit
- reissue and revocation actions must be auditable

## PostgreSQL Implementation Guidance
PostgreSQL implementation guidance:

- keep output generation logic in application services
- assemble official outputs in application services, not database procedures
- store artifact metadata relationally, with the frozen snapshot in `jsonb`
- use background processing for heavy report generation where needed

## Suggested Implementation Order Within Phase 8
Implement in the following sequence:

1. `Report`
2. `Transcript`

Reason:

- the report/output metadata pattern can establish the general output governance approach
- transcript issuance can then apply stricter official-document rules on top of that foundation

## Expected Deliverables
By the end of this phase, the project should produce:

- transcript generation rules
- transcript issuance and reissue policy
- reporting inventory and classification
- output approval and permission policy
- snapshot and reproducibility policy

## Open Decisions To Resolve Before Physical Implementation

### Transcript
- Is transcript content generated live, stored as issued snapshots, or both?
- How are repeated and retaken attempts displayed?
- Which policy outcomes can block transcript issuance?

### Reports
- Which reports are operational, managerial, regulatory, or official?
- Which reports need persistence after generation?
- Which report parameters must be preserved?

### Governance
- Who may generate, approve, issue, reissue, or revoke outputs?
- What is the institutional policy for correcting already issued documents?

## Exit Criteria
Do not proceed to Phase 9 until:

- transcript and report outputs are clearly defined as consumer artifacts
- issuance versus generation is clearly separated where required
- reproducibility and snapshot policy is documented
- permission and approval rules are defined
- UUID rules and the PostgreSQL target are preserved
- the model is credible for official institutional output control

## Recommended Next Action
After this phase is approved, proceed to Phase 9 and define the production hardening layer:

- security operations
- audit completeness
- deployment and environment strategy
- backup and recovery
- testing strategy
- observability and rollout control

That final phase will turn the planned system into an operationally production-ready platform.
