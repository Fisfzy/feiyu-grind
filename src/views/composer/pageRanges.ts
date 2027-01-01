import type { GrindLocale } from '../../contracts/settings';
import { pageName } from '../../core/model/book/types';
import { createEl, createSpan } from '../shared/dom';
import { composerText } from './text';
import { nextSpan, rangesOf } from './trayState';
import type { ComposerBookItem, ComposerPageSpan } from './types';

type RangeBook = Pick<ComposerBookItem, 'kind' | 'ranges' | 'selectedPages' | 'pages' | 'shift'>;

export function drawPages(body: HTMLElement, book: RangeBook, locale: GrindLocale): void {
  const doc = body.ownerDocument;
  const spans = rangesOf(book);
  const pages = book.pages ?? 0;
  if (!pages || !spans.length) {
    body.textContent = spans.map(([from, to]) => pageName(book, from, to, locale)).join(locale === 'zh' ? '、' : ', ');
    return;
  }
  const { books } = composerText(locale);
  // Keep the actual controls in place during draft edits and when tabbing between bounds.
  if (body.lang !== locale || body.querySelectorAll('input').length !== spans.length * 2) {
    body.lang = locale;
    const toggle = body.querySelector('.dt2-range-mode');
    body.replaceChildren(...(toggle ? [toggle] : []));
    for (const [index] of spans.entries()) {
      const field = (edge: 'from' | 'to') => createEl('input', {
        className: 'dt2-input',
        attrs: { type: 'number', min: '1', 'aria-label': index ? books.span(index + 1, books[edge]) : books[edge], 'data-range': String(index), 'data-edge': edge },
      }, doc);
      const row = body.appendChild(createEl('p', { className: 'dt2-toc-pages' }, doc));
      row.append(createSpan({ text: index ? books.also : books.noChapters }, doc), field('from'), createSpan({ text: books.until }, doc), field('to'));
      if (index) row.append(createEl('button', {
        className: 'dt2-btn dt2-btn-quiet dt2-btn-icon', text: '×',
        attrs: { type: 'button', 'data-dt2-action': 'drop-span', 'data-range': String(index), 'aria-label': books.dropSpan(index + 1) },
      }, doc));
    }
  }
  const add = body.querySelector('[data-dt2-action="add-span"]');
  if (nextSpan(book) === undefined) add?.remove();
  else if (!add) body.append(createEl('button', {
    className: 'dt2-btn-link', text: books.addSpan, attrs: { type: 'button', 'data-dt2-action': 'add-span' },
  }, doc));
  const shift = spans.every(([from]) => from > (book.shift ?? 0)) ? book.shift ?? 0 : 0;
  const bounds = spans.flat().map(value => value - shift);
  body.querySelectorAll('input').forEach((input, index) => {
    input.max = String(pages - shift);
    input.dataset.shift = String(shift);
    const value = String(bounds[index]);
    if (input.defaultValue !== value) {
      input.defaultValue = value;
      input.value = value;
    }
  });
}

/** Apply the same page bounds to both the home tray and the course shelf. */
export function editRange(book: RangeBook, target: Element): ComposerPageSpan[] | undefined {
  if (!book.pages) return;
  const pressed = target.closest<HTMLElement>('[data-dt2-action]')?.dataset.dt2Action;
  const ranges = rangesOf(book);
  if (pressed === 'add-span') {
    const from = nextSpan(book);
    if (from === undefined) return;
    ranges.push([from, from]);
  } else if (pressed === 'drop-span') {
    const index = Number(target.closest('button')?.dataset.range);
    if (!index || !ranges[index]) return;
    ranges.splice(index, 1);
  } else if (target.matches('input[data-edge]')) {
    const field = target as HTMLInputElement;
    const index = Number(field.dataset.range);
    const range = ranges[index];
    if (!range) return;
    const start = field.dataset.edge === 'from';
    const shift = Number(field.dataset.shift ?? 0);
    const value = Number.isFinite(field.valueAsNumber)
      ? Math.min(book.pages, Math.max(1, Math.round(field.valueAsNumber)) + shift)
      : range[start ? 0 : 1];
    field.value = String(value - shift);
    ranges[index] = start ? [value, Math.max(value, range[1])] : [Math.min(range[0], value), value];
  } else if (pressed !== 'toggle-pages') return;
  return ranges;
}
