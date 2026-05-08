# Proposal Web Scaffold

This folder contains a modular static website for the Mulago School of Nursing and Midwifery proposal.

## Structure

- `index.html` = shell only
- `js/source-manifest.js` = markdown source map and authorship
- `js/markdown-loader.js` = fetch-and-parse markdown renderer
- `js/content.js` and `js/content/*.js` = fallback proposal data
- `js/render.js` = DOM rendering
- `js/assets.js` = image paths and slot mapping
- `styles/base.css` = global tokens and typography
- `styles/layout.css` = page layout and responsiveness
- `styles/components.css` = cards, lists, figures, and controls
- `styles/print.css` = print output rules

## What it does

- renders the proposal as a document-style web page
- loads the proposal markdown files directly from `proposal/`
- falls back to the bundled JS data if markdown loading fails
- keeps references in the dedicated `References` section only
- renames assets to content-based filenames
- supports browser review and PDF export

## Next step

Refine the section content, if needed, by editing the grouped proposal data files under `js/content/`.
