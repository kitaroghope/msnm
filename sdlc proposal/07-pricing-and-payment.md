# Pricing and Payment

This section provides a commercial structure for system development and long-term support. Final figures should be confirmed after scope validation.

## Development Pricing Options

| Package | Description | Estimated Cost |
| --- | --- | ---: |
| Phase 1 MVP | Core records, authentication, basic admin portal, basic student portal, and deployment | UGX 28,000,000 |
| Full Institutional Release | MVP plus reporting, transcript workflow, richer permissions, data import, training, and handover | UGX 55,000,000 |
| Extended Release | Full release plus advanced analytics, integrations, workflow automation, enhanced audit trail, and deeper reporting | UGX 75,000,000 |

**Recommended option: Full Institutional Release.**

### Why Full Institutional Release Is Recommended

The Full Institutional Release is the recommended option for Mulago School of Nursing and Midwifery for three concrete reasons.

First, the institutional problem is not just an online portal. The school's pain points — manual transcript preparation in InDesign, students lining up to view marks, weak auditability, fragmented finance clearance — are caused by the absence of a centralized source of records. The MVP tier covers login and basic records but does not include the transcript workflow or richer permissions. Without those, the school would still need to keep preparing transcripts manually outside the system, which is the single largest hidden cost in the current process.

Second, the Full Release includes the modules the school has explicitly asked for: reporting, transcript workflow, data import, training, and handover. Training and handover are not optional — a school moving from paper to digital needs structured training, and handover is what protects the institution if the relationship with the developer changes. The MVP does not cover these.

Third, the Extended Release at UGX 75,000,000 is built for institutions that have already stabilized their first digital system and want to layer analytics and integrations on top. Mulago has not yet run its first digital system. Paying for analytics and workflow automation on day one would be buying capability the school cannot yet use. The Full Release gives the school the foundation; the Extended Release can be revisited after 12 to 18 months of operational use.

## Suggested Cost Breakdown for Full Institutional Release

| Work Area | Estimated Cost |
| --- | ---: |
| Discovery and requirements | UGX 4,000,000 |
| System design and prototyping | UGX 6,000,000 |
| Backend API and database development | UGX 18,000,000 |
| User interface development | UGX 16,000,000 |
| Testing, deployment, training, and handover | UGX 7,000,000 |
| Project management and documentation | UGX 4,000,000 |
| **Total** | **UGX 55,000,000** |

## Suggested Payment Milestones

The payment schedule is structured to align payment with verified delivery. The school is not asked to release the largest share until core development has actually been demonstrated.

| Milestone | Payment Percentage |
| --- | ---: |
| Contract signing and project kickoff | 20% |
| Requirements and design approval | 25% |
| Core development demonstration | 30% |
| UAT and deployment readiness | 15% |
| Final deployment and handover | 10% |

The 20% kickoff payment covers initial project setup, environment provisioning, and the first two weeks of discovery. The largest payment (30%) is released only after the school has seen a working demonstration of the core system, which protects the school from overpaying for work it has not yet validated.

## Optional Module Pricing

Some advanced functions may be priced separately if they are not included in the first release.

| Optional Module | Description | Estimated Cost |
| --- | --- | ---: |
| Advanced Transcript Workflow | Transcript templates, approval, issuance, numbering, reissue control, and verification support | UGX 8,000,000 |
| Payment Gateway Integration | Integration with selected payment gateway, payment callbacks, reconciliation support, and testing | UGX 6,000,000 |
| SMS or Email Integration | Notifications for student services, finance alerts, result publication, and workflow updates | UGX 4,000,000 |
| Advanced Reporting Dashboard | Management dashboards, filters, exports, and scheduled reports | UGX 7,000,000 |
| Data Migration | Cleaning, formatting, and importing existing student, academic, and finance records | From UGX 5,000,000 |

### A Note on Data Migration

The "From UGX 5,000,000" figure for data migration is a baseline. Most schools that have been operating on paper, spreadsheets, and InDesign for several years will end up in the UGX 8,000,000 to UGX 12,000,000 range once the actual record volume and inconsistency are measured. A fixed-price data migration assessment is included at no additional cost in the discovery phase so that the school knows the real number before signing.

## Hosting and Infrastructure Recommendation

Hosting is not included in the development pricing because the right hosting choice depends on the school's operational preferences. The proposal recommends a path so the school is not left to choose alone.

### Recommended Path: Managed VPS

For a system of this size (estimated 1,000 to 3,000 active students, 50 to 100 staff, and a transactional academic database), a managed virtual private server is the most cost-effective production environment.

| Option | Indicative Monthly Cost | Suitable For |
| --- | ---: | --- |
| Hostinger Business or equivalent (Kampala region) | UGX 80,000 to UGX 150,000 | Small-to-medium institutional use, single-region access |
| DigitalOcean or Linode managed droplet (2 vCPU, 4 GB RAM, 80 GB SSD) | UGX 120,000 to UGX 200,000 | Reliable production use with predictable performance |
| Local data center or on-premise server (one-time capex) | UGX 4,000,000 to UGX 8,000,000 capex | Schools that require on-premise hosting for data residency |

Backups, SSL certificates, domain registration, and a staging environment are expected as part of the chosen hosting plan. The school should budget approximately UGX 200,000 to UGX 400,000 per month for hosting, domain, and SSL combined during the first year.

### What the Vendor Will Provide

Regardless of the hosting choice, the vendor will:

1. provision the production environment according to the chosen option
2. configure database backups with a documented restore procedure
3. install and renew SSL certificates
4. configure the staging environment for change verification
5. provide a one-page operational runbook so the school's ICT team can perform basic checks

### What the School Owns

The school will own:

1. the hosting account and its credentials
2. the domain name and DNS records
3. the decision on data residency (in-region or on-premise)
4. access to the backup media if data residency requires physical control

## What the Pricing Excludes

Unless separately agreed, the development pricing does not cover:

1. hardware procurement
2. third-party hosting fees
3. payment gateway transaction fees
4. SMS or email provider charges
5. large-scale historical data cleaning beyond the assessed scope
6. unapproved integrations
7. custom mobile application development

The hosting recommendation above gives the school a concrete answer to "where will this run." The other exclusions should be discussed during scope validation if the school wants any of them included.
