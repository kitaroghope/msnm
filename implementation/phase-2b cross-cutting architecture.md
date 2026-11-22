# Phase 2b: Cross-Cutting Architecture

## Purpose
This phase captures the platform-level concerns that sit across admissions, academics, assessment, finance, policy, and reporting.

These concerns are easy to postpone because they are not always expressed as academic objects. In practice, they determine whether the system is secure, auditable, maintainable, and production-ready.

This phase should be read as a companion to Phase 1 and Phase 2. It does not replace domain modeling. It makes the domain model operationally credible.

## Why This Phase Exists
Even with a good academic ERD, the platform will still be incomplete if it lacks:

- secure access control
- workflow and approval consistency
- auditability
- document handling
- background processing
- integrations
- notification infrastructure
- operational diagnostics

These concerns should be planned before deep implementation continues, otherwise each module will solve them inconsistently.

## Scope
This phase covers:

- authentication and authorization
- staff and system actor modeling
- workflow and approval architecture
- audit and event logging
- document and attachment architecture
- numbering and reference generation
- notifications and communications
- background jobs and asynchronous processing
- integrations
- search and filtering strategy
- data retention and archival
- observability and operational diagnostics

## 1. Authentication and Authorization

### Purpose
Define who can access the platform and what they are allowed to do.

### Recommended Core Objects
- `User`
- `Role`
- `Permission`
- `UserRole`
- `RolePermission`
- `StaffProfile`

### Architectural Rules
- login identity must be separate from academic identity
- `Student`, `Applicant`, and `Lecturer` should not be the only authentication entities
- permissions should be role-based by default
- high-risk actions should require explicit permissions

### High-Risk Actions
- admissions approval
- student direct creation
- result publication
- invoice reversal
- graduation approval
- transcript issuance

## 2. Workflow and Approval Architecture

### Purpose
Provide a reusable pattern for approvals and decision workflows.

### Areas That Need Workflow Support
- admissions review
- semester registration approval
- mark approval and result publication
- finance adjustments and reversals
- graduation approval
- transcript issuance

### Architectural Rules
- every workflow must have a defined state model
- approvals must be attributable to real actors
- approval status should not be hidden in ambiguous free-text notes
- the platform should either define a shared workflow abstraction or a disciplined status-driven pattern

## 3. Audit and Event Logging

### Purpose
Ensure the system can explain what happened, when, by whom, and to which record.

### Minimum Requirements
- actor
- action
- target object
- timestamp
- previous state where relevant
- new state where relevant
- optional reason

### Architectural Rules
- `created_at` and `updated_at` are not enough for sensitive operations
- published academic and financial actions must be historically explainable
- audit logs should not be editable through ordinary business workflows

## 4. Document and Attachment Architecture

### Purpose
Support uploaded evidence and generated files throughout the institutional lifecycle.

### Typical Uses
- admissions documents
- payment evidence
- appeals and exception letters
- result sheets
- transcript files
- graduation approvals

### Architectural Rules
- store metadata in the database
- store content in managed storage
- define file ownership and access control
- define replacement/version policy
- define retention policy

## 5. Numbering and Reference Generation

### Purpose
Support controlled institutional identifiers beyond UUIDs.

### Typical Business Identifiers
- applicant number
- application reference
- student number
- invoice number
- receipt number
- transcript number

### Architectural Rules
- business identifiers are separate from technical IDs
- generation policy should be deterministic and documented
- numbering logic should live in the application or dedicated service layer
- duplicate generation must be prevented under concurrency

## 6. Notifications and Communications

### Purpose
Provide institutional communication support for key events.

### Typical Events
- application received
- decision issued
- registration approved
- fee due
- result published
- transcript ready

### Architectural Rules
- notifications should be event-driven where possible
- templates should be centrally managed
- delivery attempts and outcomes should be logged
- communication history should be reviewable for official processes

## 7. Background Jobs and Asynchronous Processing

### Purpose
Handle expensive or delayed work outside the main request path.

### Typical Job Types
- transcript generation
- bulk billing
- result publication batches
- notification dispatch
- report generation
- imports and reconciliation tasks

### Architectural Rules
- long-running work should not block ordinary user actions
- jobs must be retry-safe
- idempotency is essential for finance and publication workflows
- job execution should be observable

## 8. Integration Architecture

