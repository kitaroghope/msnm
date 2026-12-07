export function panel(title, description) {
  const article = document.createElement('article');
  article.className = 'card';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const explanation = document.createElement('p');
  explanation.textContent = description;
  article.append(heading, explanation);
  return article;
}

export function setFeedback(element, text, error = false) {
  element.textContent = text;
  element.classList.toggle('error', error);
}

export function printRecord({ title, fields, footer }) {
  const preview = window.open('', '_blank');
  if (!preview) return false;
  preview.opener = null;
  const doc = preview.document;
  doc.title = title;
  doc.documentElement.lang = 'en';

  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('/print.css', location.href).href;
  doc.head.append(stylesheet);

  const header = doc.createElement('header');
  const school = doc.createElement('strong');
  school.textContent = 'Mulago School of Nursing & Midwifery';
  const heading = doc.createElement('h1');
  heading.textContent = title;
  header.append(school, heading);

  const list = doc.createElement('dl');
  for (const [label, value] of fields) {
    const row = doc.createElement('div');
    const term = doc.createElement('dt');
    term.textContent = label;
    const description = doc.createElement('dd');
    description.textContent = String(value);
    row.append(term, description);
    list.append(row);
  }

  const note = doc.createElement('footer');
  note.textContent = footer;
  const print = doc.createElement('button');
  print.type = 'button';
  print.textContent = 'Print';
  print.addEventListener('click', () => preview.print());
  doc.body.append(header, list, note, print);
  return true;
}

class SchoolBrand extends HTMLElement {
  connectedCallback() {
    if (this.firstChild) return;
    const link = document.createElement('a');
    link.className = 'school-brand';
    link.href = this.getAttribute('href') || '/';
    const logo = document.createElement('img');
    logo.src = '/msnm-logo.webp';
    logo.alt = '';
    logo.width = 56;
    logo.height = 56;
    const label = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = 'Mulago School of Nursing & Midwifery';
    const motto = document.createElement('small');
    motto.textContent = 'To Love & Serve';
    label.append(name, motto);
    link.append(logo, label);
    this.append(link);
  }
}

customElements.define('msnm-brand', SchoolBrand);
