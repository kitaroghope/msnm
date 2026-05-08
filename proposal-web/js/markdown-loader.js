import { proposalSource } from "./source-manifest.js";

const INLINE_CODE_RE = /`([^`]+)`/g;
const BOLD_RE = /\*\*([^*]+)\*\*/g;
const ITALIC_RE = /(^|[^*])\*([^*\n]+)\*(?!\*)/g;
const LINK_RE = /\[([^\]]+)\]\(([^)]+)\)/g;

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderInline(text) {
  let html = escapeHtml(text);
  html = html.replace(LINK_RE, '<a href="$2">$1</a>');
  html = html.replace(BOLD_RE, "<strong>$1</strong>");
  html = html.replace(INLINE_CODE_RE, "<code>$1</code>");
  html = html.replace(ITALIC_RE, "$1<em>$2</em>");
  return html;
}

function paragraphsToHtml(lines, startIndex) {
  const parts = [];
  let i = startIndex;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (/^(#{1,6})\s+/.test(line) || /^(-\s+|\d+\.\s+)/.test(line)) {
      break;
    }

    const buffer = [line.trim()];
    i += 1;

    while (i < lines.length && lines[i].trim() && !/^(#{1,6})\s+/.test(lines[i]) && !/^(-\s+|\d+\.\s+)/.test(lines[i])) {
      buffer.push(lines[i].trim());
      i += 1;
    }

    parts.push(`<p>${renderInline(buffer.join(" "))}</p>`);
  }

  return { html: parts.join(""), nextIndex: i };
}

function listToHtml(lines, startIndex, ordered) {
  const tag = ordered ? "ol" : "ul";
  const items = [];
  let i = startIndex;

  while (i < lines.length) {
    const match = ordered
      ? lines[i].match(/^\d+\.\s+(.*)$/)
      : lines[i].match(/^-\s+(.*)$/);

    if (!match) {
      break;
    }

    items.push(`<li>${renderInline(match[1].trim())}</li>`);
    i += 1;
  }

  return { html: `<${tag}>${items.join("")}</${tag}>`, nextIndex: i };
}

function markdownToHtml(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const output = [];
  let i = 0;
  let seenTitle = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^#\s+/.test(trimmed)) {
      if (!seenTitle) {
        seenTitle = true;
        i += 1;
        continue;
      }
      output.push(`<h1>${renderInline(trimmed.replace(/^#\s+/, ""))}</h1>`);
      i += 1;
      continue;
    }

    if (/^##\s+/.test(trimmed)) {
      output.push(`<h2>${renderInline(trimmed.replace(/^##\s+/, ""))}</h2>`);
      i += 1;
      continue;
    }

    if (/^###\s+/.test(trimmed)) {
      output.push(`<h3>${renderInline(trimmed.replace(/^###\s+/, ""))}</h3>`);
      i += 1;
      continue;
    }

    if (/^\*\*Suggested visual:\*\*/i.test(trimmed)) {
      output.push(`<p class="section-note">${renderInline(trimmed.replace(/^\*\*Suggested visual:\*\*/i, "").trim())}</p>`);
      i += 1;
      continue;
    }

    if (/^-\s+/.test(trimmed)) {
      const result = listToHtml(lines, i, false);
      output.push(result.html);
      i = result.nextIndex;
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const result = listToHtml(lines, i, true);
      output.push(result.html);
      i = result.nextIndex;
      continue;
    }

    const paragraphResult = paragraphsToHtml(lines, i);
    output.push(paragraphResult.html);
    i = paragraphResult.nextIndex;
  }

  return output.join("");
}

function stripEmbeddedReferences(markdown, sectionId) {
  if (sectionId === "references") {
    return markdown;
  }

  const referenceIndex = markdown.search(/^##\s+References\s*$/im);
  if (referenceIndex === -1) {
    return markdown;
  }

  return markdown.slice(0, referenceIndex).trimEnd();
}

export async function loadMarkdownProposal() {
  const sections = [];

  for (const section of proposalSource.sections) {
    const response = await fetch(section.file, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load ${section.file}: ${response.status}`);
    }

    const markdown = await response.text();
    sections.push({
      id: section.id,
      number: section.number,
      title: section.title,
      html: markdownToHtml(stripEmbeddedReferences(markdown, section.id))
    });
  }

  return {
    ...proposalSource,
    sections
  };
}
