export const imageFolder = "../Mulago Nursing School Proposal Images/";

export const assetFiles = [
  "msnm-logo.webp",
  "student-profile-overview.png",
  "student-dashboard-overview.png",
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
  "admin-overview-dashboard.png",
  "system-architecture-overview.png",
  "student-registration-workflow.png",
  "graduation-eligibility-workflow-detailed.png",
  "academic-architecture-diagram.png",
  "end-to-end-lifecycle-workflow.png"
];

export const sectionImageSlots = {
  background: 2,
  solution: 14,
  benefits: 10,
  implementation: 18,
  risks: 12
};

export function assetUrl(fileName) {
  return encodeURI(`${imageFolder}${fileName}`);
}
