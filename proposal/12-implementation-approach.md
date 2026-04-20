# Implementation Approach

**Suggested visual:** See Image 8 in [17-image-placeholders.md](/C:/xampp/htdocs/msnm/proposal/17-image-placeholders.md).

The proposed system should be implemented using a phased approach rather than a single full-scale rollout. This approach is appropriate for Mulago School of Nursing and Midwifery because the institution's current challenges are rooted in both missing digital services and weak underlying record structures. A phased implementation allows the school to establish trusted source records first, introduce student-facing and official outputs afterward, and reduce the operational risks that often come with trying to deploy a large system all at once.

The implementation roadmap for this project already recommends staged delivery based on domain dependency rather than convenience. It emphasizes that source-of-truth records must exist before policy decisions, transcript generation, and institutional reporting, and that the first release should remain narrow but structurally correct (Implementation Roadmap, 2026). This makes a phased strategy the most suitable approach for Mulago.

## 1. Phase 1: Platform Foundation

The first phase should establish the technical and operational base required for the rest of the system. This should include:

- user and role foundation
- authentication and access control baseline
- audit and logging baseline
- migration and environment setup
- configuration and operational setup

This phase is necessary because access control, auditability, and deployment discipline should not be postponed until the end of implementation (Implementation Roadmap, 2026; Phase 9: Production Hardening, 2026).

## 2. Phase 2: Student and Academic Identity Foundation

The second phase should establish the basic academic identity records needed by the institution. This should include:

- student records
- departments
- programmes
- academic years
- semesters
- controlled enrollment and origin records where applicable
- baseline student lifecycle states such as deferment, withdrawal, resumption, and archival handling at record level where required

At the end of this phase, the school should have a stable foundation for identifying students and organizing the academic structure in which they operate.

## 3. Phase 3: Curriculum and Registration Backbone

The third phase should focus on what students are expected to study and how they are attached to semester activity. This should include:

- curriculum structure
- curriculum versioning
- programme enrollment
- student curriculum assignment
- semester registration
- course registration
- course attempt history

This phase is important because later marks, results, progression checks, and transcripts depend on correct registration and preserved attempt history.

## 4. Phase 4: Assessment and Results Management

The fourth phase should digitize academic performance handling. This should include:

- assessment component setup
- mark capture
- mark moderation and correction handling
- grading rules
- result generation
- result approval and publication

Where later operational depth is needed, this phase may later be expanded to cover:

- supplementary decision workflows
- deferred assessment workflows
- appeal or challenge handling
- structured post-publication amendment control

This phase should be treated as high priority because marks and results are among the most sensitive records in the system and directly affect transcript credibility (Phase 5: Assessment and Results, 2026).

## 5. Phase 5: Finance and Student Clearance

The fifth phase should introduce student finance capabilities. This should include:

- fee types and fee structures
- billing and invoicing
- payment capture
- payment allocation
- outstanding balance tracking
- finance-aware restrictions where policy requires them

Later finance maturity may also include:

- payment gateway integration
- bank import or reconciliation support
- automated payment notification support

This phase will enable better student account visibility and support institutional decisions tied to payment position.

## 6. Phase 6: Policy and Official Outputs

Once the academic and finance records are stable, the school can implement official decision and output functions. This should include:

- selected eligibility and clearance rules
- transcript generation
- transcript issuance controls
- a limited set of operational and management reports

This phase should come after the core record backbone is stable. The project roadmap explicitly warns against starting with transcripts before results and curriculum are reliable (Implementation Roadmap, 2026).

## 6A. Later Academic Transition Module

After the core academic backbone is working reliably, the school may introduce a dedicated academic transition area covering:

- student transfer from another institution
- change of course or programme
- approved curriculum reassignment
- controlled exemption or credit-recognition decisions linked to transition

This area should be treated as a later module or controlled expansion rather than part of the earliest release. The reason is that these workflows depend on stable student identity, valid programme enrollment, explicit curriculum assignment, and reliable academic history. If they are added too early, they can weaken the integrity of registration, progression, and transcript logic.

For Mulago, the recommended position is:

- include academic transition workflows in the implementation plan
- do not prioritize them ahead of the core backbone
- implement them after curriculum, registration, attempts, and results are already trustworthy

If the school later decides these workflows are frequent enough, they can be delivered as a dedicated module with their own approval and audit rules.

## 7. Phase 7: Hardening, Testing, and Rollout

The final implementation phase should prepare the system for controlled institutional use. This should include:

- backup and recovery preparation
- permission review
- migration rehearsal
- operational monitoring
- user acceptance testing
- rollout planning
- support and escalation procedures
- retention and archival rule review
- numbering and institutional reference policy review

Production hardening should not be treated as optional. The planning documents state clearly that a good business model can still fail if production discipline is weak (Phase 9: Production Hardening, 2026).

## 8. Suggested Release Sequence

For practical institutional rollout, the phases above can be grouped into releases as follows:

**Release 1: Internal Academic Foundation**
- identity records
- academic periods
- programmes
- curriculum structure
- course registration
- attempt history

**Release 2: Assessment and Results**
- mark entry
- grading
- result approval and publication

**Release 3: Finance and Clearance**
- billing
- payments
- balances
- finance-linked restrictions

**Release 4: Transcript and Institutional Outputs**
- transcript generation
- transcript issuance
- operational reporting

**Release 5: Academic Transition and Advanced Governance**
- student transfer from another institution
- change of course or programme
- curriculum reassignment and approved exceptions
- advanced workflow control where required

This staged release approach allows Mulago to realize value progressively while controlling implementation risk.

## 9. Why This Approach Is Suitable for Mulago

This implementation approach is suitable for Mulago School of Nursing and Midwifery because it:

- avoids a risky big-bang rollout
- prioritizes the records that make official outputs trustworthy
- allows staff to adapt gradually to new workflows
- reduces the chance of building student-facing features on weak underlying data
- supports controlled testing and review before wider rollout

Overall, the recommended implementation approach is a controlled phased rollout built on strong academic and operational foundations. This is the most practical and defensible strategy for replacing the school's current manual processes with a reliable digital system.

## References

- Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`.
- Phase 5: Assessment and Results. (2026). In `implementation/phase-5 assessment and results.md`.
- Phase 9: Production Hardening. (2026). In `implementation/phase-9 production hardening.md`.
