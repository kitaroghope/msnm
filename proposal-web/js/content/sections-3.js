export const sectionGroupThree = [
  {
    id: "requirements",
    number: "9",
    title: "Key Functional Requirements",
    paragraphs: [
      "The proposed system for Mulago School of Nursing and Midwifery shall provide the following functional capabilities:"
    ],
    columns: [
      {
        title: "1. User Access and Security Functions",
        items: [
          "support secure login for authorized users",
          "support different user categories including students, academic staff, registrar staff, finance staff, management, and administrators",
          "enforce role-based access control for different functions",
          "restrict sensitive actions such as result publication, finance reversal, and transcript issuance to authorized users only",
          "maintain user status and access history as required for administrative control"
        ]
      },
      {
        title: "2. Student Records Functions",
        items: [
          "create and maintain student records in a controlled manner",
          "manage departments, programmes, academic years, and semesters",
          "maintain student academic identity and enrollment context",
          "preserve record consistency for use in registration, results, finance, and reporting processes",
          "support governed student lifecycle states such as active, inactive, deferred, withdrawn, graduated, and archived where required"
        ]
      },
      {
        title: "3. Curriculum and Enrollment Functions",
        items: [
          "manage course units and programme curriculum structure",
          "support curriculum versioning",
          "assign students to the correct curriculum version",
          "define curriculum requirements and academic obligations for students",
          "support programme enrollment management"
        ]
      },
      {
        title: "4. Registration and Course Attempt Functions",
        items: [
          "support semester registration",
          "support course registration for students",
          "validate course registration against defined academic rules",
          "prevent invalid or duplicate active registration where policy does not allow it",
          "create and preserve course attempt history",
          "support distinction between first attempts, repeats, retakes, and other permitted attempt types"
        ]
      },
      {
        title: "5. Assessment and Results Functions",
        items: [
          "define assessment components for courses",
          "capture student marks for each assessment component",
          "distinguish between raw marks and adjusted or moderated marks",
          "support approval, correction, and locking of marks according to institutional workflow",
          "apply grading rules to generate final academic results",
          "support result approval and publication workflows",
          "distinguish academic result status from publication status",
          "preserve auditability for all mark and result changes",
          "support handling of special result states such as withheld, deferred, supplementary, incomplete, passed, and failed"
        ]
      },
      {
        title: "6. Finance and Billing Functions",
        items: [
          "define fee types and fee structures",
          "generate charges and invoices against students",
          "record payments received",
          "allocate payments against invoices or billable items",
          "calculate and display outstanding balances",
          "preserve financial transaction traceability",
          "support balance-based restriction checks where institutional policy requires them",
          "support finance-related conditions for selected services such as registration clearance or transcript release"
        ]
      },
      {
        title: "7. Student Self-Service Functions",
        items: [
          "log in securely",
          "view published academic results",
          "view academic history as permitted",
          "view registration status",
          "view fee balances and payment status",
          "view relevant notifications",
          "request or track academic service outputs where implemented"
        ]
      },
      {
        title: "8. Transcript Functions",
        items: [
          "generate transcript previews from approved source records",
          "support official transcript generation",
          "assign transcript numbers where required",
          "maintain transcript status through stages such as draft, approved, issued, reissued, or revoked",
          "record transcript generation and issuance metadata",
          "ensure transcript outputs are traceable to authoritative academic records",
          "support controlled reissue where institutional policy allows it"
        ]
      },
      {
        title: "9. Reporting Functions",
        items: [
          "generate operational reports from institutional records",
          "generate management reports from approved and traceable data",
          "preserve report generation metadata where needed",
          "support report access according to user role and report sensitivity"
        ]
      },
      {
        title: "10. Audit and Administrative Control Functions",
        items: [
          "record audit logs for sensitive actions",
          "record who created, modified, approved, published, or issued institutional records where applicable",
          "preserve historical traceability for marks, results, finance actions, and transcript issuance",
          "support administrative review of system actions and record history",
          "support record retention and archival controls where required by institutional policy"
        ]
      }
    ],
    references: [
      "Phase 4: Registration and Teaching. (2026). In `implementation/phase-4 registration and teaching.md`.",
      "Phase 5: Assessment and Results. (2026). In `implementation/phase-5 assessment and results.md`.",
      "Phase 6: Finance and Billing. (2026). In `implementation/phase-6 finance and billing.md`.",
      "Phase 8: Reporting and Transcript. (2026). In `implementation/phase-8 reporting and transcript.md`."
    ]
  },
  {
    id: "nonfunctional",
    number: "10",
    title: "Non-Functional Requirements",
    paragraphs: [
      "In addition to meeting its functional objectives, the proposed system for Mulago School of Nursing and Midwifery shall satisfy the following non-functional requirements. These requirements are necessary to ensure that the system is secure, reliable, auditable, maintainable, and suitable for real institutional use."
    ],
    columns: [
      {
        title: "1. Security",
        items: [
          "enforce secure authentication for all users",
          "enforce role-based authorization for all protected functions",
          "apply explicit permissions to high-risk actions such as result publication, finance reversal, and transcript issuance",
          "protect confidential student, academic, and financial information from unauthorized access",
          "support secure handling of passwords, credentials, and system secrets"
        ]
      },
      {
        title: "2. Auditability and Traceability",
        items: [
          "record audit trails for sensitive actions",
          "identify who performed an action, what action was taken, and when it occurred",
          "preserve historical traceability for mark changes, result approval, finance actions, and transcript issuance",
          "prevent ordinary users from editing audit logs through normal business workflows"
        ]
      },
      {
        title: "3. Reliability",
        items: [
          "operate consistently during normal institutional use",
          "preserve data integrity during routine transactions",
          "reduce the risk of inconsistent records across academic, finance, and reporting functions",
          "handle high-trust workflows in a controlled and dependable manner"
        ]
      },
      {
        title: "4. Availability",
        items: [
          "be available to authorized users during expected operational periods",
          "support access to student self-service functions and internal administrative workflows with minimal avoidable downtime",
          "be deployed in a way that supports continuous institutional operations as usage grows"
        ]
      },
      {
        title: "5. Performance",
        items: [
          "respond in a timely manner during ordinary user activity",
          "support routine tasks such as login, record lookup, result viewing, billing access, and transcript generation without unreasonable delay",
          "handle concurrent use by multiple users without unacceptable degradation in core operations"
        ]
      },
      {
        title: "6. Usability",
        items: [
          "provide interfaces that are understandable to both students and staff",
          "support efficient completion of routine tasks with minimal complexity",
          "reduce the need for repeated physical follow-up for basic services",
          "present information clearly enough to support confidence in academic and administrative records"
        ]
      },
      {
        title: "7. Maintainability",
        items: [
          "be structured in a way that supports controlled updates and future extension",
          "preserve clear domain boundaries between academics, finance, reporting, and access control",
          "support maintainable configuration, testing, and deployment practices",
          "avoid unnecessary dependence on fragile manual fixes or undocumented workflows"
        ]
      },
      {
        title: "8. Scalability",
        items: [
          "support growth in student numbers, records, and routine transactions",
          "allow additional institutional functions to be introduced in later phases without redesigning the entire platform",
          "support future expansion of reporting, governance, and automation features where required"
        ]
      },
      {
        title: "9. Data Integrity",
        items: [
          "preserve consistency between source records and generated outputs",
          "ensure that transcripts and reports are derived from authoritative records",
          "protect against silent overwriting of sensitive academic and financial data",
          "maintain accurate relationships between student identity, registration, marks, results, and issued outputs"
        ]
      },
      {
        title: "10. Backup and Recovery",
        items: [
          "support regular backup of institutional data",
          "support restoration of data after system failure or operational incident",
          "include recovery procedures that are practical and testable",
          "protect transcript metadata, academic records, and finance records in backup planning"
        ]
      },
      {
        title: "11. Portability and Deployment Readiness",
        items: [
          "support disciplined deployment and upgrade procedures",
          "support portable implementation practices across the planned database options where applicable",
          "avoid design choices that make operation dependent on undocumented environment-specific behavior",
          "support institutional rollout in a controlled and reviewable manner"
        ]
      },
      {
        title: "11A. Retention and Archival Governance",
        items: [
          "support explicit data retention and archival rules for major record categories",
          "preserve records that must remain historically referenceable for academic, finance, audit, or official-document purposes",
          "distinguish between archival, retention, and deletion actions according to institutional policy"
        ]
      },
      {
        title: "12. Operational Monitoring",
        items: [
          "support detection of failures affecting key workflows",
          "provide enough operational visibility to investigate problems in results, finance, reporting, and background processing",
          "support administrative diagnosis of issues that affect service delivery"
        ]
      },
      {
        title: "12A. Integration Readiness",
        items: [
          "be designed to allow later integration with payment gateways, bank import processes, email services, and SMS services where required",
          "preserve portability and control even where such integrations are introduced in later phases"
        ]
      }
    ],
    references: [
      "Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`.",
      "Phase 2b: Cross-Cutting Architecture. (2026). In `implementation/phase-2b cross-cutting architecture.md`.",
      "Phase 6: Finance and Billing. (2026). In `implementation/phase-6 finance and billing.md`.",
      "Phase 8: Reporting and Transcript. (2026). In `implementation/phase-8 reporting and transcript.md`.",
      "Phase 9: Production Hardening. (2026). In `implementation/phase-9 production hardening.md`."
    ]
  },
  {
    id: "benefits",
    number: "11",
    title: "Expected Benefits",
    note: "Suggested visual: See Image 7 in the appendix.",
    paragraphs: [
      "The implementation of an Integrated Student Academic Records and Self-Service Portal at Mulago School of Nursing and Midwifery is expected to deliver significant benefits to students, staff, management, and the institution as a whole.",
      "The system will improve access to academic services by allowing students to view results, registration status, and fee information through a secure self-service platform. This will reduce the need for students to line up physically at offices for routine inquiries and will improve the speed and convenience of service delivery.",
      "By shifting common student inquiries from manual counters to digital access, the system will reduce congestion at registrar, examinations, and finance offices. This will allow administrative staff to focus more on review, approval, exception handling, and records control rather than repetitive front-desk queries.",
      "The system will improve the quality and consistency of academic records by managing marks, results, and transcript workflows from connected source data. The planning documents emphasize that poorly modeled results processes lead to transcript inaccuracies, progression errors, and weak institutional confidence, while controlled academic records improve defensibility and traceability (Phase 5: Assessment and Results, 2026).",
      "The school will benefit from replacing manual transcript preparation with a governed transcript-generation process based on approved academic records. This will reduce the risk of inconsistency, missing data, and untraceable document changes. It will also improve the school's ability to issue, reissue, and verify official academic outputs in a controlled manner (Phase 8: Reporting and Transcript, 2026).",
      "The proposed system will provide better institutional accountability by recording who performed sensitive actions, when those actions occurred, and what records were affected. This will strengthen trust in results management, finance operations, and official document issuance.",
      "The system will provide better visibility into student billing, payments, and balances. It will also support more consistent application of finance-related restrictions such as clearance decisions and transcript release conditions where policy requires them. This is important because finance errors create immediate operational distrust and can affect student-facing academic processes (Phase 6: Finance and Billing, 2026).",
      "Management and operational teams will benefit from reports generated from centralized and traceable records rather than fragmented manual sources. This will improve institutional visibility, support planning, and reduce the likelihood of conflicting figures across departments.",
      "The system will reduce duplicate data entry, repeated manual verification, and dependence on external document preparation tools for core academic services. This will improve staff productivity and reduce turnaround time for important services.",
      "As student numbers and service demands increase, the proposed system will provide a more scalable administrative foundation than the current manual approach. The project roadmap supports this by recommending a staged but structurally correct implementation beginning with identity, curriculum, registration, results, and finance before expanding into official outputs and advanced governance (Implementation Roadmap, 2026).",
      "When students can access records more reliably, staff can explain academic outcomes more clearly, and official outputs can be traced to approved source data, confidence in the institution's records management improves. This is one of the most important long-term benefits of the proposed system."
    ],
    references: [
      "Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`.",
      "Phase 5: Assessment and Results. (2026). In `implementation/phase-5 assessment and results.md`.",
      "Phase 6: Finance and Billing. (2026). In `implementation/phase-6 finance and billing.md`.",
      "Phase 8: Reporting and Transcript. (2026). In `implementation/phase-8 reporting and transcript.md`."
    ]
  },
  {
    id: "implementation",
    number: "12",
    title: "Implementation Approach",
    note: "Suggested visual: See Image 8 in the appendix.",
    paragraphs: [
      "The proposed system should be implemented using a phased approach rather than a single full-scale rollout. This approach is appropriate for Mulago School of Nursing and Midwifery because the institution's current challenges are rooted in both missing digital services and weak underlying record structures. A phased implementation allows the school to establish trusted source records first, introduce student-facing and official outputs afterward, and reduce the operational risks that often come with trying to deploy a large system all at once.",
      "The implementation roadmap for this project already recommends staged delivery based on domain dependency rather than convenience. It emphasizes that source-of-truth records must exist before policy decisions, transcript generation, and institutional reporting, and that the first release should remain narrow but structurally correct (Implementation Roadmap, 2026). This makes a phased strategy the most suitable approach for Mulago."
    ],
    cards: [
      { title: "Phase 1: Platform Foundation", body: "User and role foundation, authentication and access control baseline, audit and logging baseline, migration and environment setup, and configuration and operational setup." },
      { title: "Phase 2: Student and Academic Identity Foundation", body: "Student records, departments, programmes, academic years, semesters, controlled enrollment and origin records, and baseline lifecycle states." },
      { title: "Phase 3: Curriculum and Registration Backbone", body: "Curriculum structure, versioning, programme enrollment, student curriculum assignment, semester registration, course registration, and course attempt history." },
      { title: "Phase 4: Assessment and Results Management", body: "Assessment component setup, mark capture, moderation and correction handling, grading rules, result generation, approval, and publication." },
      { title: "Phase 5: Finance and Student Clearance", body: "Fee types, billing, payment capture, allocation, balance tracking, and finance-aware restrictions." },
      { title: "Phase 6: Policy and Official Outputs", body: "Eligibility and clearance rules, transcript generation, issuance controls, and a limited set of operational and management reports." },
      { title: "Phase 6A: Later Academic Transition Module", body: "Student transfer, change of course or programme, curriculum reassignment, and approved credit-recognition decisions." },
      { title: "Phase 7: Hardening, Testing, and Rollout", body: "Backup and recovery preparation, permission review, migration rehearsal, monitoring, UAT, rollout planning, support procedures, retention review, and numbering policy review." },
      { title: "Suggested Release Sequence", body: "Release 1: Internal Academic Foundation; Release 2: Assessment and Results; Release 3: Finance and Clearance; Release 4: Transcript and Institutional Outputs; Release 5: Academic Transition and Advanced Governance." },
      { title: "Why This Approach Is Suitable for Mulago", body: "Avoids big-bang rollout, prioritizes trustworthy records, allows gradual adaptation, reduces weak-data dependencies, and supports controlled testing and review." }
    ],
    references: [
      "Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`.",
      "Phase 5: Assessment and Results. (2026). In `implementation/phase-5 assessment and results.md`.",
      "Phase 9: Production Hardening. (2026). In `implementation/phase-9 production hardening.md`."
    ]
  },
  {
    id: "stakeholders",
    number: "13",
    title: "Stakeholders",
    note: "Suggested visual: See Image 9 in the appendix.",
    paragraphs: [
      "The proposed system will affect several categories of stakeholders at Mulago School of Nursing and Midwifery. Each stakeholder group has a direct interest in how the system is designed, implemented, controlled, and used in daily institutional operations."
    ],
    cards: [
      { title: "Students", body: "Primary beneficiaries of self-service functions, with timely access to marks, results, registration status, fee information, and official academic outputs." },
      { title: "Registrar's Office", body: "Operates student records management, registration oversight, academic record control, and transcript-related processes." },
      { title: "Academic Staff and Lecturers", body: "Involved in teaching-related workflows including assessment setup, mark entry, result verification, and related academic processes." },
      { title: "Examinations Office or Academic Records Personnel", body: "Validates results, oversees publication, and supports transcript preparation workflows." },
      { title: "Finance Office", body: "Supports fee structures, billing, payment capture, balance tracking, and finance-linked institutional controls." },
      { title: "School Management", body: "Uses reliable institutional data for decision-making, oversight, operational monitoring, and accountability." },
      { title: "ICT Support and System Administrators", body: "Responsible for system setup, access administration, technical support, maintenance coordination, and operational continuity." },
      { title: "Admissions and Enrollment Personnel", body: "May handle applicant records and conversion into student records if admissions remain within scope." },
      { title: "External Institutional Review or Regulatory Interest", body: "May indirectly assess the quality, traceability, and defensibility of academic records and official outputs." }
    ],
    paragraphs: [
      "Overall, the proposed system will require cooperation across academic, administrative, finance, and technical functions. Successful implementation will therefore depend not only on software delivery, but also on stakeholder alignment, role clarity, and acceptance of new institutional workflows."
    ],
    references: [
      "Phase 0: Admissions and Foundation. (2026). In `implementation/phase-0 admissions and foundation.md`.",
      "Phase 2b: Cross-Cutting Architecture. (2026). In `implementation/phase-2b cross-cutting architecture.md`.",
      "Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`."
    ]
  },
  {
    id: "risks",
    number: "14",
    title: "Risks of the Current Manual Process",
    note: "Suggested visual: See Image 10 in the appendix.",
    paragraphs: [
      "If Mulago School of Nursing and Midwifery continues to rely on the current manual and office-based process for student academic services, the institution will remain exposed to several operational, academic, financial, and governance risks."
    ],
    cards: [
      { title: "1. Delayed Access to Student Services", body: "Students will continue to depend on physical office visits to access marks, academic updates, and other routine services. This creates avoidable delays, long queues, and a service model that does not scale well as student demand increases." },
      { title: "2. Increased Risk of Inaccurate Academic Records", body: "Fragmented manual processes increase the risk of academic error, incorrect grade calculation, weak explainability, transcript errors, and loss of institutional confidence." },
      { title: "3. Weak Control Over Transcript Preparation", body: "Manual transcript preparation outside the academic records system makes it harder to prove how a transcript was generated, whether it reflects approved results, and whether later versions can be reproduced reliably." },
      { title: "4. Limited Auditability and Accountability", body: "A manual process makes it difficult to establish who changed a record, when the change happened, what was changed, and why. This weakens accountability in sensitive areas." },
      { title: "5. Repeated Manual Work and Administrative Burden", body: "Staff spend time on repetitive tasks such as checking records manually, responding to routine student inquiries, compiling information from multiple sources, and preparing official documents outside a centralized system." },
      { title: "6. Increased Risk of Finance Errors", body: "Without connected and auditable finance records, the institution remains exposed to billing inconsistencies, payment misallocation, and unclear student balances." },
      { title: "7. Inconsistent Application of Institutional Controls", body: "Manual coordination can lead to inconsistent enforcement of registration clearance, exam eligibility, and transcript release conditions, creating room for disputes and unfair treatment." },
      { title: "8. Poor Management Visibility", body: "Management may struggle to obtain timely and reliable reports on academic progress, finance position, service demand, and official output activity." },
      { title: "9. Operational Fragility", body: "Manual and fragmented processes often depend heavily on individual staff members, informal knowledge, and non-standard workarounds." },
      { title: "10. Reduced Readiness for Growth and Modernization", body: "The current manual model becomes increasingly difficult to scale, improve, or formalize into a trusted digital platform." },
      { title: "11. Governance and Production Risks", body: "Without proper security, audit completeness, backup discipline, and operational monitoring, the institution faces risk of data loss, unverifiable corrections, and poor incident response." }
    ],
    paragraphs: [
      "Overall, maintaining the current manual process exposes Mulago School of Nursing and Midwifery to ongoing inefficiency, inconsistent records, weak institutional control, and avoidable service dissatisfaction. These risks justify the transition to a centralized digital system."
    ],
    references: [
      "Phase 5: Assessment and Results. (2026). In `implementation/phase-5 assessment and results.md`.",
      "Phase 6: Finance and Billing. (2026). In `implementation/phase-6 finance and billing.md`.",
      "Phase 8: Reporting and Transcript. (2026). In `implementation/phase-8 reporting and transcript.md`.",
      "Phase 9: Production Hardening. (2026). In `implementation/phase-9 production hardening.md`."
    ]
  },
  {
    id: "conclusion",
    number: "15",
    title: "Conclusion",
    paragraphs: [
      "Mulago School of Nursing and Midwifery currently faces a clear institutional challenge in the management of student academic services. Students depend on office visits to access marks and related academic information, while transcripts are prepared manually outside a centralized records system. These practices create delays, increase administrative workload, weaken traceability, and expose the school to avoidable risks in record accuracy and official document control.",
      "This proposal has presented the case for implementing an Integrated Student Academic Records and Self-Service Portal as a practical response to these challenges. The proposed system will provide a centralized platform for managing student identity, academic periods, curriculum, registration, course attempts, marks, results, finance status, transcript workflows, and institutional reporting. It will also improve student access to routine services through secure self-service functions and strengthen control over the generation and release of official academic outputs.",
      "The proposal further recommends a phased implementation approach so that the school builds trusted academic and administrative source records before introducing official outputs and broader institutional automation. This is important because transcript generation, reporting, and policy decisions can only be reliable when they are based on correct and auditable underlying data (Implementation Roadmap, 2026). A controlled phased rollout will therefore allow Mulago to modernize its processes without undermining the accuracy and governance of its records.",
      "On this basis, it is recommended that Mulago School of Nursing and Midwifery adopt the proposed system as a strategic institutional improvement. The system is justified not only as a means of reducing queues and manual work, but as a necessary foundation for stronger service delivery, better accountability, more reliable academic records, and improved institutional readiness for future growth."
    ],
    references: [
      "Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`."
    ]
  },
  {
    id: "references",
    number: "16",
    title: "References",
    paragraphs: [
      "The proposal sections draw primarily from the project planning documents in the implementation folder."
    ],
    cards: [
      { title: "Core Project Sources", body: "Implementation Roadmap; Phase 0: Admissions and Foundation; Phase 2b: Cross-Cutting Architecture; Phase 4: Registration and Teaching; Phase 5: Assessment and Results; Phase 6: Finance and Billing; Phase 8: Reporting and Transcript; Phase 9: Production Hardening." }
    ],
    ordered: [
      "Implementation Roadmap. (2026). In `implementation/implementation roadmap.md`.",
      "Phase 0: Admissions and Foundation. (2026). In `implementation/phase-0 admissions and foundation.md`.",
      "Phase 2b: Cross-Cutting Architecture. (2026). In `implementation/phase-2b cross-cutting architecture.md`.",
      "Phase 4: Registration and Teaching. (2026). In `implementation/phase-4 registration and teaching.md`.",
      "Phase 5: Assessment and Results. (2026). In `implementation/phase-5 assessment and results.md`.",
      "Phase 6: Finance and Billing. (2026). In `implementation/phase-6 finance and billing.md`.",
      "Phase 8: Reporting and Transcript. (2026). In `implementation/phase-8 reporting and transcript.md`.",
      "Phase 9: Production Hardening. (2026). In `implementation/phase-9 production hardening.md`."
    ],
    references: [
      "The current draft uses section-level references and in-text mentions such as `(Implementation Roadmap, 2026)` and `(Phase 5: Assessment and Results, 2026)`.",
      "If needed, the next editing pass can convert all sections to a single uniform style such as APA-like references, numbered references, or footnotes."
    ]
  }
];
