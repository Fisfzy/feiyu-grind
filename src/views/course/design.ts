import { createDesignKit } from '@/views/design';
import { createLine } from '@/views/design/words';
import { renderStudyBar, type StudyBarRenderOptions } from '@/views/home/studyBar';
import { createDiv, createEl, createSpan } from '@/views/shared/dom';

export const design = createDesignKit();

export function renderPageBar(host: HTMLElement, options: Omit<StudyBarRenderOptions, 'design'>): HTMLElement {
  const bar = renderStudyBar(host, { ...options, design });
  // Course pages provide their own tutor toggle. Recall has no chat pane.
  bar.querySelector('[data-dt2-action="toggle-chat"]')?.remove();
  return bar;
}

export function richLine(doc: Document, className: string, text: string, roomy = false): HTMLDivElement {
  const el = createDiv({ className }, doc);
  el.append(createLine(doc, text, roomy));
  return el;
}

export function progressDots(doc: Document, at: number, count: number): HTMLElement {
  const dots = createSpan({ className: 'dt2-grill-dots', attrs: { 'aria-hidden': 'true' } }, doc);
  if (count > 24) dots.style.setProperty('gap', 'min(2px, ' + (40 / count) + '%)');
  for (let i = 0; i < count; i++) {
    const dot = dots.appendChild(createEl('i', {}, doc));
    dot.toggleAttribute('data-on', i <= at);
  }
  return dots;
}

export function resultPips(doc: Document, results: readonly boolean[]): HTMLElement {
  const row = createSpan({ className: 'dt2-cq-row', attrs: { 'aria-hidden': 'true' } }, doc);
  for (const right of results) row.append(createEl('i', { attrs: { 'data-right': String(right) } }, doc));
  return row;
}

export function choiceLabel(button: HTMLButtonElement, index: number, text: string): void {
  const doc = button.ownerDocument;
  const key = String.fromCharCode(65 + index);
  button.append(createSpan({ className: 'dt2-choice-key', text: key }, doc), createLine(doc, text, true));
}

export function grillCard(grill: HTMLElement, title: string, hint: string): HTMLElement {
  const doc = grill.ownerDocument;
  grill.classList.add('dt2-grill');
  const tutor = design.createTutorFigure(doc);
  if (tutor) grill.append(tutor);
  const main = grill.appendChild(createDiv({ className: 'dt2-grill-main' }, doc));
  const say = main.appendChild(createDiv({ className: 'dt2-grill-say' }, doc));
  const face = design.createTutorFace(doc, { size: 34 });
  if (face) say.append(face);
  const heading = say.appendChild(createDiv({}, doc));
  heading.append(createEl('p', { text: title }, doc), richLine(doc, 'dt2-muted', hint));
  return main.appendChild(createDiv({ className: 'dt2-grill-card' }, doc));
}
