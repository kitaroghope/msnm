import { loadMarkdownProposal } from "./markdown-loader.js";
import { proposal } from "./content.js";
import { renderMarkdownProposal, renderProposal, renderToc } from "./render.js";

const toc = document.getElementById("toc");
const documentRoot = document.getElementById("document");
const printButton = document.getElementById("printButton");

function tocEntriesFromSections(sections) {
  return sections.map((section) => ({
    id: section.id,
    label: section.title
  }));
}

async function bootstrap() {
  if (documentRoot) {
    try {
      const markdownProposal = await loadMarkdownProposal();
      if (toc) {
        toc.replaceChildren();
        renderToc(toc, tocEntriesFromSections(markdownProposal.sections));
      }
      renderMarkdownProposal(documentRoot, markdownProposal);
    } catch (error) {
      console.warn("Markdown loading failed, falling back to bundled proposal data.", error);
      if (toc) {
        toc.replaceChildren();
        renderToc(toc, proposal.toc);
      }
      renderProposal(documentRoot);
    }
  } else if (toc) {
    toc.replaceChildren();
    renderToc(toc, proposal.toc);
  }

  if (printButton) {
    printButton.addEventListener("click", () => window.print());
  }
}

bootstrap();
