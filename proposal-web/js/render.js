import { appendixMockups, assetFiles, assetUrl, sectionFigures } from "./assets.js";
import { proposal } from "./content.js";

function element(tagName, attrs = {}, children = []) {
  const node = document.createElement(tagName);

  for (const [key, value] of Object.entries(attrs)) {
    if (value == null) continue;
    if (key === "className") {
      node.className = value;
      continue;
    }
    if (key === "text") {
      node.textContent = value;
      continue;
    }
    if (key === "html") {
      node.innerHTML = value;
      continue;
    }
    node.setAttribute(key, value);
  }

  for (const child of children) {
    if (child == null) continue;
    node.append(child);
  }

  return node;
}

function paragraphBlock(paragraphs = []) {
  const wrapper = element("div", { className: "stack" });
  paragraphs.forEach((text) => wrapper.append(element("p", { text })));
  return wrapper;
}

function noteBlock(text) {
  return element("p", { className: "section-note", text });
}

function listBlock(items = [], ordered = false) {
  const list = element(ordered ? "ol" : "ul", {
    className: ordered ? "number-list" : "bullet-list"
  });

  items.forEach((text) => list.append(element("li", { text })));
  return list;
}

function cardGrid(cards = []) {
  const grid = element("div", { className: "cards" });
  cards.forEach((card) => {
    grid.append(
      element("article", { className: "card" }, [
        element("h3", { text: card.title }),
        element("p", { text: card.body })
      ])
    );
  });
  return grid;
}

function columnGrid(columns = []) {
  const grid = element("div", { className: "requirements-grid" });
  columns.forEach((column) => {
    grid.append(
      element("article", {}, [
        element("h3", { text: column.title }),
        listBlock(column.items)
      ])
    );
  });
  return grid;
}

function referenceList(items = []) {
  const list = element("ol", { className: "reference-list" });
  items.forEach((text) => list.append(element("li", { text })));
  return list;
}

function htmlSection(sectionData) {
  const wrapper = element("div", { className: "markdown-body", html: sectionData.html || "" });
  return wrapper;
}

function sectionFigure({ file, caption }) {
  return element("figure", { className: "document-figure" }, [
    element("img", {
      src: assetUrl(file),
      alt: caption,
      loading: "lazy"
    }),
    element("figcaption", { text: caption })
  ]);
}

function sectionFigureGroup(sectionId) {
  const figures = sectionFigures[sectionId] || [];
  if (!figures.length) {
    return null;
  }

  return element("div", { className: "figure-group" }, figures.map(sectionFigure));
}

function imageFigure(slot, caption) {
  const img = element("img", {
    "data-slot": slot,
    alt: caption,
    loading: "lazy"
  });

  return element("figure", { className: "image-callout" }, [
    img,
    element("figcaption", { text: caption })
  ]);
}

function wideImageFigure(slot, caption) {
  const img = element("img", {
    "data-slot": slot,
    alt: caption,
    loading: "lazy"
  });

  return element("figure", { className: "image-wide" }, [
    img,
    element("figcaption", { text: caption })
  ]);
}

function renderCover() {
  const section = element("section", { className: "cover page", id: "cover" }, [
    element("div", { className: "cover-topline", text: proposal.institution }),
    element("div", { className: "cover-hero" }, [
      element("div", { className: "cover-copy" }, [
        element("p", { className: "eyebrow", text: "Integrated Student Academic Records and Self-Service Portal" }),
        element("h1", { text: proposal.title }),
        element("p", { className: "lede", text: proposal.tagline }),
        proposal.preparedBy
          ? element("p", { className: "prepared-by", text: `Prepared by ${proposal.preparedBy}` })
          : null,
        element("dl", { className: "meta-grid" }, proposal.metadata.map((item) =>
          element("div", {}, [
            element("dt", { text: item.label }),
            element("dd", { text: item.value })
          ])
        ))
      ]),
      element("figure", { className: "cover-figure" }, [
        element("img", {
          id: "coverLogo",
          alt: `${proposal.institution} logo`,
          src: assetUrl(assetFiles[0])
        }),
        element("figcaption", { text: "The image set is loaded from the existing proposal folder." })
      ])
    ]),
    element("div", { className: "cover-footer" }, [
      element("span", { text: "Prepared as a web-first proposal document" }),
      element("span", { text: "Designed for page-like reading and printing" })
    ])
  ]);

  return section;
}

function renderSection(sectionData) {
  const children = [
    element("div", { className: "section-heading" }, [
      element("p", { className: "section-kicker", text: sectionData.number }),
      element("h2", { text: sectionData.title })
    ])
  ];

  if (sectionData.paragraphs) {
    children.push(paragraphBlock(sectionData.paragraphs));
  }

  if (sectionData.note) {
    children.push(noteBlock(sectionData.note));
  }

  if (sectionData.bullets) {
    children.push(listBlock(sectionData.bullets));
  }

  if (sectionData.ordered) {
    children.push(listBlock(sectionData.ordered, true));
  }

  if (sectionData.cards) {
    children.push(cardGrid(sectionData.cards));
  }

  if (sectionData.columns) {
    children.push(columnGrid(sectionData.columns));
  }

  if (sectionData.image) {
    children.push(
      sectionData.id === "implementation" || sectionData.id === "benefits" || sectionData.id === "risks"
        ? wideImageFigure(sectionData.image.slot, sectionData.image.caption)
        : imageFigure(sectionData.image.slot, sectionData.image.caption)
    );
  }

  return element("section", { className: "page", id: sectionData.id }, children);
}

