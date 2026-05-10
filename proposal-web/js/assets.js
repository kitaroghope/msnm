export const imageFolder = "../Mulago Nursing School Proposal Images/";

export const assetFiles = [
  "msnm-logo.webp",
  "current-manual-student-service-process.png",
  "manual-transcript-preparation-bottleneck.png",
  "system-architecture-overview.png",
  "student-dashboard-overview.png",
  "admin-overview-dashboard.png",
  "before-and-after-service-comparison.png",
  "end-to-end-lifecycle-workflow.png",
  "stakeholder-map-academic-records-portal.png",
  "manual-academic-process-risk-matrix.png",
  "student-profile-overview.png",
  "library-portal-dashboard.png",
  "student-results-dashboard.png",
  "invoice-payment-dashboard.png",
  "course-registration-dashboard.png",
  "exam-eligibility-dashboard.png",
  "graduation-eligibility-workflow-alt.png",
  "official-academic-transcript.png",
  "student-results-summary-dashboard.png",
  "course-registration-workflow.png",
  "exam-eligibility-process.png",
  "student-registration-workflow.png",
  "graduation-eligibility-workflow-detailed.png",
  "academic-architecture-diagram.png"
];

export const sectionFigures = {
  background: [
    {
      file: "current-manual-student-service-process.png",
      caption: "Figure 1: Current manual student academic service process"
    }
  ],
  problem: [
    {
      file: "manual-transcript-preparation-bottleneck.png",
      caption: "Figure 2: Manual transcript preparation bottleneck"
    }
  ],
  solution: [
    {
      file: "system-architecture-overview.png",
      caption: "Figure 3: Proposed integrated academic records and financial management architecture"
    },
    {
      file: "student-dashboard-overview.png",
      caption: "Figure 4: Student self-service portal concept"
    }
  ],
  scope: [
    {
      file: "admin-overview-dashboard.png",
      caption: "Figure 5: Administrative dashboard and institutional oversight concept"
    }
  ],
  benefits: [
    {
      file: "before-and-after-service-comparison.png",
      caption: "Figure 6: Before-and-after comparison of academic service delivery"
    }
  ],
  implementation: [
    {
      file: "end-to-end-lifecycle-workflow.png",
      caption: "Figure 7: End-to-end lifecycle workflow for phased implementation"
    }
  ],
  stakeholders: [
    {
      file: "stakeholder-map-academic-records-portal.png",
      caption: "Figure 8: Stakeholder map for the academic records and self-service portal"
    }
  ],
  risks: [
    {
      file: "manual-academic-process-risk-matrix.png",
      caption: "Figure 9: Risks of maintaining manual academic processes"
    }
  ]
};

export const appendixMockups = [
  "student-profile-overview.png",
  "library-portal-dashboard.png",
  "student-results-dashboard.png",
  "invoice-payment-dashboard.png",
  "course-registration-dashboard.png",
  "exam-eligibility-dashboard.png",
  "graduation-eligibility-workflow-alt.png",
  "official-academic-transcript.png",
  "student-results-summary-dashboard.png",
  "course-registration-workflow.png",
  "exam-eligibility-process.png",
  "student-registration-workflow.png",
  "graduation-eligibility-workflow-detailed.png",
  "academic-architecture-diagram.png"
];

export function assetUrl(fileName) {
  return encodeURI(`${imageFolder}${fileName}`);
}
