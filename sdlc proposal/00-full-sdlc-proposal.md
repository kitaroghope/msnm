# SDLC Proposal for an Integrated Student Academic Records and Self-Service Portal

## Prepared For

Mulago School of Nursing and Midwifery

## Prepared By

D'tadeo & Deo Computer Services LTD

## 1. Executive Summary

D'tadeo & Deo Computer Services LTD proposes to design, develop, deploy, and support an Integrated Student Academic Records and Self-Service Portal for Mulago School of Nursing and Midwifery using a structured Software Development Life Cycle approach.

The proposed system will address the institution's need for reliable student records, controlled academic workflows, self-service access, finance visibility, transcript support, and management reporting. The project will be delivered through clear phases covering discovery, requirements analysis, system design, development, testing, deployment, training, and long-term support.

The technical baseline for the project will use AdonisJS for the API layer and PostgreSQL for the database. User interfaces will be selected according to each user group's needs, including student self-service, staff operations, finance workflows, academic records management, and reporting.

## 2. Project Understanding

Mulago School of Nursing and Midwifery requires a reliable digital platform to improve academic records management and student service delivery. Current manual and fragmented processes create avoidable delays, repeated office follow-up, limited auditability, and increased risk around marks, results, finance clearance, and transcript preparation.

The proposed system is expected to support student records, academic setup, registration, assessment, results, finance status, self-service access, transcript workflows, reporting, permissions, audit trails, and operational control.

## 3. Proposed Technical Approach

The backend API will be developed using AdonisJS. PostgreSQL will be the production database for the deployment at Mulago School of Nursing and Midwifery, chosen for its strong relational integrity, controlled transactions, and reporting capability.

The application, however, will be developed against a database abstraction layer so that development, testing, and smaller deployments can run on MySQL or SQLite without changing business logic. This is consistent with the project's implementation roadmap, which calls for UUID-only identifiers and a data-access strategy that does not lock the institution to a single database engine. The school's existing XAMPP/MySQL environment, regional hosting options, and any future migration path are all supported.

User interfaces will vary according to user need, with student screens prioritizing simplicity and staff screens prioritizing workflow efficiency, review queues, tables, filters, approvals, and administrative control.

The system will use a modular API-driven architecture so that academic records, finance, reporting, transcript support, and administration can be developed and expanded in a controlled way.

## 4. SDLC Implementation Plan

The project will follow these phases:

1. Initiation and discovery
2. Requirements analysis
3. System design
4. Development
5. Testing and quality assurance
6. Deployment and training
7. Maintenance and continuous improvement

Each phase will produce reviewable deliverables and approval points so the school can confirm progress before the next stage.

## 5. Deliverables

The project deliverables will include requirements documentation, system architecture, database schema, AdonisJS API backend, user interface modules, authentication and role-based access control, student records, registration workflows, assessment and results support, finance and clearance support, transcript and reporting support where included, audit controls, testing reports, deployment setup, training, and support planning.

## 6. Project Governance

Mulago School of Nursing and Midwifery will provide a named project sponsor, a named project contact, process information, sample forms and reports, institutional rules, user representatives for testing, and timely approvals. D'tadeo & Deo Computer Services LTD will provide planning, documentation, design, development, testing, deployment support, training support, and maintenance according to the selected support package.

The project will be delivered by a small, named team covering project lead, backend, frontend, and quality/deployment responsibilities. Specialized needs (security review, gateway integration, complex migration) will be handled by named subcontractors disclosed to the school before the work begins.

Decision rights are made explicit through a RACI matrix covering scope approval, requirements, design, schema, UI workflows, mark or grade correction policy, transcript issuance rules, fee structure, finance-linked restrictions, milestone sign-off, scope changes, and go-live. The project runs on a layered review cadence: weekly written status update, biweekly review meeting with user representatives, and a monthly steering review with school management.

## 7. Pricing and Payment

Final pricing should be confirmed after scope validation. The figures below provide a practical baseline for budgeting and negotiation.

| Package | Description | Estimated Cost |
| --- | --- | ---: |
| Phase 1 MVP | Core records, authentication, basic admin portal, basic student portal, and deployment | UGX 28,000,000 |
| Full Institutional Release | MVP plus reporting, transcript workflow, richer permissions, data import, training, and handover | UGX 55,000,000 |
| Extended Release | Full release plus advanced analytics, integrations, workflow automation, enhanced audit trail, and deeper reporting | UGX 75,000,000 |

Recommended package: Full Institutional Release.

The Full Institutional Release is recommended because the school's pain points are caused by the absence of centralized source records, not just the absence of a portal. The MVP covers login and basic records but does not include the transcript workflow or richer permissions — without those, the school would still need to prepare transcripts manually outside the system, which is the single largest hidden cost in the current process. The Extended Release is built for institutions that have already stabilized a first digital system and want to layer analytics and integrations; paying for that on day one would be buying capability the school cannot yet use.

### Suggested Cost Breakdown for Full Institutional Release

| Work Area | Estimated Cost |
| --- | ---: |
| Discovery and requirements | UGX 4,000,000 |
| System design and prototyping | UGX 6,000,000 |
| Backend API and database development | UGX 18,000,000 |
| User interface development | UGX 16,000,000 |
| Testing, deployment, training, and handover | UGX 7,000,000 |
| Project management and documentation | UGX 4,000,000 |
| **Total** | **UGX 55,000,000** |

### Payment Milestones

The payment schedule aligns payment with verified delivery. The school is not asked to release the largest share until core development has actually been demonstrated.

| Milestone | Payment Percentage |
| --- | ---: |
| Contract signing and project kickoff | 20% |
| Requirements and design approval | 25% |
| Core development demonstration | 30% |
| UAT and deployment readiness | 15% |
| Final deployment and handover | 10% |

