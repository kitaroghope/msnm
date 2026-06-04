# Stakeholders

**Suggested visual:** See Image 9 in [17-image-placeholders.md](/C:/xampp/htdocs/msnm/proposal/17-image-placeholders.md).

The proposed system will affect several categories of stakeholders at Mulago School of Nursing and Midwifery. Each stakeholder group has a direct interest in how the system is designed, implemented, controlled, and used in daily institutional operations.

The list below describes the stakeholder groups, their interest in the system, and their relative power and interest. A RACI matrix at the end of this section clarifies who is Responsible, Accountable, Consulted, and Informed for the most important decisions during the project.

## 1. Students

Students are the primary beneficiaries of the self-service functions of the proposed system. Their main interest is timely and reliable access to marks, results, registration status, fee information, and official academic outputs. The system is expected to reduce the need for physical follow-up at offices and improve the overall student service experience.

- **Power**: Low individually, high collectively (the project succeeds or fails on student adoption).
- **Interest**: High.
- **Engagement approach**: User representatives from each cohort; usability testing; clear communication about what changes and when.

## 2. Registrar's Office

The registrar's office is a central operational stakeholder because it is directly involved in student records management, registration oversight, academic record control, and transcript-related processes. The office will use the system to manage student identity records, academic periods, registration workflows, and controlled access to official academic information.

- **Power**: High.
- **Interest**: High.
- **Engagement approach**: Primary operational partner; daily contact through the school project contact; member of the milestone review group.

## 3. Academic Staff and Lecturers

Academic staff and lecturers are important stakeholders because they will be involved in teaching-related record workflows, including assessment setup, mark entry, result verification, and related academic processes. Their role in the system is important because marks and results are high-trust records and must be captured and handled through controlled workflows.

- **Power**: Medium to high.
- **Interest**: Medium to high.
- **Engagement approach**: User representatives from each department; training before each release that touches mark entry or results; written guidance for moderation and correction handling.

## 4. Examinations Office or Academic Records Personnel

Where examination management functions are separated operationally, examinations personnel will be key stakeholders in result validation, publication oversight, and transcript preparation workflows. Their interest lies in ensuring that official academic outputs are generated from approved and traceable records.

- **Power**: High.
- **Interest**: High.
- **Engagement approach**: Member of the milestone review group; sign-off authority on result publication and transcript issuance rules.

## 5. Finance Office

The finance office is a major stakeholder because the system will support fee structures, billing, payment capture, balance tracking, and finance-linked institutional controls. Finance staff will rely on the system for student account visibility and for applying payment-related conditions to selected academic services where policy requires it.

- **Power**: High.
- **Interest**: High.
- **Engagement approach**: Member of the milestone review group from Milestone 5 onward; sign-off authority on fee structures and finance-linked restriction rules.

## 6. School Management

School management is a strategic stakeholder because it requires reliable institutional data for decision-making, oversight, operational monitoring, and accountability. Management also has an interest in improving service delivery, reducing manual inefficiencies, and strengthening trust in the school's academic and administrative processes.

- **Power**: Highest.
- **Interest**: High.
- **Engagement approach**: Project sponsor from school management; monthly steering review; sign-off authority on scope, budget, and go-live.

## 7. ICT Support and System Administrators

ICT support personnel and system administrators are stakeholders because they will be responsible for system setup, access administration, technical support, maintenance coordination, and operational continuity. The planning documents recognize that authentication, permissions, audit logging, observability, and deployment discipline are foundational platform concerns and therefore require clear technical ownership (Phase 2b: Cross-Cutting Architecture, 2026).

- **Power**: Medium.
- **Interest**: High.
- **Engagement approach**: Technical counterpart to the vendor team; involved in environment setup, backup verification, and the operational runbook handover.

## 8. Admissions and Enrollment Personnel

If admissions-related records remain within the project scope, admissions staff are also relevant stakeholders. Their role concerns controlled entry of applicants and conversion into student records, ensuring that the academic system begins with valid institutional identity records.

- **Power**: Medium.
- **Interest**: Medium.
- **Engagement approach**: User representatives during Milestone 1 (admissions and identity foundation); consulted on applicant-to-student conversion rules.

## 9. External Institutional Review or Regulatory Interest

Although not necessarily daily users of the platform, external reviewers, inspectors, or other oversight bodies may have an indirect stakeholder interest in the quality, traceability, and defensibility of academic records and official outputs. This is particularly relevant where the school must demonstrate control over student records, results, and transcripts.

- **Power**: Medium to high (external).
- **Interest**: Medium.
- **Engagement approach**: Audit trail design is the primary mitigation; the system should be able to produce a defensible record of who approved what, and when, without additional manual work.

## Decision Rights (RACI)

The matrix below clarifies who is Responsible, Accountable, Consulted, and Informed for the most important decisions during the project.

- **R** = Responsible (does the work)
- **A** = Accountable (owns the outcome; only one A per item)
- **C** = Consulted (provides input before the decision is made)
- **I** = Informed (told after the decision is made)

| Decision | School Management (Sponsor) | Registrar's Office | Academic / Examinations | Finance Office | ICT Support | Vendor Project Lead | Vendor Engineers |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Approve project scope and budget | A | C | C | C | I | R | I |
| Approve functional requirements | I | A | C | C | I | R | C |
| Approve system design | I | A | C | I | C | R | C |
| Approve database schema | I | C | I | I | C | A, R | C |
| Approve UI workflows | I | C | C | C | I | A, R | C |
| Approve mark or grade correction policy | A | C | C | I | I | I | I |
| Approve transcript issuance rules | A | C | C | I | I | I | I |
| Approve fee structure and billing rules | A | C | I | C | I | I | I |
| Approve finance-linked restriction rules | A | C | I | C | I | R | I |
| Sign off on a milestone | A | C | C | C | I | R | I |
| Approve scope or budget change | A | C | C | C | I | R | C |
| Approve go-live | A | C | C | C | C | R | I |

## Engagement Rhythm

To keep all stakeholder groups informed and involved without exhausting them, the project runs on a layered cadence:

- **Weekly written update** to the school project contact, summarising progress, blockers, and decisions needed.
- **Biweekly review meeting** with user representatives from registrar, academic, examinations, and (from Milestone 5) finance.
- **Monthly steering review** with school management (sponsor) for budget, scope, and strategic decisions.
- **Release-based training** for staff and students, scheduled per release rather than per week.

This cadence keeps the operational stakeholders close to the work without overwhelming school management with operational detail.

Overall, the proposed system will require cooperation across academic, administrative, finance, and technical functions. Successful implementation will therefore depend not only on software delivery, but also on stakeholder alignment, role clarity, and acceptance of new institutional workflows.

## References

- Phase 0: Admissions and Foundation. (2026). In `implementation/phase-0 admissions and foundation.md`.
- Phase 2b: Cross-Cutting Architecture. (2026). In `implementation/phase-2b cross-cutting architecture.md`.
- Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`.
- SDLC Proposal, Section 6: Project Governance. (2026). In `sdlc proposal/06-project-governance.md`.
