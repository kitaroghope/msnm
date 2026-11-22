# Phase 9: Production Hardening

## Purpose
This phase defines the non-functional, operational, and governance controls that turn the planned institutional system into a production-ready platform.

The earlier phases define what the system must do. This phase defines how the system must behave when it is deployed, used by real institutional actors, exposed to failure conditions, updated over time, and relied upon for high-trust records.

This phase is not optional polish. Without it, even a good domain model can fail in production through poor security, weak migrations, bad rollback discipline, missing backups, or insufficient observability.

## Relationship To Earlier Phases
This phase applies across all earlier phases:

- Phase 0 through Phase 8 define domain behavior and institutional outputs
- Phase 9 defines the operational controls that protect those domains in real deployment

This phase should not be treated as something that begins only after all other implementation is complete. It should act as a standing checklist throughout actual build and rollout.

## Phase Scope
This phase covers the following production-readiness areas:

- security and access control hardening
- audit completeness
- environment strategy
- configuration and secrets handling
- schema and data migration discipline
- testing strategy
- backup and recovery
- observability and diagnostics
- performance and concurrency readiness
- deployment, rollout, and rollback
- data retention and archival discipline
- support and operational governance

## Phase Objectives
At the end of this phase, the institution should be able to answer:

- who is allowed to access what in production
- how changes are deployed safely
- how schema and master data changes are migrated
- how failures are detected and investigated
- how the system is restored after an incident
- how data is retained, archived, or protected
- how releases are rolled back if needed
- how production behavior is monitored and supported

## Why This Phase Is High Risk
Many systems fail not because the business model was wrong, but because production discipline was weak.

Common failure modes include:

- weak permission boundaries
- missing or unverifiable audit trails
- destructive data corrections
- broken migrations
- failed deployments with no rollback plan
- unmonitored background-job failures
- missing backups or untested restores
- poor observability during live incidents

This phase exists to prevent those operational failures.

## Architectural Constraints
This phase must preserve the global platform decisions already established.

### 1. UUID-only primary keys
All production data handling, migration tooling, and integration logic must preserve the UUID-only identifier strategy across the platform.

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively (decision recorded in `phase-1 domain boundaries.md` §3).

Production hardening must therefore assume:

- migrations are applied to PostgreSQL only; rehearsing them on another engine is not part of the release process
- one engine means one set of locking and concurrency semantics to test, but they must be tested under real load — connection-pool limits and lock contention on `number_sequences` in particular
- the functions and extensions the schema relies on (`gen_random_uuid()`, PL/pgSQL triggers) must exist on every target: Neon, RDS, Supabase, or stock self-hosted PostgreSQL 13+

Recommended operational stance:

- managed PostgreSQL is the only supported production database
- local development and CI also run PostgreSQL, so tests exercise the same planner, locking, and trigger behaviour as production
- no SQLite or MySQL deployment is supported

### 3. Modular monolith discipline
The platform has been designed as a modular monolith with strong domain boundaries.

Production operations should preserve that discipline rather than bypass it through uncontrolled scripts, direct table edits, or undocumented workflows.

## Core Production Principles

### 1. Operational safety over convenience
Production shortcuts that weaken auditability, backup safety, or data integrity should be avoided even if they seem faster in the short term.

### 2. Reproducibility matters
Deployments, migrations, reports, scheduled jobs, and environment configuration should be reproducible and traceable.

### 3. Recovery must be real, not theoretical
A backup policy is not enough unless restore procedures are known, tested, and time-bounded.

### 4. Observability is part of the product
If the institution cannot detect job failures, broken payment posting, failed notifications, or policy-run errors, then the system is not truly production-ready.

### 5. Sensitive institutional actions must be attributable
Any action affecting:

- academic records
- results
- graduation
- invoices
- payments
- official outputs

must remain attributable to real system actors or controlled automation.

## Security and Access Control

## 1. Authentication Strategy
The platform should define:

- local authentication versus external identity provider use
- password policy if local authentication exists
- session management rules
- account lockout and recovery policy

## 2. Authorization Strategy
Role-based access control should be the baseline.

The platform should define:

- role hierarchy
- permission granularity
- department or scope-based access boundaries
- privileged administrative roles

