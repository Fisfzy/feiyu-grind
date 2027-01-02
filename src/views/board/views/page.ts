import { findOnPage, type Spot } from '@/core/model/book/find';
import type { BookPage } from '@/core/model/book/types';
import type { Item } from '@/whiteboard/fold';

import type { RenderContext } from '../render';

type DocumentItem = Extract<Item, { kind: 'page' | 'exam' | 'clip' }>;
export interface DocumentFocus { zoom: boolean; index: number; point?: { x: number; y: number } | undefined }

interface Frame { target: HTMLElement; area: Spot; marker: HTMLElement }
const full: Spot = { x: 0, y: 0, w: 1, h: 1 };
const clamp = (value: number): number => Math.max(0, Math.min(1, value));

/** Text-only previews still have real line positions, even without a page map. */
function highlight(paper: HTMLElement, from: string, to?: string): HTMLElement[] {
  const doc = paper.ownerDocument;
  const walker = doc.createTreeWalker(paper, 4);
  const nodes: Text[] = [];
  let text = '';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('button, textarea, svg, style, script')) continue;
    nodes.push(node as Text);
    text += node.textContent;
  }
  const start = text.indexOf(from);
  if (start < 0) return [];
  const last = to ? text.indexOf(to, start + from.length) : -1;
  const end = last < 0 ? start + from.length : last + to!.length;
  const marks: HTMLElement[] = [];
  let offset = 0;
  for (const node of nodes) {
    const a = Math.max(0, start - offset), b = Math.min(node.length, end - offset);
    offset += node.length;
    if (b <= a) continue;
    const range = doc.createRange();
    range.setStart(node, a);
    range.setEnd(node, b);
    const mark = doc.createElement('mark');
    mark.className = 'dt2-wb-page-highlight';
    range.surroundContents(mark);
    marks.push(mark);
  }
  return marks;
}

