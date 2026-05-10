# SDLC Web Proposal

This folder contains a concise web-based SDLC proposal for the Mulago School of Nursing and Midwifery academic records and student services platform.

Prepared by: D'tadeo & Deo Computer Services LTD

## Primary Web Version

- Open `index.html` through XAMPP or a local web server.
- Recommended local URL: `http://localhost/msnm/sdlc%20proposal/`
- Use the `Print / Save PDF` button to export the proposal.
- The web version is designed for a 20-25 page A4 PDF output.
- The web proposal does not use the Markdown files as its content source.
- `sdlc-proposal-preview.pdf` is a generated browser PDF preview of the web proposal.

## Web Structure

- `index.html` - browser entry point.
- `styles/` - screen and print styles.
- `scripts/main.js` - starts proposal rendering.
- `scripts/render.js` - renders proposal pages, figures, pricing, and references.
- `scripts/data/proposal.js` - five-chapter proposal content.
- `scripts/data/assets.js` - image mapping.
- `scripts/data/references.js` - APA references.

## Recommended Reading Order

The Markdown files below are retained for reference and drafting history. They are not the source of the web proposal.

- `00-full-sdlc-proposal.md` - consolidated proposal for sharing or printing.
- `01-executive-summary.md` - short management-level overview.
- `02-project-understanding.md` - business and operational context.
- `03-proposed-technical-approach.md` - AdonisJS, PostgreSQL, and UI approach.
- `04-sdlc-implementation-plan.md` - SDLC phases and delivery method.
- `05-deliverables.md` - functional and technical deliverables.
- `06-project-governance.md` - roles, responsibilities, and review process.
- `07-pricing-and-payment.md` - development pricing and payment milestones.
- `08-long-term-support.md` - support packages and development retainers.
- `09-assumptions-and-exclusions.md` - assumptions and excluded costs.
- `10-conclusion.md` - closing proposal statement.

## Notes

- All prices are proposed baseline figures in UGX and should be reviewed before submission.
- PostgreSQL is used as the database layer.
- AdonisJS is used for the API/backend layer.
- User interfaces may vary by need, including responsive web dashboards, student portals, admin portals, or future mobile interfaces.