High-risk permissions must be explicit for actions such as:

- direct student creation
- mark correction
- result publication
- invoice reversal
- transcript issuance
- graduation approval

## 3. Least-Privilege Principle
Users should receive only the access required for their operational role.

## 4. Secrets and Credential Handling
The platform should define secure handling for:

- database credentials
- mail credentials
- payment gateway secrets
- API tokens
- signing or verification keys

Secrets must not be embedded directly in code or unmanaged files.

## Audit and Traceability

## 1. Audit Coverage
Auditability should exist for all high-trust actions.

Examples:

- applicant conversion to student
- curriculum transition
- mark entry and correction
- result approval and publication
- invoice generation
- payment posting and reversal
- transcript issuance and revocation

## 2. Actor Attribution
Audit records should identify:

- who acted
- what action occurred
- what target object was affected
- when it happened
- old and new values where meaningful

## 3. Automation Attribution
Background jobs and automated processes should also be attributable through:

- job identity
- trigger source
- execution timestamp
- affected records where relevant

## Environment and Configuration Strategy

## 1. Environment Separation
The platform should define at minimum:

- local development
- testing or CI
- staging or pre-production
- production

Each environment should have:

- separate configuration
- separate credentials
- safe data-handling rules

## 2. Configuration Discipline
Environment-specific behavior should be driven by configuration, not code edits.

Examples:

- database connection
- mail transport
- queue backend
- storage backend
- payment gateway mode
- logging verbosity

## 3. Production Data Handling in Non-Production Environments
If production-like data is ever copied to lower environments, there should be clear policy for:

- masking
- minimization
- access restrictions

## Schema and Data Migration Discipline

## 1. Migration Strategy
The platform should define a formal process for:

- schema migrations
- seed/reference data changes
- master data rollout
- rollback or forward-fix behavior

## 2. Migration Safety
Migrations should be:

- version-controlled
- repeatable
- reviewable
- tested before production

## 3. Zero- or Low-Downtime Thinking
Where possible, schema changes should be planned so production disruption is minimized.

## 4. Master Data Governance
Critical seeded data such as:

- role definitions
- status vocabularies
- fee types
- requirement categories

should be introduced through controlled migration or seed mechanisms, not informal direct edits.

## Testing Strategy

## 1. Required Test Layers
The platform should define a minimum testing strategy across:

- unit tests
- integration tests
- end-to-end or acceptance tests
- migration tests
- permission tests
- critical workflow tests

## 2. High-Risk Workflow Coverage
Testing should explicitly cover:

- applicant-to-student conversion
- semester registration
- course registration and retakes
- mark entry and result publication
- invoice generation and payment allocation
- exam eligibility evaluation
- graduation approval
- transcript issuance

## 3. Database Compatibility Testing
Where multiple database engines are supported, test strategy should define:

- which engines are tested continuously
- which are tested before release
- what differences are accepted or guarded against

## Backup and Recovery

## 1. Backup Policy
The institution should define:

- what is backed up
- how often
- where backups are stored
- how long backups are retained

## 2. Recovery Objectives
Production hardening should define:

- recovery point objective
- recovery time objective

even if the institution does not use those exact terms operationally.

## 3. Restore Testing
Backups are not enough unless restoration is tested periodically.

## 4. File and Document Recovery
If transcripts, uploaded documents, or generated files are stored outside the database, they must be included in backup and restore planning.

## Observability and Diagnostics

## 1. Logging
The platform should define:

- application logs
- audit logs
- job logs
- integration error logs
- security-relevant logs

## 2. Metrics
At minimum, observe:

- request failures
- job failures
- queue depth if applicable
- payment posting failure counts
- notification failure counts
- slow report generation

## 3. Alerting
Critical failures should trigger alerts for:

- payment gateway failures
- repeated background job failures
- database connectivity issues
- failed backup jobs
- transcript generation or result publication failures

## 4. Traceability Across Workflows
Where possible, high-risk flows should be traceable end to end.

Examples:

- payment received to payment allocated
- result approved to result published
- transcript requested to transcript issued

## Performance and Concurrency Readiness

## 1. Concurrency Hotspots
Special care is needed for:

- student creation
- course registration
- invoice generation
- payment posting
- payment allocation
- result publication
- batch policy evaluation