/** The host still owns document decoding and object URLs. Only the viewport moves. */
export function renderPageView(fig: HTMLElement, cap: HTMLElement, detail: HTMLElement, item: DocumentItem, ctx: RenderContext): void {
  const { renderDocument, owner, t } = ctx;
  if (!renderDocument) return;
  const doc = fig.ownerDocument;
  const { action } = item;
  const cuts = action.type !== 'page' ? action.cuts ?? [] : [];
  const mark = item.marks.at(-1)?.action;
  const snippet = mark?.snippet || (action.type === 'page' ? action.focus : action.type === 'clip' ? action.from ?? action.part : undefined);
  const to = !mark && action.type === 'clip' ? action.to : undefined;
  const key = JSON.stringify([item.at, action.id, cuts, snippet, mark?.area]);
  const state: DocumentFocus = ctx.documentFocus?.get(key) ?? { zoom: !!(snippet || cuts.length || mark?.area || action.type === 'clip'), index: 0 };
  ctx.documentFocus?.set(key, state);
  const toggle = cap.appendChild(doc.createElement('button'));
  toggle.type = 'button';
  toggle.className = 'dt2-btn-link';
  toggle.dataset.dt2WbAct = 'whole-page';
  const view = fig.appendChild(doc.createElement('div'));
  view.className = 'dt2-wb-page-view';
  view.tabIndex = 0;
  view.setAttribute('role', 'region');
  view.setAttribute('aria-label', action.label || action.type);
  const paper = view.appendChild(doc.createElement('div'));
  paper.className = 'dt2-wb-page-paper dsh-grind-wb-document-body';
  if (action.book) paper.dataset.book = action.book;
  const no = action.type === 'exam' ? cuts[0]?.page : action.page;
  if (no) paper.dataset.no = String(no);
  const frames: Frame[] = [];
  const choices: HTMLButtonElement[] = [];
  let active = true;
  let marks: HTMLElement[] = [];
  owner.register(() => { active = false; });

  function frame(target: HTMLElement, area: Spot): void {
    const marker = doc.createElement('div');
    marker.className = 'dt2-wb-page-frame';
    marker.setAttribute('aria-hidden', 'true');
    marker.dataset.piece = String(frames.length);
    const x = clamp(area.x), y = clamp(area.y);
    frames.push({ target, marker, area: { x, y, w: Math.min(1 - x, area.w), h: Math.min(1 - y, area.h) } });
    paper.appendChild(marker);
  }

  const edges = (): void => {
    view.toggleAttribute('data-above', view.scrollTop > 4);
    view.toggleAttribute('data-below', view.scrollHeight - view.clientHeight - view.scrollTop > 4);
  };

  function focus(smooth = false): void {
    if (!active) return;
    const { zoom, index, point } = state;
    view.dataset.zoomed = String(zoom);
    toggle.textContent = t(zoom ? 'wb.wholePage' : 'wb.zoomPage');
    toggle.setAttribute('aria-expanded', String(!zoom));
    choices.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index && !point)));
    for (const [i, { marker, target, area }] of frames.entries()) {
      const { x, y, w, h } = area;
      marker.toggleAttribute('data-active', i === index);
      marker.style.left = (target.offsetLeft + x * target.offsetWidth) + 'px';
      marker.style.top = (target.offsetTop + y * target.offsetHeight) + 'px';
      marker.style.width = w * target.offsetWidth + 'px';
      marker.style.height = h * target.offsetHeight + 'px';
    }
    const selected = frames[index];
    const target = selected?.marker ?? marks[0];
    const width = paper.offsetWidth, height = paper.offsetHeight;
    const scale = !zoom ? 1 : point ? 2 : selected ? Math.min(3, Math.max(1.1, 0.92 / selected.area.w)) : 1.5;
    // Anchor the scroll in unscaled paper coordinates, including nested text blocks.
    const origin = paper.getBoundingClientRect();
    const rect = target?.getBoundingClientRect();
    const x = point ? point.x * width : rect && origin.width ? (rect.left + rect.width / 2 - origin.left) * width / origin.width : width / 2;
    const y = point ? point.y * height : rect && origin.height ? (rect.top + rect.height / 2 - origin.top) * height / origin.height : 0;
    paper.style.transform = 'scale(' + scale + ')';
    view.style.height = height ? Math.min(height * scale, zoom ? 420 : Infinity) + 'px' : '';
    const left = zoom ? Math.max(0, scale * x - view.clientWidth / 2) : 0;
    const top = zoom ? Math.max(0, scale * y - view.clientHeight / 2) : 0;
    const reduce = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    view.scrollTo?.({ left, top, behavior: smooth && !reduce ? 'smooth' : 'instant' });
    edges();
  }
  owner.registerDomEvent(view, 'scroll', edges);
  owner.registerDomEvent(paper, 'transitionend', event => {
    if (event.target === paper && event.propertyName === 'transform') focus(true);
  });
  owner.registerDomEvent(toggle, 'click', () => {
    state.zoom = !state.zoom;
    state.point = undefined;
    focus(true);
  });
  owner.registerDomEvent(view, 'click', event => {
    const target = event.target as Element;
    if (event.defaultPrevented || target.closest('button, input, select, textarea, a, [contenteditable]') ||
      view.closest('[data-pen], [data-pen-mode="true"]') || !doc.getSelection()?.isCollapsed) return;
    const rect = paper.getBoundingClientRect();
    if (rect.width && rect.height) {
      state.point = { x: clamp((event.clientX - rect.left) / rect.width), y: clamp((event.clientY - rect.top) / rect.height) };
    }
    state.zoom = true;
    focus(true);
  });

  const ready = (page?: BookPage): void => {
    if (!active) return;
    const images = [...paper.querySelectorAll('img')];
    const first = images[0] ?? paper;
    if (!paper.hasChildNodes()) { unavailable(); return; }
    if (mark?.area) {
      const { x, y, w, h } = mark.area;
      frame(first, { x: x / 100, y: y / 100, w: w / 100, h: h / 100 });
    } else if (cuts.length) {
      const pages = [...new Set(cuts.map(cut => cut.page))];
      for (const [i, cut] of cuts.entries()) {
        // The desktop port returns each successful crop as a separate image.
        // Full-page fallbacks may instead contain several cuts on the same sheet.
        const pieces = images.filter(img => img.alt.endsWith(' p.' + cut.page));
        const piece = pieces[cuts.slice(0, i).filter(other => other.page === cut.page).length] ?? images[i];
        const cropped = piece?.matches('[data-piece], .feiyu-grind-wb-doc-img') &&
          (pieces.length ? pieces.length === cuts.filter(other => other.page === cut.page).length : images.length === cuts.length);
        if (cropped) frame(piece!, full);
        else frame(pieces[0] ?? images[pages.indexOf(cut.page)] ?? first, cut);
      }
    } else if (snippet && page) {
      for (const area of findOnPage(page, snippet) ?? []) frame(first, area);
    }
    if (snippet && !mark?.area) {
      marks = highlight(paper, snippet, to);
      if (!marks.length && (!frames.length || cuts.length)) {
        const said = doc.createElement('div');
        said.className = 'dt2-wb-page-said';
        said.appendChild(doc.createElement('q')).textContent = to ? snippet + ' … ' + to : snippet;
        view.before(said);
      }
    }
    if (!frames.length && action.type === 'clip' && images.length) frame(first, full);
    if (cuts.length > 1) {
      const nav = doc.createElement('div');
      nav.className = 'dt2-wb-page-pieces';
      view.before(nav);
      for (const [i, cut] of cuts.entries()) {
        const button = nav.appendChild(doc.createElement('button'));
        button.type = 'button';
        button.className = 'dt2-chip';
        button.textContent = t('wb.piece', { n: i + 1 }) + ' · p.' + cut.page;
        choices.push(button);
        owner.registerDomEvent(button, 'click', () => {
          state.index = i;
          state.zoom = true;
          state.point = undefined;
          focus(true);
        });
      }
    }
    for (const image of images) owner.registerDomEvent(image, 'load', () => focus());
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => focus());
      observer.observe(paper);
      owner.register(() => observer.disconnect());
    }
    fig.dataset.dt2Page = 'ready';
    focus();
  };
  function unavailable(): void {
    if (!active) return;
    fig.dataset.dt2Page = 'lost';
    toggle.remove();
    view.remove();
    detail.append(' · ' + t('wb.noPreview'));
  }
  fig.dataset.dt2Page = 'loading';
  focus();
  const result = renderDocument(paper, action, owner);
  if (typeof result === 'function') owner.register(result);
  const page = action.type === 'page' && snippet && ctx.getDocumentPage
    ? ctx.getDocumentPage(action.book, action.page).catch(() => undefined) : undefined;
  if (page || (result && typeof result !== 'function')) {
    void Promise.all([result, page]).then(([, data]) => ready(data)).catch(unavailable);
  } else ready();
}
