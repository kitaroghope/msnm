import { figures } from "./assets.js";
import { references } from "./references.js";

export const proposalMeta = {
  title: "Software Development Life Cycle Project Proposal",
  subtitle: "Integrated Academic Records and Student Self-Service Portal",
  preparedFor: "Mulago School of Nursing and Midwifery",
  preparedBy: "D'tadeo & Deo Computer Services LTD",
  date: "May 2026",
  stack: "AdonisJS API, PostgreSQL database, and need-specific user interfaces",
  pageTarget: "Designed for a concise 20-25 page print/PDF proposal"
};

export const proposalPages = [
  {
    type: "cover"
  },
  {
    type: "toc",
    title: "Table of Contents",
    items: [
      "Chapter One: Introduction and Project Background",
      "Chapter Two: Literature Review and Technical Foundation",
      "Chapter Three: System Analysis and Design",
      "Chapter Four: Implementation Methodology and Project Plan",
      "Chapter Five: Budget, Support, Conclusion, and References"
    ]
  },
  {
    chapter: "Chapter One",
    id: "chapter-1",
    title: "Introduction and Project Background",
    lead: "This proposal presents a concise SDLC-based plan for building an integrated academic records and student self-service portal for Mulago School of Nursing and Midwifery.",
    sections: [
      {
        heading: "Background",
        body: [
          "Academic institutions depend on accurate student records, reliable workflows, and timely access to academic services. Where records are distributed across paper files, spreadsheets, and separate offices, staff spend more time reconciling information than serving students.",
          "The proposed platform will provide a controlled digital environment for academic records, service requests, reporting, and role-based access. The project will use a Software Development Life Cycle approach so that requirements, design, development, testing, deployment, and maintenance are handled in a disciplined sequence (Pressman & Maxim, 2020)."
        ]
      },
      {
        heading: "Problem Statement",
        body: [
          "The current service environment is exposed to delays in record retrieval, manual verification, fragmented approvals, repeated student follow-up, and limited auditability. These risks affect transcript preparation, results visibility, finance clearance, course registration, and management reporting."
        ]
      }
    ],
    figure: figures.manualProcess
  },
  {
    chapter: "Chapter One",
    title: "Objectives and Justification",
    sections: [
      {
        heading: "General Objective",
        body: [
          "To design, develop, deploy, and support a secure academic records and student self-service portal that improves institutional efficiency, data reliability, and student service delivery."
        ]
      },
      {
        heading: "Specific Objectives",
        bullets: [
          "Digitize core academic records and student service workflows.",
          "Provide authorized staff with reliable search, filtering, approval, and reporting tools.",
          "Provide students with controlled self-service access to relevant academic and service information.",
          "Improve auditability through role-based access, logs, and controlled workflow states.",
          "Establish a maintainable backend architecture using AdonisJS and PostgreSQL.",
          "Provide long-term support and continuous development options after launch."
        ]
      },
      {
        heading: "Justification",
        body: [
          "A digital platform is justified because the institution requires reliable data, service traceability, and improved turnaround time. The proposed system also gives management better visibility into operations while reducing dependence on individual files or informal manual tracking."
        ]
      }
    ],
    figure: figures.bottleneck
  },
  {
    chapter: "Chapter Two",
    id: "chapter-2",
    title: "Literature Review and Technical Foundation",
    lead: "The proposal is guided by accepted software engineering practice, secure development guidance, and current web application architecture principles.",
    sections: [
      {
        heading: "Software Development Life Cycle",
        body: [
          "The Software Development Life Cycle provides a structured approach for moving from problem definition to delivered software. In this project, SDLC phases will reduce delivery risk by creating review points before major commitments are made.",
          "NIST notes that secure software practices should be integrated into each SDLC implementation rather than treated as a late activity (National Institute of Standards and Technology, 2022). This proposal therefore treats security, testing, and maintainability as continuous concerns."
        ]
      },
      {
        heading: "Web-Based Academic Systems",
        body: [
          "A web-based system is suitable because staff and students can access authorized functions through browsers without requiring separate installation on every computer. This supports phased rollout, centralized updates, and easier support."
        ]
      }
    ],
    callout: "Design principle: the project should not only automate existing manual steps; it should simplify and control them."
  },
  {
    chapter: "Chapter Two",
    title: "Technology Foundation",
    sections: [
      {
        heading: "AdonisJS API Layer",
        body: [
          "AdonisJS is suitable for the API/backend because it is a backend-first, TypeScript-oriented Node.js framework. Its MVC structure supports separation of application logic, data models, and presentation concerns (AdonisJS, n.d.).",
          "The proposal also benefits from AdonisJS authorization patterns. Its documentation distinguishes authentication from authorization, which is important because the system must verify both user identity and permitted actions (AdonisJS, n.d.)."
        ]
      },
      {
        heading: "PostgreSQL Database",
        body: [
          "PostgreSQL is proposed as the production database because academic records require structured relational data, integrity constraints, indexing, transactions, and reporting capability. The official PostgreSQL documentation identifies PostgreSQL as an object-relational database system with a mature documentation base and active development (The PostgreSQL Global Development Group, 2026)."
        ]
      },
      {
        heading: "Database Portability",
        body: [
          "The application will be developed against a database abstraction layer so that development, testing, and smaller deployments can run on MySQL or SQLite without changing business logic. PostgreSQL remains the deployment target for Mulago School of Nursing and Midwifery, but the school's existing XAMPP/MySQL environment, regional hosting options, and any future migration path are all supported. This is consistent with the project's implementation roadmap, which calls for UUID-only identifiers and a data-access strategy that does not lock the institution to a single database engine."
        ]
      },
      {
        heading: "Security Foundation",
        body: [
          "OWASP identifies broken access control as a leading web application security risk, which makes role-based access, server-side authorization, and audit trails essential for this system (OWASP Foundation, 2021)."
        ]
      }
    ],
    figure: figures.architecture
  },
  {
    chapter: "Chapter Two",
    title: "Data Integrity and Security Controls",
    sections: [
      {
        heading: "Data Integrity Controls",
        body: [
          "Academic records require strong data integrity because errors may affect progression, graduation, transcripts, and institutional reporting. PostgreSQL will support relational constraints, transactions, indexing, and structured queries that protect record consistency."
        ],
        bullets: [
          "Use primary and foreign keys for controlled relationships between students, programmes, courses, results, and requests.",
          "Use database migrations so schema changes are versioned and repeatable.",
          "Use audit tables or activity logs for sensitive administrative actions.",
          "Use backup and restore procedures before production handover."
        ]
      },
      {
        heading: "Application Security Controls",
        body: [
          "Security must be implemented at the API, database, and interface levels. Following OWASP guidance, access control should be enforced on the server side and not only hidden from the user interface (OWASP Foundation, 2021)."
        ],
        bullets: [
          "Authentication for all protected system areas.",
          "Role-based authorization for every sensitive workflow.",
          "Input validation for forms, uploads, filters, and API requests.",
          "Least-privilege access for staff, student, finance, academic, and administrator roles."
        ]
      }
    ]
  },
  {
    chapter: "Chapter Three",
    id: "chapter-3",
    title: "System Analysis and Design",
    lead: "The proposed system is designed around institutional roles, controlled workflows, reliable records, and interfaces that match user needs.",
    sections: [
      {
        heading: "Current Process Analysis",
        body: [
          "The current process depends heavily on manual record movement, staff memory, paper-based verification, and repeated office visits. This creates risk where multiple departments need the same information but do not have a shared source of truth."
        ]
      },
      {
        heading: "Proposed System Overview",
        body: [
          "The proposed system will provide a central backend API, a PostgreSQL database, role-based dashboards, student self-service access, and reporting functions. UI screens will vary by need: students require simple service access, while staff need tables, filters, review queues, approvals, exports, and management views."
        ]
      }
    ],
    figure: figures.academicArchitecture
  },
  {
    chapter: "Chapter Three",
    title: "API and Database Design Summary",
    sections: [
      {
        heading: "API Design Direction",
        body: [
          "The AdonisJS API will expose controlled endpoints for records, users, roles, academic setup, registration, results, service requests, and reports. The API should remain modular so that future interfaces can use the same backend without rebuilding business logic."
        ],
        table: {
          headers: ["API Area", "Purpose"],
          rows: [
            ["Authentication", "Login, logout, sessions or tokens, password handling, and account control."],
            ["Users and roles", "Staff, students, permissions, role assignment, and access review."],
            ["Academic records", "Student profiles, programmes, cohorts, courses, and progression data."],
            ["Workflows", "Registration, eligibility, transcript requests, approvals, and status tracking."],
            ["Reports", "Operational summaries, exports, filters, and management views."]
          ]
        }
      },
      {
        heading: "Database Design Direction",
        body: [
          "The PostgreSQL database should be normalized around institutional entities while allowing reporting views where needed. Data models should avoid duplication and preserve history for sensitive academic changes."
        ]
      }
    ]
  },
  {
    chapter: "Chapter Three",
    title: "Requirements",
    sections: [
      {
        heading: "Functional Requirements",
        table: {
          headers: ["Area", "Requirement"],
          rows: [
            ["Student records", "Create, view, update, search, and manage student profiles and academic history."],
            ["Academic setup", "Manage programmes, cohorts, courses, curriculum structures, and academic periods."],
            ["Registration", "Support controlled student registration and course registration workflows."],
            ["Results", "Record, review, summarize, and publish academic results according to approved permissions."],
            ["Student portal", "Allow students to access approved academic information and service request status."],
            ["Reporting", "Provide filters, summaries, exports, and management reports."],
            ["Audit trail", "Record sensitive changes and administrative actions."]
          ]
        }
      },
      {
        heading: "Non-Functional Requirements",
        bullets: [
          "Security through authentication, authorization, validation, and audit logging.",
          "Reliability through structured database constraints and controlled workflows.",
          "Usability through role-specific screens and clear navigation.",
          "Maintainability through modular API design and documented implementation.",
          "Performance through indexing, pagination, optimized queries, and appropriate hosting.",
          "Recoverability through backup and restore procedures."
        ]
      }
    ]
  },
  {
    chapter: "Chapter Three",
    title: "User Roles and Interface Direction",
    sections: [
      {
        heading: "Primary User Groups",
        table: {
          headers: ["User Group", "Expected System Access"],
          rows: [
            ["Students", "Self-service dashboard, records visibility, service request tracking, and approved results access."],
            ["Academic office", "Student files, programme records, results workflows, transcript support, and reporting."],
            ["Finance office", "Fee status visibility, clearance support, and finance-related reporting where integrated."],
            ["Administrators", "User management, permissions, configuration, audit review, and institutional reporting."],
            ["Management", "Summary dashboards, operational reports, and decision-support views."]
          ]
        }
      }
    ],
    figure: figures.stakeholderMap
  },
  {
    chapter: "Chapter Three",
    title: "Design Concepts",
    sections: [
      {
        heading: "Student and Staff Dashboards",
        body: [
          "The student interface should prioritize clarity and minimal steps. Staff interfaces should prioritize workflow control, search, filtering, bulk review, and accurate status visibility."
        ]
      }
    ],
    gallery: [figures.studentDashboard, figures.adminDashboard]
  },
  {
    chapter: "Chapter Three",
    title: "Workflow Design",
    sections: [
      {
        heading: "Academic Workflow Control",
        body: [
          "Course registration, examination eligibility, results handling, transcript workflows, and clearance checks should follow defined states. This makes each process easier to track, audit, and improve."
        ]
      }
    ],
    gallery: [figures.courseWorkflow, figures.resultsDashboard, figures.eligibility]
  },
  {
    chapter: "Chapter Four",
    id: "chapter-4",
    title: "Implementation Methodology and Project Plan",
    lead: "The implementation will follow SDLC phases with clear outputs, review points, and acceptance criteria.",
    sections: [
      {
        heading: "Development Methodology",
        body: [
          "The project will use a structured SDLC model with iterative demonstrations inside the development phase. This keeps the proposal understandable for institutional approval while allowing feedback during implementation.",
          "Project control will follow clear initiation, planning, execution, monitoring, and closing practices, which align with widely recognized project management process groups (Project Management Institute, 2008)."
        ]
      },
      {
        heading: "SDLC Phases",
        table: {
          headers: ["Phase", "Main Output"],
          rows: [
            ["Initiation and discovery", "Kickoff, stakeholder mapping, workflow review, and risk identification."],
            ["Requirements analysis", "Functional requirements, non-functional requirements, roles, and backlog."],
            ["System design", "Architecture, database design, API structure, UI prototypes, and security model."],
            ["Development", "AdonisJS API, PostgreSQL migrations, dashboards, workflows, and reports."],
            ["Testing", "Functional testing, UAT support, defect resolution, and readiness review."],
            ["Deployment", "Production setup, training, handover, backup process, and support transition."]
          ]
        }
      },
      {
        heading: "Project Team",
        body: [
          "The project will be delivered by a small, named team. The school's project sponsor will know the actual people doing the work, not just a generic team."
        ],
        table: {
          headers: ["Role", "Responsibility", "Coverage"],
          rows: [
            ["Project Lead", "Overall delivery, milestone tracking, client communication, scope control", "Full project duration"],
            ["Backend / API Engineer", "AdonisJS implementation, database schema, migrations, API endpoints", "Milestones 0 to 8"],
            ["Frontend / UI Engineer", "Student portal, staff dashboards, finance workspace, reporting screens", "Milestones 1 to 8"],
            ["Quality and Deployment Engineer", "Testing, environment setup, backup verification, deployment, training", "Milestones 3 to 8"]
          ]
        }
      },
      {
        heading: "Decision Rights (RACI)",
        body: [
          "RACI clarifies who is Responsible (R), Accountable (A), Consulted (C), and Informed (I) for each major decision. The full matrix is shared with the school at project kickoff and covers scope, requirements, design, schema, UI workflows, mark correction policy, transcript issuance, fee structure, finance-linked restrictions, milestone sign-off, scope changes, and go-live."
        ]
      },
      {
        heading: "Review Cadence",
        body: [
          "The project runs on a layered cadence: a weekly written status update, a biweekly review meeting with user representatives, and a monthly steering review with school management. The school can request an additional review at any time if a concern cannot wait for the next scheduled meeting."
        ]
      }
    ],
    figure: figures.lifecycle
  },
  {
    chapter: "Chapter Four",
    title: "Timeline and Deliverables",
    sections: [
      {
        heading: "Estimated Timeline",
        table: {
          headers: ["Project Stage", "Estimated Duration"],
          rows: [
            ["Discovery and requirements", "2 weeks"],
            ["System design and prototyping", "2 weeks"],
            ["Core backend and database development", "4 to 6 weeks"],
            ["User interface development", "4 to 6 weeks"],
            ["Testing and user acceptance", "2 weeks"],
            ["Deployment, training, and handover", "1 to 2 weeks"]
          ]
        }
      },
      {
        heading: "Main Deliverables",
        bullets: [
          "Requirements and system design documentation.",
          "AdonisJS backend API.",
          "PostgreSQL database schema, migrations, and integrity rules.",
          "Role-based user interfaces.",
          "Student records, registration, results, reporting, and service workflow modules.",
          "Testing report, deployment report, training, and handover notes."
        ]
      }
    ]
  },
  {
    chapter: "Chapter Four",
    title: "Testing, Deployment, and Risk Management",
    sections: [
      {
        heading: "Testing Strategy",
        bullets: [
          "Functional testing for approved workflows.",
          "Role and permission testing for each user group.",
          "Data validation testing for student records and academic structures.",
          "User acceptance testing with selected staff representatives.",
          "Backup and restore verification before full handover."
        ]
      },
      {
        heading: "Risk Management",
        body: [
          "Key project risks include late approvals, incomplete source records, scope expansion, user adoption challenges, and hosting constraints. These will be managed through approval points, change control, training, and a support plan."
        ]
      }
    ],
    figure: figures.riskMatrix
  },
  {
    chapter: "Chapter Four",
    title: "Deployment, Training, and Handover Plan",
    sections: [
      {
        heading: "Deployment Plan",
        body: [
          "Deployment will move the approved release from development to production through a controlled checklist. The checklist should verify environment variables, database migrations, admin accounts, backups, permissions, and critical workflows before go-live."
        ],
        table: {
          headers: ["Deployment Activity", "Expected Output"],
          rows: [
            ["Production environment setup", "Configured server, application runtime, database, and environment variables."],
            ["Database migration", "Approved schema deployed with required seed data."],
            ["Backup setup", "Documented backup schedule and restore procedure."],
            ["User setup", "Initial administrator and role configuration."],
            ["Go-live verification", "Confirmed login, key workflows, reports, and access controls."]
          ]
        }
      },
      {
        heading: "Training and Handover",
        bullets: [
          "Train selected administrators and operational users.",
          "Provide short user guidance for common workflows.",
          "Provide technical notes for deployment, backups, and support.",
          "Transition unresolved improvement items into the support backlog."
        ]
      }
    ]
  },
  {
    chapter: "Chapter Five",
    id: "chapter-5",
    title: "Budget, Support, Conclusion, and References",
    lead: "Pricing is presented as a practical baseline and should be confirmed after final scope validation.",
    pricing: [
      {
        name: "Phase 1 MVP",
        price: "UGX 28,000,000",
        description: "Core records, authentication, basic admin portal, basic student portal, and deployment."
      },
      {
        name: "Full Institutional Release",
        price: "UGX 55,000,000",
        description: "MVP plus reporting, transcript workflow, richer permissions, data import, training, and handover.",
        recommended: true
      },
      {
        name: "Extended Release",
        price: "UGX 75,000,000",
        description: "Full release plus analytics, integrations, workflow automation, enhanced audit trail, and deeper reporting."
      }
    ],
    sections: [
      {
        heading: "Why Full Institutional Release Is Recommended",
        body: [
          "The Full Institutional Release is recommended for three concrete reasons. First, the school's pain points are caused by the absence of centralized source records, not just the absence of a portal. The MVP tier covers login and basic records but does not include the transcript workflow or richer permissions — without those, the school would still need to prepare transcripts manually outside the system, which is the single largest hidden cost in the current process.",
          "Second, the Full Release includes the modules the school has explicitly asked for: reporting, transcript workflow, data import, training, and handover. The MVP does not cover training and handover, which are not optional for a school moving from paper to digital.",
          "Third, the Extended Release is built for institutions that have already stabilized their first digital system. Mulago has not yet run its first digital system. Paying for analytics and workflow automation on day one would be buying capability the school cannot yet use. The Full Release gives the school the foundation; the Extended Release can be revisited after 12 to 18 months of operational use."
        ]
      },
      {
        heading: "Payment Milestones",
        body: [
          "The payment schedule aligns payment with verified delivery. The school is not asked to release the largest share until core development has actually been demonstrated."
        ],
        table: {
          headers: ["Milestone", "Percentage"],
          rows: [
            ["Contract signing and project kickoff", "20%"],
            ["Requirements and design approval", "25%"],
            ["Core development demonstration", "30%"],
            ["User acceptance and deployment readiness", "15%"],
            ["Final deployment, training, and handover", "10%"]
          ]
        }
      }
    ]
  },
  {
    chapter: "Chapter Five",
    title: "Cost Breakdown and Optional Modules",
    sections: [
      {
        heading: "Suggested Breakdown for Full Institutional Release",
        table: {
          headers: ["Work Area", "Estimated Cost"],
          rows: [
            ["Discovery and requirements", "UGX 4,000,000"],
            ["System design and prototyping", "UGX 6,000,000"],
            ["Backend API and database development", "UGX 18,000,000"],
            ["User interface development", "UGX 16,000,000"],
            ["Testing, deployment, training, and handover", "UGX 7,000,000"],
            ["Project management and documentation", "UGX 4,000,000"],
            ["Total", "UGX 55,000,000"]
          ]
        }
      },
      {
        heading: "Optional Modules",
        table: {
          headers: ["Optional Module", "Estimated Cost"],
          rows: [
            ["Advanced transcript workflow", "UGX 8,000,000"],
            ["Payment gateway integration", "UGX 6,000,000"],
            ["SMS or email integration", "UGX 4,000,000"],
            ["Advanced reporting dashboard", "UGX 7,000,000"],
            ["Historical data migration", "From UGX 5,000,000"]
          ]
        }
      },
      {
        heading: "Hosting and Infrastructure Recommendation",
        body: [
          "Hosting is not included in the development pricing because the right hosting choice depends on the school's operational preferences. For a system of this size (estimated 1,000 to 3,000 active students, 50 to 100 staff), a managed virtual private server is the most cost-effective production environment."
        ],
        table: {
          headers: ["Option", "Indicative Monthly Cost", "Suitable For"],
          rows: [
            ["Hostinger Business or equivalent (Kampala region)", "UGX 80,000 to UGX 150,000", "Small-to-medium institutional use, single-region access"],
            ["DigitalOcean or Linode managed droplet (2 vCPU, 4 GB RAM, 80 GB SSD)", "UGX 120,000 to UGX 200,000", "Reliable production use with predictable performance"],
            ["Local data center or on-premise server", "UGX 4,000,000 to UGX 8,000,000 capex", "Schools that require on-premise hosting for data residency"]
          ]
        }
      },
      {
        heading: "Hosting Responsibilities",
        body: [
          "The vendor will provision the production environment, configure backups with a documented restore procedure, install and renew SSL certificates, configure the staging environment for change verification, and provide a one-page operational runbook so the school's ICT team can perform basic checks.",
          "The school will own the hosting account and credentials, the domain name and DNS records, the decision on data residency (in-region or on-premise), and access to the backup media if data residency requires physical control.",
          "The school should budget approximately UGX 200,000 to UGX 400,000 per month for hosting, domain, and SSL combined during the first year."
        ]
      }
    ]
  },
  {
    chapter: "Chapter Five",
    title: "Long-Term Support and Continuous Development",
    lead: "Support is structured to be predictable for the school. A previous version included a Continuous Development package at UGX 5,000,000 per month; that figure has been removed in favor of a quarterly retainer and a transparent change-request rate card.",
    sections: [
      {
        heading: "Support Packages",
        table: {
          headers: ["Plan", "Monthly Fee", "Included Support"],
          rows: [
            ["Essential Support", "UGX 1,500,000", "Bug fixes, email or phone support, minor configuration help, monthly health check, and basic backup review."],
            ["Standard Support", "UGX 3,000,000", "Essential support plus priority issue handling, monthly maintenance, small workflow refinements, backup review, and user assistance."]
          ]
        }
      },
      {
        heading: "Path A: Quarterly Improvement Retainer",
        body: [
          "A fixed quarterly retainer reserves a block of development time the school can draw on as needed. Unused hours do not roll over beyond the quarter. This is the right path if the school expects steady, predictable improvement work."
        ],
        table: {
          headers: ["Retainer", "Quarterly Fee", "Included Time", "Effective Hourly Rate"],
          rows: [
            ["Light", "UGX 4,500,000 per quarter", "16 hours per month (48 per quarter)", "UGX 93,750 per hour"],
            ["Standard", "UGX 9,000,000 per quarter", "36 hours per month (108 per quarter)", "UGX 83,333 per hour"],
            ["Extended", "UGX 16,000,000 per quarter", "72 hours per month (216 per quarter)", "UGX 74,074 per hour"]
          ]
        }
      },
      {
        heading: "Path B: Change-Request Rate Card",
        body: [
          "The school can pay for improvement work as requested, with no retainer. Each change request is scoped, quoted, and approved in writing before any work begins. This is the right path if the school's needs are irregular or hard to predict."
        ],
        table: {
          headers: ["Work Type", "Rate"],
          rows: [
            ["Minor UI or report adjustment (under 8 hours)", "UGX 125,000 per hour"],
            ["Workflow refinement (8 to 24 hours)", "UGX 110,000 per hour, quoted as a fixed package"],
            ["New module or major feature (over 24 hours)", "Scoped and quoted separately, typically UGX 90,000 to UGX 100,000 per hour"]
          ]
        }
      },
      {
        heading: "Recommended First-Year Combination",
        body: [
          "For a school going live for the first time, the recommended combination is Standard Support (UGX 3,000,000 per month) plus the Light Quarterly Retainer (UGX 4,500,000 per quarter) for the first 12 months. This works out to approximately UGX 4,500,000 per month for the first year, with the flexibility to drop the retainer in year two once the system has stabilized."
        ]
      }
    ],
    figure: figures.comparison
  },
  {
    chapter: "Chapter Five",
    title: "Assumptions, Exclusions, and Conclusion",
    sections: [
      {
        heading: "Assumptions",
        bullets: [
          "The institution will provide sample forms, workflows, reports, and user representatives.",
          "Final pricing may change if approved scope expands significantly.",
          "Historical data cleaning and mass entry may require separate costing.",
          "Hosting, domain, SMS, email, payment gateway, and third-party subscription costs are excluded unless included in the final agreement."
        ]
      },
      {
        heading: "Conclusion",
        body: [
          "The proposed SDLC-based approach gives Mulago School of Nursing and Midwifery a controlled path to a maintainable academic records and self-service platform. The use of AdonisJS, PostgreSQL, role-based interfaces, testing, deployment planning, and long-term support creates a practical foundation for reliable institutional service delivery."
        ]
      }
    ]
  },
  {
    type: "references",
    title: "References",
    note: "The references below are real-world sources used to support the proposed SDLC approach, technology stack, database choice, security controls, and project governance. Live technical documentation is cited with retrieval dates because the content can change over time.",
    references
  }
];