## 2. Idempotency
The system should guard against duplicate processing for:

- payment webhooks
- invoice generation jobs
- notification retries
- scheduled report runs

## 3. Heavy Operations
Use background processing for operations such as:

- batch billing
- transcript generation
- large report generation
- policy evaluation runs
- import and reconciliation jobs

## Deployment, Rollout, and Rollback

## 1. Release Strategy
The platform should define how releases happen.

Examples:

- manual releases
- scheduled maintenance windows
- staged deployment
- canary or limited rollout for high-risk changes

## 2. Rollback Strategy
For each deployment, define:

- how application code is rolled back
- how migrations are handled
- when rollback is safe versus when forward-fix is required

## 3. Release Checklist
A serious release process should include checks for:

- migrations reviewed
- backups confirmed
- feature flags understood where used
- monitoring prepared
- rollback plan ready

## Data Retention, Archival, and Deletion Policy

## 1. Core Record Protection
High-trust records should rarely be hard deleted.

Examples:

- results
- payments
- graduation decisions
- official outputs

## 2. Soft Delete Versus Archive
The institution should define:

- which records may be soft deleted
- which must be archived instead
- which should never be deleted

## 3. Retention Rules
Retention should be explicit for:

- academic records
- finance records
- uploaded documents
- transcripts and issued outputs
- logs and audit trails

## Support and Operational Governance

## 1. Incident Handling
The institution should define how production incidents are:

- detected
- classified
- escalated
- resolved
- documented

## 2. Manual Intervention Policy
Manual production intervention should be controlled.

Examples:

- direct database edits should be exceptional
- emergency finance correction should follow a logged process
- emergency transcript reissue should remain auditable

## 3. Operational Ownership
The platform should define who owns:

- deployments
- backups
- monitoring
- support escalation
- master data governance
- release approval

## Advanced Extensions and Known Gaps
The current Phase 9 model is strong enough for a serious first production-readiness plan, but some institutions may later require additional operational maturity.

## 1. High-Availability and Failover Strategy
Larger deployments may later need:

- failover database design
- high-availability application hosting
- disaster-recovery environments

## 2. Infrastructure-as-Code and Environment Automation
As operations mature, institutions may later need stronger automation for:

- environment creation
- repeatable deployment infrastructure
- secrets bootstrap

## 3. Compliance and Regulatory Controls
Depending on jurisdiction and institutional obligations, later support may be needed for:

- data-protection compliance controls
- retention-policy enforcement
- audit export readiness

## 4. Penetration Testing and Security Review Cadence
Security maturity may later require:

- regular penetration testing
- dependency review cadence
- security review checklists

## 5. Business Continuity Planning
Beyond backup and restore, some institutions may later need formal continuity planning for extended outages.

## 6. Go-Live Migration and Cutover Strategy
Even with good migration tooling, institutions may later need a more explicit operational plan for first production adoption.

Examples:

- phased versus big-bang go-live
- legacy data migration sequencing
- validation and reconciliation after import
- fallback plan if cutover fails

Possible future planning artifacts:

- go-live checklist
- cutover runbook
- migration reconciliation checklist

Reason this matters:
Initial cutover is one of the highest-risk moments in the whole project lifecycle.

## 7. Support Model and Escalation Policy
Operational maturity often requires a clearer support structure than general incident handling alone.

Examples:

- severity classification
- response targets
- escalation chain
- business-hours versus after-hours responsibilities

Reason this matters:
Without support discipline, institutional users may not know how to report or escalate production issues effectively.

## 8. Background Job Operations Governance
As background processing becomes central to billing, notifications, transcript generation, and policy runs, institutions may later need stronger operational controls.

Examples:

- stuck job handling
- retry limits
- dead-letter strategy
- replay policy
- controlled manual re-run procedures

Reason this matters:
Many production failures occur in asynchronous processing rather than in the visible user interface.

## 9. Admin and Operational Tooling
Production support often requires internal tooling beyond the main end-user experience.

Examples:

- retry failed jobs
- review failed payments
- inspect integration failures
- reissue outputs under controlled workflow
- review audit activity safely

Reason this matters:
Without operational tooling, teams often fall back to risky direct database manipulation.

