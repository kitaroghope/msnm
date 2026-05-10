# Proposal Web Scaffold

This folder contains a modular static website for the Mulago School of Nursing and Midwifery proposal.

## Structure

- `index.html` = shell only
- `js/source-manifest.js` = markdown source map and authorship
- `js/markdown-loader.js` = fetch-and-parse markdown renderer
- `js/content.js` and `js/content/*.js` = fallback proposal data
- `js/render.js` = DOM rendering
- `js/assets.js` = image paths, section figure mapping, and appendix mockup mapping
- `styles/base.css` = global tokens and typography
- `styles/layout.css` = page layout and responsiveness
- `styles/components.css` = cards, lists, figures, and controls
- `styles/print.css` = print output rules

## What it does

- renders the proposal as a document-style web page
- loads the proposal markdown files directly from `proposal/`
- falls back to the bundled JS data if markdown loading fails
- keeps references in the dedicated `References` section only
- places core proposal figures in their related sections
- leaves supporting interface mockups in the appendix gallery
- supports browser review and PDF export

## Next step

Refine the section content in `proposal/*.md`. Refine figure placement in `proposal-web/js/assets.js`.
