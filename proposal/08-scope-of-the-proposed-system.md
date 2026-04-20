# Scope of the Proposed System

**Suggested visual:** See Image 5 and Image 6 in [17-image-placeholders.md](/C:/xampp/htdocs/msnm/proposal/17-image-placeholders.md).

The proposed system for Mulago School of Nursing and Midwifery will cover the core academic, administrative, finance, and reporting processes required to improve student service delivery and strengthen control over institutional records. Its scope is based on the phased implementation roadmap already defined for the project and is intended to prioritize the essential operational backbone before advanced extensions are added (Implementation Roadmap, 2026).

The system will cover the following areas:

## 1. User Access and Roles

The system will provide controlled user access for:

- students
- registrar staff
- academic staff
- examinations personnel
- finance staff
- management
- system administrators

This area will include user accounts, role assignment, permission boundaries, and staff profile support. The access model will ensure that students and staff interact with the system according to their institutional responsibilities rather than through shared or informal access practices (Phase 0: Admissions and Foundation, 2026).

## 2. Student and Academic Identity Management

The system will support:

- student records
- departments
- programmes
- academic years
- semesters
- controlled student creation and enrollment context

This part of the scope establishes the academic identity foundation on which later registration, results, and reporting depend.

Where institutionally required, later student lifecycle control may also cover:

- deferment of study
- resumption after deferment
- withdrawal from study
- inactive, completed, graduated, or archived status control

## 3. Curriculum and Enrollment Management

The system will support:

- programme enrollment
- course unit catalog management
- curriculum structure
- curriculum versioning
- curriculum requirement definition
- student curriculum assignment

This will allow the school to define what each student is expected to study and preserve the academic structure needed for progression, results, and transcript generation.

## 4. Registration and Course Attempt Management

The system will support:

- semester registration
- course offerings
- teaching assignments
- course registration
- course attempts
- basic repeat and retake tracking

This area ensures that semester activity is recorded in a way that preserves historical academic attempts and supports later result processing.

## 4A. Controlled Academic Transition Workflows

The system may later support controlled academic transition workflows such as:

- student transfer from another institution
- change of course or programme
- internal programme migration under approved institutional process

These workflows are recognized as valid institutional needs, but they should not be treated as simple form-entry functions. They affect academic identity, programme enrollment, curriculum assignment, exemption or credit decisions, registration validity, and later transcript interpretation. For that reason, they are better introduced after the core student, curriculum, registration, and results backbone is stable.

Where implemented, this area should support:

- formal request capture
- approval workflow
- effective date control
- old and new programme context tracking
- curriculum reassignment
- transfer-credit, exemption, or advanced-standing decisions where approved
- audit trail for transition decisions

This area is best treated as a controlled extension or later dedicated module rather than part of the initial minimum release.

## 5. Assessment and Results Management

The system will support:

- assessment component definition
- mark entry by authorized users
- mark moderation and correction handling
- grading rule management
- result generation
- result approval and publication
- audit trail for result-related changes

As the platform matures, this area may also support controlled handling for:

- supplementary assessment workflows
- deferred assessment workflows
- result appeal or challenge workflows
- approved amendments linked to published outcomes

This area is within scope because marks and results form the academic performance ledger and must be handled through controlled workflows if transcript accuracy is to be trusted (Phase 5: Assessment and Results, 2026).

## 6. Student Finance and Clearance Support

The system will support:

- fee type and fee structure setup
- charge generation
- invoice management
- payment capture
- payment allocation
- outstanding balance tracking
- finance-aware restriction checks where policy requires them

This scope is necessary to support billing, student account visibility, and institutional decisions linked to payment position, including where finance status affects selected academic services (Phase 6: Finance and Billing, 2026).

## 7. Student Self-Service Portal

The student-facing portal will support:

- secure login
- viewing published marks and results as permitted
- viewing registration status
- viewing fee balance and payment position
- viewing academic history
- requesting or following up approved academic service outputs where implemented
- receiving academic and administrative notifications where implemented

This part of the scope directly addresses the current problem of students physically lining up at offices to obtain routine academic information.

## 8. Transcript and Reporting Functions

The system will support:

- live transcript preview from approved records
- official transcript generation
- transcript issuance control
- transcript numbering and status tracking
- issued transcript metadata or snapshot references
- a limited set of operational and management reports

These functions are included on the condition that they are built on top of reliable academic source data and governed through explicit issuance controls. The system will treat transcripts and reports as outputs derived from source records, not as substitute sources of truth (Phase 8: Reporting and Transcript, 2026).

## 9. Audit, Security, and Operational Control

The system will also cover:

- activity and audit logging
- authentication baseline
- permission enforcement
- background processing where required
- document and notification support where applicable
- numbering and reference generation where required
- record retention and archival policy support
- backup and operational readiness considerations

These controls are within scope because they are necessary for a credible production system and should not be postponed until the end of implementation (Implementation Roadmap, 2026).

## 10. Items Proposed for Deferral

To keep the first implementation realistic, the following items may be deferred to later phases unless the school decides otherwise:

- advanced admissions workflow detail
- scholarship and sponsorship handling
- advanced specialization handling
- curriculum transition workflow
- exemptions and waivers
- student transfer from another institution workflow
- change of course or programme workflow
- deferment and resumption workflow
- withdrawal workflow
- attendance and waitlists
- advanced add/drop history
- structured amendment boards and appeals
- detailed supplementary and deferred process workflow
- advanced notification automation
- payment gateway or bank integration
- installment plans and refund workflows
- detailed reconciliation tooling
- external transcript authenticity verification
- scheduled reporting
- advanced template versioning

This phased scope is consistent with the roadmap principle of keeping the first release narrow but structurally correct.

## References

- Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`.
- Phase 0: Admissions and Foundation. (2026). In `implementation/phase-0 admissions and foundation.md`.
- Phase 5: Assessment and Results. (2026). In `implementation/phase-5 assessment and results.md`.
- Phase 6: Finance and Billing. (2026). In `implementation/phase-6 finance and billing.md`.
- Phase 8: Reporting and Transcript. (2026). In `implementation/phase-8 reporting and transcript.md`.