## 10. Data Quality Monitoring and Reconciliation
Not all production issues are infrastructure failures. Some are data-quality failures that need active monitoring.

Examples:

- missing curriculum assignment for active students
- results published without full approval context
- posted payments with no allocation
- transcript issuance attempted for blocked records

Possible future approaches:

- reconciliation reports
- data quality dashboards
- integrity exception queues

Reason this matters:
Institutional trust depends on both system uptime and data correctness.

## 11. Third-Party Dependency Failure Planning
Production reliability often depends on services the institution does not control directly.

Examples:

- payment provider outage
- email/SMS gateway failure
- external identity provider downtime
- document storage disruption

Reason this matters:
Dependency failures need fallback procedures and clear operational visibility.

## 12. Privacy and Security Incident Response
Because the platform handles sensitive academic and financial records, production maturity may later require a more explicit security-response process.

Examples:

- unauthorized access event
- leaked transcript or result data
- compromised privileged account
- misdirected official report

Reason this matters:
Security incidents often carry legal, reputational, and institutional consequences beyond ordinary technical outages.

## 13. Feature Flags and Staged Enablement
Some institutions may later benefit from enabling features gradually rather than exposing all capabilities immediately.

Examples:

- pilot rollout for one department
- staged transcript release workflows
- limited enablement of finance automation

Reason this matters:
Feature flags and staged rollout can reduce go-live risk in broad institutional systems.

## 14. Operational Documentation and Runbooks
Production ownership becomes fragile if it depends too heavily on individual memory.

Examples:

- deployment runbooks
- restore runbooks
- incident response guides
- support troubleshooting guides
- cutover playbooks

Reason this matters:
A production-ready system requires operational knowledge that survives staff change and handover.

## Minimum Integrity Rules
These should be treated as non-negotiable.

- production actions affecting high-trust records must be attributable
- backups must exist and restores must be testable
- migrations must be controlled and reviewable
- release and rollback procedures must be explicit
- monitoring must exist for critical workflows
- secrets must be managed securely
- environment separation must be real, not nominal

## PostgreSQL Implementation Guidance
Because PostgreSQL is the only target database:

- do not assume that behaviour observed on another engine will be reproduced in production
- run migrations and workflow-critical tests against PostgreSQL in CI, on the same major version as production where possible
- keep deployment tooling aware of the single supported engine, including extension availability and connection limits
- document the supported-production stance clearly

## Suggested Implementation Order Within Phase 9
This phase is cross-cutting and should be applied continuously, but the planning work can be finalized in the following order:

1. security and access hardening
2. audit and logging coverage
3. migration and environment strategy
4. backup and recovery planning
5. testing strategy
6. observability and alerting
7. release and rollback discipline

## Expected Deliverables
By the end of this phase, the project should produce:

- a non-functional requirements checklist
- security and access-control hardening plan
- migration and deployment strategy
- backup and recovery plan
- observability and alerting baseline
- testing strategy covering critical institutional workflows
- release and rollback checklist

## Open Decisions To Resolve Before Production Rollout

### Security
- What is the final role and permission model?
- Will authentication be local, external, or mixed?

### Operations
- Who owns deployments, monitoring, and incident response?
- Which environments are mandatory before production?

### Data Protection
- What is the archival versus deletion policy for each major record category?
- How is sensitive production data protected in non-production use?

### Reliability
- What are the backup frequency and restore expectations?
- Which failures must trigger immediate operational alerts?

### Release Control
- What is the deployment cadence?
- What rollback or forward-fix strategy is acceptable for schema changes?

## Exit Criteria
Do not treat the platform as production-ready until:

- security and permission boundaries are defined
- audit coverage is adequate for high-trust workflows
- migrations are controlled and testable
- backup and restore processes are defined and testable
- observability exists for critical workflows
- release and rollback procedures are documented
- data retention and deletion policies are explicit
- operational ownership is clear

## Recommended Next Action
After this phase is approved, the planning set is structurally complete.

The next practical step is to choose one of these execution paths:

1. convert the phase documents into an implementation roadmap with milestones and delivery order
2. derive an ERD and schema plan from the finalized phases
3. begin actual implementation starting with the foundation modules from Phase 0 and Phase 2