function renderAppendix() {
  const gallery = element("div", { className: "gallery", id: "gallery" });

  assetFiles.slice(1).forEach((fileName, index) => {
    gallery.append(
      element("figure", {}, [
        element("img", {
          src: assetUrl(fileName),
          alt: `Proposal asset ${index + 1}`,
          loading: "lazy"
        }),
        element("figcaption", {
          html: `<strong>Asset ${index + 1}</strong><br><span class="placeholder-caption">${fileName}</span>`
        })
      ])
    );
  });

  return element("section", { className: "page", id: "appendix" }, [
    element("div", { className: "section-heading" }, [
      element("p", { className: "section-kicker", text: "17" }),
      element("h2", { text: "Appendix: Image Set" })
    ]),
    element("p", {
      text: "The gallery below loads every file from the current image folder. The captions are ready for you to align them with the placeholder briefs in the proposal."
    }),
    gallery
  ]);
}

function renderImageGallerySection() {
  const gallery = element("div", { className: "gallery", id: "image-assets-gallery" });

  appendixMockups.forEach((fileName, index) => {
    gallery.append(
      element("figure", {}, [
        element("img", {
          src: assetUrl(fileName),
          alt: `Proposal asset ${index + 1}`,
          loading: "lazy"
        }),
        element("figcaption", {
          html: `<strong>Asset ${index + 1}</strong><br><span class="placeholder-caption">${fileName}</span>`
        })
      ])
    );
  });

  return element("section", { className: "page", id: "image-assets" }, [
    element("div", { className: "section-heading" }, [
      element("p", { className: "section-kicker", text: "Assets" }),
      element("h2", { text: "Appendix: Interface Mockups" })
    ]),
    element("p", {
      text: "These supporting interface mockups are retained in the appendix for review. Core proposal argument visuals are placed in the relevant sections."
    }),
    gallery
  ]);
}

export function renderProposal(root) {
  root.append(renderCover());

  proposal.sections.forEach((section) => {
    root.append(renderSection(section));
  });

  root.append(renderAppendix());
}

export function renderMarkdownProposal(root, proposalData) {
  const sectionMap = new Map(proposalData.sections.map((section) => [section.id, section]));

  root.append(
    element("section", { className: "cover page", id: "cover" }, [
      element("div", { className: "cover-topline", text: proposalData.institution }),
      element("div", { className: "cover-hero" }, [
        element("div", { className: "cover-copy" }, [
          element("p", { className: "eyebrow", text: "Integrated Student Academic Records and Self-Service Portal" }),
          element("h1", { text: proposalData.title }),
          element("p", { className: "lede", text: proposalData.tagline }),
          proposalData.preparedBy
            ? element("p", { className: "prepared-by", text: `Prepared by ${proposalData.preparedBy}` })
            : null,
          element("dl", { className: "meta-grid" }, [
            element("div", {}, [element("dt", { text: "Format" }), element("dd", { text: "Markdown source + HTML renderer" })]),
            element("div", {}, [element("dt", { text: "Output" }), element("dd", { text: "Web review and print" })]),
            element("div", {}, [element("dt", { text: "Source" }), element("dd", { text: "proposal/*.md" })]),
            element("div", {}, [element("dt", { text: "Assets" }), element("dd", { text: "Image placeholder folder" })])
          ])
        ]),
        element("figure", { className: "cover-figure" }, [
          element("img", {
            id: "coverLogo",
            alt: `${proposalData.institution} logo`,
            src: assetUrl(assetFiles[0])
          }),
          element("figcaption", { text: "The proposal is rendered directly from the markdown source files." })
        ])
      ]),
      element("div", { className: "cover-footer" }, [
        element("span", { text: "Prepared as a web-first proposal document" }),
        element("span", { text: "Designed for page-like reading and printing" })
      ])
    ])
  );

  proposalData.sections.forEach((section) => {
    const sectionMeta = sectionMap.get(section.id) || section;
    const node = element("section", { className: "page", id: section.id }, [
      element("div", { className: "section-heading" }, [
        element("p", { className: "section-kicker", text: sectionMeta.number || section.number || "" }),
        element("h2", { text: sectionMeta.title || section.title || "" })
      ]),
      htmlSection(section),
      sectionFigureGroup(section.id)
    ]);
    root.append(node);
  });

  root.append(renderImageGallerySection());
}

export function renderToc(root, entries = proposal.toc) {
  entries.forEach((entry) => {
    root.append(
      element("a", { href: `#${entry.id}`, text: entry.label })
    );
  });
}

export { proposal };
