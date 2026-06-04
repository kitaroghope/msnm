# Project Governance

Successful implementation will require clear coordination between D'tadeo & Deo Computer Services LTD and Mulago School of Nursing and Midwifery. The structure below makes decision rights, review cadence, and team composition explicit so the school knows who is responsible for what at every stage.

## Client Responsibilities

Mulago School of Nursing and Midwifery will be expected to provide:

1. a named project sponsor (usually the principal or designated deputy) with authority to approve scope and budget changes
2. a named project contact person for day-to-day coordination
3. timely review and feedback (within agreed windows, typically 5 business days)
4. access to required process information, including current forms, workflows, and policy documents
5. sample reports, transcript formats, and academic rules
6. user representatives for testing from registrar, academic, finance, examinations, and student bodies
7. timely approvals at agreed milestones
8. a single point of escalation for stalled decisions

## Developer Responsibilities

D'tadeo & Deo Computer Services LTD will be responsible for:

1. project planning and coordination
2. requirements documentation
3. system design
4. backend and database development
5. user interface development
6. testing and issue correction
7. deployment support
8. training support
9. maintenance and long-term support according to the selected support package

## Implementation Team

The project will be delivered by a small, named team. The school's project sponsor will know the actual people doing the work, not just a generic "team."

| Role | Responsibility | Coverage |
| --- | --- | --- |
| Project Lead | Overall delivery, milestone tracking, client communication, scope control | Full project duration |
| Backend / API Engineer | AdonisJS implementation, database schema, migrations, API endpoints | Milestones 0 to 8 |
| Frontend / UI Engineer | Student portal, staff dashboards, finance workspace, reporting screens | Milestones 1 to 8 |
| Quality and Deployment Engineer | Testing, environment setup, backup verification, deployment, training | Milestones 3 to 8 |

For specialized needs outside the core team (advanced security review, payment gateway integration, SMS or email provider integration, complex data migration), D'tadeo & Deo will engage named subcontractors and disclose them to the school before the work begins. Subcontractor rates are within the rate card shared in the support and improvement section.

If the vendor does not have the in-house capacity for any of these roles at the time of contract signing, the proposal will name a subcontractor or commit to a hiring plan with a named start date. Either path is acceptable; what is not acceptable is leaving capacity implicit.

## Decision Rights (RACI)

RACI clarifies who is Responsible, Accountable, Consulted, and Informed for each major decision.

- **R** = Responsible (does the work)
- **A** = Accountable (owns the outcome; only one per item)
- **C** = Consulted (provides input before decision)
- **I** = Informed (told after the fact)

| Decision | School Sponsor | School Project Contact | Vendor Project Lead | Vendor Engineers | School User Reps |
| --- | --- | --- | --- | --- | --- |
| Approve project scope | A | C | R | I | C |
| Approve functional requirements | I | A | R | C | C |
| Approve system design | I | A | R | C | I |
| Approve database schema | I | C | A, R | C | I |
| Approve UI workflows | I | C | A, R | C | C |
| Approve mark or grade corrections policy | A | C | I | I | C |
| Approve transcript issuance rules | A | C | I | I | C |
| Approve fee structure changes | A | C | I | I | C |
| Sign off on a milestone | A | C | R | I | I |
| Approve scope change | A | C | R | C | I |
| Approve change request under retainer | I | A | R | C | I |
| Approve hosting and infrastructure choice | A | C | R | C | I |
| Approve go-live | A | C | R | C | C |

## Review and Approval Points

The project includes formal review points at:

1. end of discovery
2. requirements approval
3. design approval
4. module demonstration
5. user acceptance testing
6. deployment readiness
7. post-launch review (30 days after go-live)

## Review Cadence

Beyond the formal review points, the project runs on a regular rhythm:

- **Weekly status update** (vendor to school project contact): written, every Friday, covering progress, blockers, decisions needed, and next week.
- **Biweekly review meeting** (vendor project lead and school project contact): 60 minutes, video or in person, covering milestone progress and risks.
- **Monthly steering review** (vendor project lead, school sponsor, school project contact): 30 minutes, covering budget, scope, and strategic decisions.

The school can request an additional review at any time if a concern arises that cannot wait for the next scheduled meeting.

## Escalation Path

If a decision is stalled at the project contact level for more than 5 business days, it escalates to the school sponsor and the vendor project lead. If it remains unresolved at that level for another 5 business days, it escalates to the principal of the school and the director of D'tadeo & Deo Computer Services LTD.
