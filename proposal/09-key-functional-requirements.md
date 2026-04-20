# Key Functional Requirements

The proposed system for Mulago School of Nursing and Midwifery shall provide the following functional capabilities:

## 1. User Access and Security Functions

The system shall:

- support secure login for authorized users
- support different user categories including students, academic staff, registrar staff, finance staff, management, and administrators
- enforce role-based access control for different functions
- restrict sensitive actions such as result publication, finance reversal, and transcript issuance to authorized users only
- maintain user status and access history as required for administrative control

## 2. Student Records Functions

The system shall:

- create and maintain student records in a controlled manner
- manage departments, programmes, academic years, and semesters
- maintain student academic identity and enrollment context
- preserve record consistency for use in registration, results, finance, and reporting processes
- support governed student lifecycle states such as active, inactive, deferred, withdrawn, graduated, and archived where required

## 3. Curriculum and Enrollment Functions

The system shall:

- manage course units and programme curriculum structure
- support curriculum versioning
- assign students to the correct curriculum version
- define curriculum requirements and academic obligations for students
- support programme enrollment management

## 4. Registration and Course Attempt Functions

The system shall:

- support semester registration
- support course registration for students
- validate course registration against defined academic rules
- prevent invalid or duplicate active registration where policy does not allow it
- create and preserve course attempt history
- support distinction between first attempts, repeats, retakes, and other permitted attempt types

These requirements are necessary because course attempt history is the academic anchor for later mark capture and final result processing (Phase 4: Registration and Teaching, 2026).

## 4A. Future Academic Transition Functions

As a later controlled extension, the system may support:

- transfer admission of a student from another institution
- change of course or programme for an existing student
- controlled reassignment of academic context after institutional approval

Where these workflows are implemented, the system shall:

- capture the transition request and reason
- preserve the student's prior academic context
- record the approved destination programme or course context
- support effective-date based transition control
- support approved credit mapping, exemption, or advanced-standing decisions where applicable
- maintain full auditability of approvals and record changes

These functions should be implemented only after the core academic model is stable because they depend on reliable identity, enrollment, curriculum, and result structures.

## 5. Assessment and Results Functions

The system shall:

- define assessment components for courses
- capture student marks for each assessment component
- distinguish between raw marks and adjusted or moderated marks
- support approval, correction, and locking of marks according to institutional workflow
- apply grading rules to generate final academic results
- support result approval and publication workflows
- distinguish academic result status from publication status
- preserve auditability for all mark and result changes
- support handling of special result states such as withheld, deferred, supplementary, incomplete, passed, and failed

Where later operational depth is required, the system shall support:

- supplementary eligibility and decision handling
- deferred assessment approval and reason capture
- controlled scheduling or follow-up of supplementary or deferred attempts
- appeal or challenge workflows for selected academic outcomes
- governed amendment handling after publication where policy allows

These functions are essential because the planning documents treat marks and results as high-trust records whose integrity affects transcript accuracy and institutional confidence (Phase 5: Assessment and Results, 2026).

## 6. Finance and Billing Functions

The system shall:

- define fee types and fee structures
- generate charges and invoices against students
- record payments received
- allocate payments against invoices or billable items
- calculate and display outstanding balances
- preserve financial transaction traceability
- support balance-based restriction checks where institutional policy requires them
- support finance-related conditions for selected services such as registration clearance or transcript release

These functions are required because finance records influence student-facing service decisions and must remain transaction-safe and auditable (Phase 6: Finance and Billing, 2026).

## 7. Student Self-Service Functions

The system shall allow students to:

- log in securely
- view published academic results
- view academic history as permitted
- view registration status
- view fee balances and payment status
- view relevant notifications
- request or track academic service outputs where implemented

## 7A. Document and Communication Functions

The system shall:

- support storage of document and attachment metadata where required
- support controlled access to uploaded or generated institutional documents
- support event-based notifications for relevant workflows where implemented
- support institutional numbering for records such as student numbers, invoice numbers, receipt numbers, and transcript numbers where required by policy

## 8. Transcript Functions

The system shall:

- generate transcript previews from approved source records
- support official transcript generation
- assign transcript numbers where required
- maintain transcript status through stages such as draft, approved, issued, reissued, or revoked
- record transcript generation and issuance metadata
- ensure transcript outputs are traceable to authoritative academic records
- support controlled reissue where institutional policy allows it

These requirements are necessary because transcripts are official outputs and must not function as substitute academic ledgers (Phase 8: Reporting and Transcript, 2026).

## 9. Reporting Functions

The system shall:

- generate operational reports from institutional records
- generate management reports from approved and traceable data
- preserve report generation metadata where needed
- support report access according to user role and report sensitivity

## 10. Audit and Administrative Control Functions

The system shall:

- record audit logs for sensitive actions
- record who created, modified, approved, published, or issued institutional records where applicable
- preserve historical traceability for marks, results, finance actions, and transcript issuance
- support administrative review of system actions and record history
- support record retention and archival controls where required by institutional policy

## References

- Phase 4: Registration and Teaching. (2026). In `implementation/phase-4 registration and teaching.md`.
- Phase 5: Assessment and Results. (2026). In `implementation/phase-5 assessment and results.md`.
- Phase 6: Finance and Billing. (2026). In `implementation/phase-6 finance and billing.md`.
- Phase 8: Reporting and Transcript. (2026). In `implementation/phase-8 reporting and transcript.md`.