### Purpose
Prepare the platform to interact with external systems in a controlled way.

### Typical Integrations
- payment gateways
- email and SMS providers
- identity providers
- LMS platforms
- government or regulatory systems
- legacy SIS imports

### Architectural Rules
- external integrations should be isolated behind adapters
- integration failures should not silently corrupt core records
- inbound and outbound payloads should be traceable
- reconciliation processes should exist for critical integrations

## 9. Search and Filtering Strategy

### Purpose
Ensure the system remains usable as data volume grows.

### Areas Needing Search
- applicant lookup
- student lookup
- invoice and payment lookup
- course offering lookup
- transcript and report lookup

### Architectural Rules
- define searchable identifiers early
- search should not depend only on raw UUIDs
- filtering strategy should align with domain ownership and permission rules

## 10. Data Retention, Archival, and Deletion Policy

### Purpose
Define how the institution preserves, archives, or restricts records over time.

### Architectural Rules
- core academic and finance records should rarely be hard deleted
- archival rules should be explicit
- document retention should align with institutional policy
- correction should prefer reversal or supersession over destructive deletion

## 11. Observability and Operational Diagnostics

### Purpose
Make production behavior visible and diagnosable.

### Areas To Cover
- application logs
- job logs
- error tracking
- metrics
- performance bottlenecks
- failed workflow monitoring

### Architectural Rules
- operational visibility should exist before production rollout
- failures in background jobs and integrations must be surfaced clearly
- key institutional workflows should be monitorable end to end

## 12. Concurrency and Idempotency

### Purpose
Protect the system from duplicate or conflicting operations.

### Critical Areas
- student direct creation
- invoice generation
- payment posting
- payment allocation
- semester registration approval
- result publication

### Architectural Rules
- repeated submissions must not create duplicate authoritative records
- concurrency control should be planned explicitly in high-risk modules
- idempotency keys or equivalent safeguards should be considered where appropriate

## 13. Transaction Boundaries (Resolved)

### Purpose
Define how academic and finance operations interact when they occur together.

### Transaction Boundary Policy
**Registration commits first; billing runs asynchronously.**

When a student's course registration triggers billing (e.g., semester registration fee, retake charge):
1. The academic registration operation commits immediately to its own transaction
2. Billing generation is queued as a background job
3. If billing job fails, registration remains valid — a separate finance operations workflow handles billing corrections

### Why This Approach
- Registration success should not depend on billing system availability or speed
- Finance operations have different failure modes and retry requirements than academic operations
- Separating these allows independent retry, monitoring, and recovery
- A separate reversal workflow exists for cases where registration must be reversed after billing

### What This Means for Implementation
- Registration service does not wait for billing completion
- Billing job receives registration event and generates Invoice/InvoiceItem records
- If billing fails, it is retried with appropriate backoff
- Registration rollback does not automatically reverse billing — a separate finance reversal workflow handles that

### Operations That Remain Synchronous
- Result publication (should be in same transaction as mark finalization for audit integrity)
- Payment allocation against invoices (should be atomic to prevent partial allocation states)

### Operations That Are Always Asynchronous
- Bulk billing generation
- Transcript generation
- Notification dispatch
- Report generation

## Database Target Guidance
Because PostgreSQL is the only target database (phase 1 §3):

- keep workflow logic in the application layer
- keep numbering logic in `NumberingService`, using atomic `ON CONFLICT` counter rows
- avoid encoding security or job assumptions in the database
- audit and document metadata may use `jsonb`, but relational fields stay relational
- reserve database triggers for invariants that must hold regardless of application code

## Deliverables
By the end of this phase, the project should have:

- an access-control baseline
- a workflow pattern decision
- an audit strategy
- a document handling strategy
- a notification strategy
- a background jobs strategy
- an integration strategy
- an observability checklist

## Exit Criteria
Do not treat the architecture as production-ready until:

- access control is defined
- workflow and approval patterns are consistent
- audit expectations are explicit
- document handling is planned
- background jobs and integrations have a defined strategy
- observability and retention policies are acknowledged

## Relationship To Other Phases
- Phase 0 uses this for admissions workflow, documents, notifications, and access.
- Phase 1 uses this as the cross-cutting architectural foundation.
- Phase 2 uses this for audit actors, student origin control, and service-layer rules.
- Later phases depend on this for approvals, publication workflows, finance safety, and official outputs.
