import { imageBase, figures } from "./data/assets.js";
import { proposalMeta } from "./data/proposal.js";

const text = (value) => {
  const span = document.createElement("span");
  span.textContent = value;
  return span;
};

const createElement = (tag, className, content) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content) element.append(text(content));
  return element;
};

const appendParagraphs = (parent, paragraphs = []) => {
  paragraphs.forEach((paragraph) => {
    const p = document.createElement("p");
    p.textContent = paragraph;
    parent.append(p);
  });
};

const appendBullets = (parent, bullets = []) => {
  const list = document.createElement("ul");
  bullets.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    list.append(li);
  });
  parent.append(list);
};

const appendTable = (parent, table) => {
  const wrapper = document.createElement("div");
  wrapper.className = "table-wrap";
  const tableNode = document.createElement("table");
  tableNode.className = "compact-table";
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  table.headers.forEach((header) => {
    const th = document.createElement("th");
    th.textContent = header;
    headerRow.append(th);
  });

  thead.append(headerRow);
  tableNode.append(thead);

  const tbody = document.createElement("tbody");
  table.rows.forEach((row) => {
    const tr = document.createElement("tr");
    row.forEach((cell) => {
      const td = document.createElement("td");
      td.textContent = cell;
      tr.append(td);
    });
    tbody.append(tr);
  });

  tableNode.append(tbody);
  wrapper.append(tableNode);
  parent.append(wrapper);
};

const createFigure = (figure) => {
  const figureNode = document.createElement("figure");
  figureNode.className = "figure-card";

  const img = document.createElement("img");
  img.src = `${imageBase}${figure.src}`;
  img.alt = figure.caption.replace(/^Figure \d+\.\s*/, "");

  const caption = document.createElement("figcaption");
  caption.textContent = figure.caption;

  figureNode.append(img, caption);
  return figureNode;
};

const appendSections = (parent, sections = []) => {
  sections.forEach((section) => {
    const sectionNode = document.createElement("section");
    sectionNode.className = "content-section";
    sectionNode.append(createElement("h2", "section-title", section.heading));
    appendParagraphs(sectionNode, section.body);
    if (section.bullets) appendBullets(sectionNode, section.bullets);
    if (section.table) appendTable(sectionNode, section.table);
    parent.append(sectionNode);
  });
};

const createCover = (pageNumber) => {
  const page = createPage(pageNumber, "cover-page");
  page.id = "cover";

  const logo = document.createElement("img");
  logo.className = "logo-lockup";
  logo.src = `${imageBase}msnm-logo.webp`;
  logo.alt = "Mulago School of Nursing and Midwifery logo";

  const hero = document.createElement("div");
  hero.append(
    createElement("div", "cover-kicker", "Project Proposal"),
    createElement("h1", "cover-title", proposalMeta.title),
    createElement("p", "lead", proposalMeta.subtitle)
  );

  const meta = document.createElement("div");
  meta.className = "cover-meta";
  [
    ["Prepared for", proposalMeta.preparedFor],
    ["Prepared by", proposalMeta.preparedBy],
    ["Date", proposalMeta.date],
    ["Technical baseline", proposalMeta.stack]
  ].forEach(([label, value]) => {
    const card = document.createElement("div");
    card.className = "meta-card";
    card.append(createElement("span", "meta-label", label), text(value));
    meta.append(card);
  });

  page.append(logo, hero, meta);
  return page;
};

const createToc = (pageData, pageNumber) => {
  const page = createPage(pageNumber);
  page.append(createElement("div", "chapter-label", "Proposal Structure"));
  page.append(createElement("h1", "chapter-title", pageData.title));

  const list = document.createElement("ol");
  pageData.items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    list.append(li);
  });
  page.append(list);

  const callout = document.createElement("div");
  callout.className = "callout";
  callout.innerHTML = "<strong>Print target:</strong> This web proposal is structured for a concise 20-25 page browser PDF output, depending on printer scale and margins.";
  page.append(callout);

  page.append(createFigure(figures.architecture));
  return page;
};

const createPricingCards = (pricing = []) => {
  const grid = document.createElement("div");
  grid.className = "pricing-grid";
  pricing.forEach((item) => {
    const card = document.createElement("article");
    card.className = `pricing-card${item.recommended ? " recommended" : ""}`;
    card.append(createElement("h2", "section-title", item.name));
    card.append(createElement("div", "price", item.price));
    const description = document.createElement("p");
    description.textContent = item.description;
    card.append(description);
    if (item.recommended) {
      const badge = createElement("strong", null, "Recommended baseline");
      card.append(badge);
    }
    grid.append(card);
  });
  return grid;
};

const createContentPage = (pageData, pageNumber) => {
  const page = createPage(pageNumber, "chapter");
  if (pageData.id) page.id = pageData.id;

  if (pageData.chapter) page.append(createElement("div", "chapter-label", pageData.chapter));
  page.append(createElement("h1", "chapter-title", pageData.title));

  if (pageData.lead) {
    const lead = createElement("p", "lead", pageData.lead);
    page.append(lead);
  }

  if (pageData.pricing) page.append(createPricingCards(pageData.pricing));
  appendSections(page, pageData.sections);

  if (pageData.callout) {
    const callout = document.createElement("div");
    callout.className = "callout";
    callout.textContent = pageData.callout;
    page.append(callout);
  }

  if (pageData.figure) page.append(createFigure(pageData.figure));

  if (pageData.gallery) {
    const grid = document.createElement("div");
    grid.className = pageData.gallery.length > 2 ? "grid-3" : "grid-2";
    pageData.gallery.forEach((figure) => grid.append(createFigure(figure)));
    page.append(grid);
  }

  return page;
};

const createReferences = (pageData, pageNumber) => {
  const page = createPage(pageNumber, "chapter");
  page.append(createElement("div", "chapter-label", "APA References"));
  page.append(createElement("h1", "chapter-title", pageData.title));
  appendParagraphs(page, pageData.note ? [pageData.note] : []);

  const list = document.createElement("ol");
  list.className = "reference-list";
  pageData.references.forEach((reference) => {
    const li = document.createElement("li");
    if (reference.url) {
      const link = document.createElement("a");
      link.href = reference.url;
      link.textContent = reference.apa;
      link.target = "_blank";
      link.rel = "noreferrer";
      li.append(link);
    } else {
      li.textContent = reference.apa;
    }
    list.append(li);
  });
  page.append(list);
  return page;
};

const createPage = (pageNumber, extraClass = "") => {
  const page = document.createElement("article");
  page.className = `proposal-page ${extraClass}`.trim();
  page.dataset.pageLabel = `Page ${pageNumber}`;
  return page;
};

export const renderProposal = (target, pages) => {
  target.replaceChildren();
  pages.forEach((pageData, index) => {
    const pageNumber = index + 1;
    if (pageData.type === "cover") {
      target.append(createCover(pageNumber));
      return;
    }
    if (pageData.type === "toc") {
      target.append(createToc(pageData, pageNumber));
      return;
    }
    if (pageData.type === "references") {
      target.append(createReferences(pageData, pageNumber));
      return;
    }
    target.append(createContentPage(pageData, pageNumber));
  });
};