### Optional Modules

| Optional Module | Description | Estimated Cost |
| --- | --- | ---: |
| Advanced Transcript Workflow | Templates, approval, issuance, numbering, reissue control, verification support | UGX 8,000,000 |
| Payment Gateway Integration | Gateway integration, callbacks, reconciliation, testing | UGX 6,000,000 |
| SMS or Email Integration | Notifications for student services, finance alerts, result publication, and workflow updates | UGX 4,000,000 |
| Advanced Reporting Dashboard | Management dashboards, filters, exports, scheduled reports | UGX 7,000,000 |
| Data Migration | Cleaning, formatting, and importing existing student, academic, and finance records | From UGX 5,000,000 |

Most schools that have been operating on paper, spreadsheets, and InDesign for several years will end up in the UGX 8,000,000 to UGX 12,000,000 range for data migration once the actual record volume and inconsistency are measured. A fixed-price migration assessment is included in the discovery phase so the school knows the real number before signing.

### Hosting and Infrastructure Recommendation

Hosting is not included in the development pricing because the right hosting choice depends on the school's operational preferences. For a system of this size (estimated 1,000 to 3,000 active students, 50 to 100 staff), a managed virtual private server is the most cost-effective production environment.

| Option | Indicative Monthly Cost | Suitable For |
| --- | ---: | --- |
| Hostinger Business or equivalent (Kampala region) | UGX 80,000 to UGX 150,000 | Small-to-medium institutional use, single-region access |
| DigitalOcean or Linode managed droplet (2 vCPU, 4 GB RAM, 80 GB SSD) | UGX 120,000 to UGX 200,000 | Reliable production use with predictable performance |
| Local data center or on-premise server | UGX 4,000,000 to UGX 8,000,000 capex | Schools that require on-premise hosting for data residency |

The school should budget approximately UGX 200,000 to UGX 400,000 per month for hosting, domain, and SSL combined during the first year. The vendor will provision the production environment, configure backups, install SSL certificates, set up a staging environment, and provide a one-page operational runbook. The school owns the hosting account, domain, and the decision on data residency.

### Exclusions

Unless separately agreed, the development pricing does not cover hardware procurement, third-party hosting fees, payment gateway transaction fees, SMS or email provider charges, large-scale historical data cleaning beyond the assessed scope, unapproved integrations, or custom mobile application development.

## 8. Long-Term Support and Development

The support structure has been reshaped to be predictable for the school. The previous version included a Continuous Development support package at UGX 5,000,000 per month, which worked out to UGX 60,000,000 per year — more than the cost of the system itself. That figure has been removed. Continuous improvement is now handled through a quarterly retainer or a transparent change-request rate card, both of which let the school pay for what it actually uses.

| Package | Monthly Fee | Suitable For | Included Support |
| --- | ---: | --- | --- |
| Essential Support | UGX 1,500,000 per month | Light operational support | Bug fixes, email or phone support, minor configuration help, monthly health check, and basic backup review |
| Standard Support | UGX 3,000,000 per month | Active departmental use | Essential support plus priority issue handling, monthly maintenance, small workflow refinements, backup review, and user assistance |

### Continuous Improvement: Two Paths

**Path A: Quarterly Improvement Retainer.** A fixed quarterly retainer reserves a block of development time the school can draw on as needed. Unused hours do not roll over beyond the quarter.

| Retainer | Quarterly Fee | Included Development Time | Effective Hourly Rate |
| --- | ---: | --- | ---: |
| Light | UGX 4,500,000 per quarter | 16 hours per month (48 per quarter) | UGX 93,750 per hour |
| Standard | UGX 9,000,000 per quarter | 36 hours per month (108 per quarter) | UGX 83,333 per hour |
| Extended | UGX 16,000,000 per quarter | 72 hours per month (216 per quarter) | UGX 74,074 per hour |

**Path B: Change-Request Rate Card.** The school pays for improvement work as it is requested, with no retainer. Each request is scoped, quoted, and approved in writing before work begins.

| Work Type | Rate |
| --- | ---: |
| Minor UI or report adjustment (under 8 hours) | UGX 125,000 per hour |
| Workflow refinement (8 to 24 hours) | UGX 110,000 per hour, quoted as a fixed package |
| New module or major feature (over 24 hours) | Scoped and quoted separately, typically UGX 90,000 to UGX 100,000 per hour |

### Recommended Combination for the First Year

For a school going live for the first time, the recommended combination is Standard Support (UGX 3,000,000 per month) plus the Light Quarterly Retainer (UGX 4,500,000 per quarter) for the first 12 months. This works out to approximately UGX 4,500,000 per month for the first year, with the flexibility to drop the retainer in year two once the system has stabilized.

## 9. Assumptions and Exclusions

This proposal assumes timely access to stakeholders, availability of institutional policies, provision of sample reports and transcript formats, confirmation of scope before development, agreed hosting arrangements, and acceptance of phased delivery.

Unless separately agreed, this proposal excludes hardware procurement, third-party hosting fees, payment gateway transaction fees, SMS or email provider charges, large-scale historical data cleaning, unapproved integrations, and custom mobile application development.

## 10. Conclusion

D'tadeo & Deo Computer Services LTD proposes a structured SDLC-based implementation of an Integrated Student Academic Records and Self-Service Portal for Mulago School of Nursing and Midwifery.

The proposed approach is practical because it begins with institutional understanding and requirements, proceeds through structured design and phased development, and includes testing, deployment, training, and long-term support. The recommended technical baseline of AdonisJS and PostgreSQL provides a strong foundation for a maintainable, auditable, and scalable institutional system.
