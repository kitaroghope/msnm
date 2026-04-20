# Non-Functional Requirements

In addition to meeting its functional objectives, the proposed system for Mulago School of Nursing and Midwifery shall satisfy the following non-functional requirements. These requirements are necessary to ensure that the system is secure, reliable, auditable, maintainable, and suitable for real institutional use.

## 1. Security

The system shall:

- enforce secure authentication for all users
- enforce role-based authorization for all protected functions
- apply explicit permissions to high-risk actions such as result publication, finance reversal, and transcript issuance
- protect confidential student, academic, and financial information from unauthorized access
- support secure handling of passwords, credentials, and system secrets

Security is a core requirement because the project architecture treats access control as a foundational platform concern rather than a later enhancement (Phase 2b: Cross-Cutting Architecture, 2026; Phase 9: Production Hardening, 2026).

## 2. Auditability and Traceability

The system shall:

- record audit trails for sensitive actions
- identify who performed an action, what action was taken, and when it occurred
- preserve historical traceability for mark changes, result approval, finance actions, and transcript issuance
- prevent ordinary users from editing audit logs through normal business workflows

This requirement is necessary because the institution must be able to explain changes to high-trust records and official outputs (Phase 2b: Cross-Cutting Architecture, 2026).

## 3. Reliability

The system shall:

- operate consistently during normal institutional use
- preserve data integrity during routine transactions
- reduce the risk of inconsistent records across academic, finance, and reporting functions
- handle high-trust workflows in a controlled and dependable manner

Reliability is especially important because the system will be used for records that affect results, finance clearance, and official documents.

## 4. Availability

The system shall:

- be available to authorized users during expected operational periods
- support access to student self-service functions and internal administrative workflows with minimal avoidable downtime
- be deployed in a way that supports continuous institutional operations as usage grows

## 5. Performance

The system shall:

- respond in a timely manner during ordinary user activity
- support routine tasks such as login, record lookup, result viewing, billing access, and transcript generation without unreasonable delay
- handle concurrent use by multiple users without unacceptable degradation in core operations

Phase 9 of the implementation planning identifies performance and concurrency readiness as part of production suitability (Phase 9: Production Hardening, 2026).

## 6. Usability

The system shall:

- provide interfaces that are understandable to both students and staff
- support efficient completion of routine tasks with minimal complexity
- reduce the need for repeated physical follow-up for basic services
- present information clearly enough to support confidence in academic and administrative records

This requirement is particularly important for student self-service adoption and for reducing congestion at administrative offices.

## 7. Maintainability

The system shall:

- be structured in a way that supports controlled updates and future extension
- preserve clear domain boundaries between academics, finance, reporting, and access control
- support maintainable configuration, testing, and deployment practices
- avoid unnecessary dependence on fragile manual fixes or undocumented workflows

This aligns with the roadmap's recommendation to build a structurally correct foundation before expanding functionality (Implementation Roadmap, 2026).

## 8. Scalability

The system shall:

- support growth in student numbers, records, and routine transactions
- allow additional institutional functions to be introduced in later phases without redesigning the entire platform
- support future expansion of reporting, governance, and automation features where required

## 9. Data Integrity

The system shall:

- preserve consistency between source records and generated outputs
- ensure that transcripts and reports are derived from authoritative records
- protect against silent overwriting of sensitive academic and financial data
- maintain accurate relationships between student identity, registration, marks, results, and issued outputs

This requirement is central to the project because the system is expected to build foundational truth before generating policy decisions, transcripts, and reports (Implementation Roadmap, 2026; Phase 8: Reporting and Transcript, 2026).

## 10. Backup and Recovery

The system shall:

- support regular backup of institutional data
- support restoration of data after system failure or operational incident
- include recovery procedures that are practical and testable
- protect transcript metadata, academic records, and finance records in backup planning

Phase 9 explicitly states that recovery must be real and tested rather than theoretical (Phase 9: Production Hardening, 2026).

## 11. Portability and Deployment Readiness

The system shall:

- support disciplined deployment and upgrade procedures
- support portable implementation practices across the planned database options where applicable
- avoid design choices that make operation dependent on undocumented environment-specific behavior
- support institutional rollout in a controlled and reviewable manner

## 11A. Retention and Archival Governance

The system shall:

- support explicit data retention and archival rules for major record categories
- preserve records that must remain historically referenceable for academic, finance, audit, or official-document purposes
- distinguish between archival, retention, and deletion actions according to institutional policy

This is necessary because the implementation planning treats retention and archival discipline as part of production and governance readiness (Phase 2b: Cross-Cutting Architecture, 2026; Phase 9: Production Hardening, 2026).

## 12. Operational Monitoring

The system shall:

- support detection of failures affecting key workflows
- provide enough operational visibility to investigate problems in results, finance, reporting, and background processing
- support administrative diagnosis of issues that affect service delivery

This is necessary because an institutional system cannot be considered production-ready if failures cannot be detected and investigated promptly (Phase 9: Production Hardening, 2026).

## 12A. Integration Readiness

The system shall:

- be designed to allow later integration with payment gateways, bank import processes, email services, and SMS services where required
- preserve portability and control even where such integrations are introduced in later phases

This requirement is important because the implementation planning already anticipates integrations for finance and communications even where they are not part of the earliest release (Phase 2b: Cross-Cutting Architecture, 2026; Phase 6: Finance and Billing, 2026).

## References

- Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`.
- Phase 2b: Cross-Cutting Architecture. (2026). In `implementation/phase-2b cross-cutting architecture.md`.
- Phase 6: Finance and Billing. (2026). In `implementation/phase-6 finance and billing.md`.
- Phase 8: Reporting and Transcript. (2026). In `implementation/phase-8 reporting and transcript.md`.
- Phase 9: Production Hardening. (2026). In `implementation/phase-9 production hardening.md`.
