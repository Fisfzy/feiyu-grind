/**
 * The tray under the topic box: one card per textbook, exam or paper. On the left its first page, then its
 * name, how many sheets it is and what it is; under that the contents, with the chapters to teach ticked.
 * Everything the host does (reading files, listing notes, finding courses) happens through `ComposerActions`;
 * this only draws what comes back. The markup, class names and `data-*` follow the original `book/picker.tsx`.
 */
import { Component as ObsidianComponent } from 'obsidian';

import type { GrindLocale } from '../../contracts/settings';
import { ACCEPT, officeOf } from '../../core/model/book/formats';
import { MAX_BOOKS, onlyWords, pageName, shortName, unreadYet } from '../../core/model/book/types';
import type { DesignKit } from '../design/contracts';
import { createDiv, createEl, createSpan } from '../shared/dom';
import { MaterialsSearchComponent } from '../web/MaterialsSearchComponent';
import type { Found } from './folder';
import { chosenFolder, sortFolder, walkFolders } from './folder';
import { drawPages, editRange } from './pageRanges';
import type { ComposerCopy } from './text';
import { composerText } from './text';
import type { ComposerSnapshot, ComposerStore } from './trayState';
import { articlesIn, booksIn, examsIn, leafKeys, leftOut, MUCH, nodeAt, pagesIn, roleOf, SHORT_TOC } from './trayState';
import type {
  ComposerActions,
  ComposerBookItem,
  ComposerBookKind,
  ComposerBookRole,
  ComposerTocNode,
  ComposerVaultNoteOption,
} from './types';

/** Exams or a paper along means the textbook is only there to look things up. */
type Lax = 'exam' | 'article' | undefined;
/** What a card says about itself; the values of `data-dt2-paper` in the original. */
type Phase = 'failed' | 'reading' | 'scanning' | 'unread' | 'ready';

export interface PaperPickerOptions {
  readonly kit: DesignKit;
  readonly store: ComposerStore;
  readonly actions: ComposerActions;
  readonly getLocale: () => GrindLocale;
  /** A start or an import is in flight. */
  readonly isLocked: () => boolean;
  /** Hands a `.json` course file (chosen or dropped) to whoever shows the waiting and the error line. Left out: no button. */
  readonly onImportCourse?: ((file: File) => Promise<void>) | undefined;
}

interface CardContext {
  readonly copy: ComposerCopy;
  readonly locale: GrindLocale;
  readonly lax: Lax;
  /** The last of several exams or papers: what happens next is said once, under it. */
  readonly lastExam: string | undefined;
  readonly lastArticle: string | undefined;
}

const ROLES: readonly ComposerBookRole[] = ['book', 'exam', 'article'];
/** Only words can be read as a paper as well; past exams have to be cut out of a page. */
const rolesOf = (kind: ComposerBookKind): readonly ComposerBookRole[] => (kind === 'text' ? ['book', 'article'] : ROLES);
/** The learner kept typing: the textbooks wait this long before they follow. */
const TOPIC_WAIT = 300;

const isBranch = (node: ComposerTocNode): boolean => (node.children?.length ?? 0) > 0;
const joinKey = (prefix: string, at: number): string => (prefix ? `${prefix}.${at}` : String(at));
const countNodes = (toc: readonly ComposerTocNode[]): number => toc.reduce((sum, node) => sum + 1 + countNodes(node.children ?? []), 0);
/** Nothing ticked anywhere: then "Select all", else "Clear". */
const nothingTicked = (toc: readonly ComposerTocNode[]): boolean => leafKeys(toc).every((leaf) => nodeAt(toc, leaf)?.ticked !== 'all');
const isCourseFile = (file: File): boolean => /\.json$/i.test(file.name);

/** Where a node sits, with its title and sheets, but without the ticks: it decides whether the rows are built again. */
function shapeOf(toc: readonly ComposerTocNode[], prefix = ''): string {
  let shape = '';
  toc.forEach((node, at) => {
    const key = joinKey(prefix, at);
    shape += `|${key}:${node.title}:${node.from}-${node.to}:${isBranch(node)}`;
    if (isBranch(node)) shape += shapeOf(node.children ?? [], key);
  });
  return shape;
}

/** The host says how far recognition has got while it runs; without that, the scan only waits to be asked for. */
function phaseOf(book: ComposerBookItem): Phase {
  if (book.status === 'failed' || book.status === 'reading') return book.status;
  if (book.status === 'scan') return typeof book.progress === 'number' && book.progress < 1 ? 'scanning' : 'unread';
  return 'ready';
}

/** What a file is by its name, for the card that says it could not be read. */
export function kindOf(file: File): ComposerBookKind {
  const office = officeOf(file.name);
  if (office) return office === 'ppt' || office === 'pptx' || office === 'odp' ? 'slides' : 'word';
  if (/\.pdf$/i.test(file.name)) return 'pdf';
  if (file.type.startsWith('image/') || /\.(jpe?g|png|heic|heif|webp)$/i.test(file.name)) return 'photos';
  return 'text';
}

/** Puts the elements in this order, skipping the ones left out. Only what is out of place is moved. */
function lineUp(row: HTMLElement, items: readonly (HTMLElement | undefined)[]): void {
  let cursor: HTMLElement | undefined;
  for (const item of items) {
    if (!item) continue;
    if (cursor) {
      if (cursor.nextElementSibling !== item) cursor.after(item);
    } else if (row.firstElementChild !== item) row.prepend(item);
    cursor = item;
  }
}

/** The target of an event, if it is an element (it may come from another window, so not by `instanceof`). */
function elementOf(event: Event): Element | undefined {
  const target = event.target as Element | null | undefined;
  return target && typeof target.closest === 'function' ? target : undefined;
}

/* -------------------------------------------------------------------------- the contents of one book */

interface TocRow {
  readonly li: HTMLLIElement;
  readonly row: HTMLLabelElement;
  readonly box: HTMLInputElement;
  readonly mark: HTMLElement;
  /** Folds and unfolds the sections; a section has none. */
  more: HTMLButtonElement | undefined;
  subs: HTMLUListElement | undefined;
  tickedAll: boolean;
}

/** A line asking what to learn, then chapters with their sections under them. */
class TocView {
  readonly el: HTMLDivElement;
  private readonly ask: HTMLSpanElement;
  private readonly all: HTMLButtonElement;
  private readonly list: HTMLUListElement;
  private readonly rows = new Map<string, TocRow>();
  private readonly keys = new WeakMap<HTMLLabelElement, string>();
  private readonly open = new Set<string>();
  private shape = '';
  private fresh = true;
  private readonly doc: Document;
  private readonly kit: DesignKit;
  private readonly openAll: boolean;

  constructor(doc: Document, kit: DesignKit, bookId: string, openAll: boolean) {
    this.doc = doc;
    this.kit = kit;
    this.openAll = openAll;
    this.el = createDiv({ className: 'dt2-toc', attrs: { 'data-dt2-toc': bookId } }, doc);
    const ask = createEl('p', { className: 'dt2-toc-ask' }, doc);
    this.ask = createSpan({}, doc);
    this.all = createEl('button', { className: 'dt2-btn-link', attrs: { type: 'button', 'data-dt2-action': 'tick-all' } }, doc);
    ask.append(this.ask, this.all);
    this.list = createEl('ul', {}, doc);
    this.el.append(ask, this.list);
  }

  keyOf(row: Element | null): string | undefined {
    return row ? this.keys.get(row as HTMLLabelElement) : undefined;
  }

  /** Folds a chapter's sections or unfolds them. */
  toggle(key: string): void {
    if (!this.open.delete(key)) this.open.add(key);
  }

  update(toc: readonly ComposerTocNode[], ask: string, kind: ComposerBookKind, copy: ComposerCopy, locale: GrindLocale): void {
    this.ask.textContent = ask;
    this.all.textContent = nothingTicked(toc) ? copy.books.all : copy.books.none;
    const shape = shapeOf(toc);
    if (shape !== this.shape) {
      this.shape = shape;
      this.build(toc, kind, copy, locale);
    }
    this.paint(toc, kind, copy, locale);
  }

  private build(toc: readonly ComposerTocNode[], kind: ComposerBookKind, copy: ComposerCopy, locale: GrindLocale): void {
    this.rows.clear();
    this.list.replaceChildren();
    // A short contents opens all the way; a long one shows the chapters only
    if (this.fresh && this.openAll) toc.forEach((_node, at) => this.open.add(String(at)));
    this.fresh = false;
    for (const li of this.level(toc, '', kind, copy, locale)) this.list.appendChild(li);
  }

  /** The rows of one level of the contents. */
  private level(nodes: readonly ComposerTocNode[], prefix: string, kind: ComposerBookKind, copy: ComposerCopy, locale: GrindLocale): HTMLLIElement[] {
    return nodes.map((node, at) => this.branch(node, joinKey(prefix, at), kind, copy, locale));
  }

  private subs(node: ComposerTocNode, key: string, kind: ComposerBookKind, copy: ComposerCopy, locale: GrindLocale): HTMLUListElement {
    const ul = createEl('ul', {}, this.doc);
    for (const li of this.level(node.children ?? [], key, kind, copy, locale)) ul.appendChild(li);
    return ul;
  }

  /** A chapter: its row, the fold button when it has sections, and those sections while it is open. */
  private branch(node: ComposerTocNode, key: string, kind: ComposerBookKind, copy: ComposerCopy, locale: GrindLocale): HTMLLIElement {
    const doc = this.doc;
    const li = createEl('li', {}, doc);
    const row = createEl('label', { className: 'dt2-toc-row' }, doc);
    const box = createEl('input', { attrs: { type: 'checkbox', 'aria-label': node.title } }, doc);
    const mark = createEl('i', { className: 'dt2-toc-box', attrs: { 'aria-hidden': 'true' } }, doc);
    const name = createSpan({ className: 'dt2-toc-name' }, doc);
    name.appendChild(createSpan({}, doc)).appendChild(createEl('b', { text: node.title }, doc));
    const pages = createEl('small', { text: pageName({ kind }, node.from, node.to, locale) }, doc);
    row.append(box, mark, name, pages);
    this.keys.set(row, key);
    const entry: TocRow = { li, row, box, mark, more: undefined, subs: undefined, tickedAll: false };
    this.rows.set(key, entry);
    if (!isBranch(node)) {
      li.appendChild(row);
      return li;
    }
    const ask = copy.books.open(node.title);
    const more = createEl('button', { className: 'dt2-btn dt2-btn-quiet dt2-btn-icon dt2-toc-more', attrs: { type: 'button', 'aria-label': ask, title: ask } }, doc);
    more.appendChild(this.kit.createIcon(doc, 'forward', 14));
    entry.more = more;
    const line = createDiv({ className: 'dt2-toc-line' }, doc);
    line.append(row, more);
    li.appendChild(line);
    if (this.open.has(key)) {
      entry.subs = this.subs(node, key, kind, copy, locale);
      li.appendChild(entry.subs);
    }
    return li;
  }

  /** Ticks and folds only: the rows themselves stay, so nothing on them loses its place. */
  private paint(toc: readonly ComposerTocNode[], kind: ComposerBookKind, copy: ComposerCopy, locale: GrindLocale): void {
    // Over the live map: rows unfolded on the way are visited, rows folded away are not
    for (const [key, entry] of this.rows) {
      const node = nodeAt(toc, key);
      if (!node) continue;
      const whole = node.ticked === 'all';
      entry.row.setAttribute('data-ticked', node.ticked);
      entry.box.checked = whole;
      entry.box.indeterminate = node.ticked === 'some';
      if (whole !== entry.tickedAll) {
        entry.tickedAll = whole;
        entry.mark.replaceChildren(...(whole ? [this.kit.createIcon(this.doc, 'check', 13)] : []));
      }
      const more = entry.more;
      if (!more || !isBranch(node)) continue;
      const open = this.open.has(key);
      more.setAttribute('aria-expanded', String(open));
      if (open && !entry.subs) {
        entry.subs = this.subs(node, key, kind, copy, locale);
        entry.li.appendChild(entry.subs);
      } else if (!open && entry.subs) {
        entry.subs.remove();
        entry.subs = undefined;
        for (const one of [...this.rows.keys()]) if (one.startsWith(`${key}.`)) this.rows.delete(one);
      }
    }
  }
}

/* ------------------------------------------------------------------------------- one book on the tray */

class PaperCard {
  readonly el: HTMLLIElement;
  readonly id: string;
  private readonly front: HTMLSpanElement;
  private readonly head: HTMLDivElement;
  private readonly nameEl: HTMLElement;
  private readonly statusEl: HTMLParagraphElement;
  private readonly removeEl: HTMLButtonElement;
  private readonly doc: Document;
  private readonly kit: DesignKit;
  private frontKey = '';
  private progress: { el: HTMLParagraphElement; label: HTMLSpanElement; fill: HTMLElement } | undefined;
  private scan: { el: HTMLDivElement; hint: HTMLParagraphElement; button: HTMLButtonElement } | undefined;
  private segEl: HTMLDivElement | undefined;
  private segKey = '';
  private toc: TocView | undefined;
  private body: HTMLElement | undefined;
  private bodyKey = '';

  constructor(doc: Document, kit: DesignKit, id: string) {
    this.doc = doc;
    this.kit = kit;
    this.id = id;
    this.el = createEl('li', { className: 'dt2-paper', attrs: { 'data-dt2-paper': 'reading' } }, doc);
    this.front = createSpan({ className: 'dt2-paper-front' }, doc);
    this.head = createDiv({ className: 'dt2-paper-head' }, doc);
    this.nameEl = createEl('b', {}, doc);
    this.statusEl = createEl('p', {}, doc);
    this.head.append(this.nameEl, this.statusEl);
    this.removeEl = createEl('button', { className: 'dt2-btn dt2-btn-quiet dt2-btn-icon', attrs: { type: 'button', 'data-dt2-action': 'drop-paper' } }, doc);
    this.removeEl.appendChild(kit.createIcon(doc, 'close', 16));
    this.el.append(this.front, this.head, this.removeEl);
  }

  get tocView(): TocView | undefined {
    return this.toc;
  }

  update(book: ComposerBookItem, ctx: CardContext): void {
    const role = roleOf(book);
    const phase = phaseOf(book);
    this.el.setAttribute('data-dt2-paper', phase);
    this.nameEl.textContent = book.name;
    this.nameEl.title = book.name;
    this.removeEl.setAttribute('aria-label', ctx.copy.books.remove);
    this.removeEl.title = ctx.copy.books.remove;
    this.drawFront(book, phase);
    this.drawLine(book, phase, role, ctx);
    this.drawRole(book, phase, role, ctx.copy);
    this.drawBody(book, phase, role, ctx);
  }

  /** Its first page as a tilted sheet; bars while it is being read, a mark when it could not be. */
  private drawFront(book: ComposerBookItem, phase: Phase): void {
    const key = `${phase}|${book.kind}|${book.coverDataUrl ?? ''}`;
    if (key === this.frontKey) return;
    this.frontKey = key;
    this.front.replaceChildren();
    if (phase === 'reading') {
      this.front.setAttribute('aria-hidden', 'true');
      this.front.removeAttribute('data-photo');
      this.front.removeAttribute('data-busy');
      this.front.append(createEl('i', {}, this.doc), createEl('i', {}, this.doc), createEl('i', {}, this.doc));
      return;
    }
    if (phase === 'failed') {
      this.front.setAttribute('aria-hidden', 'true');
      this.front.removeAttribute('data-photo');
      this.front.removeAttribute('data-busy');
      this.front.appendChild(this.kit.createIcon(this.doc, 'alert', 22));
      return;
    }
    this.front.removeAttribute('aria-hidden');
    this.front.toggleAttribute('data-photo', book.kind === 'photos');
    this.front.toggleAttribute('data-busy', phase === 'scanning');
    this.front.appendChild(book.coverDataUrl ? createEl('img', { attrs: { src: book.coverDataUrl, alt: '', draggable: 'false' } }, this.doc) : this.kit.createIcon(this.doc, book.kind === 'web' ? 'globe' : 'book', 22));
  }

  /** How big it is and what is chosen out of it; while it waits, how far along it is and what it waits for. */
  private drawLine(book: ComposerBookItem, phase: Phase, role: ComposerBookRole, ctx: CardContext): void {
    const { copy, locale, lax } = ctx;
    const { books } = copy;
    this.statusEl.setAttribute('role', phase === 'failed' ? 'alert' : 'status');
    this.statusEl.replaceChildren();
    if (phase === 'failed') this.statusEl.textContent = this.trouble(book.error, copy);
    else if (phase === 'reading') this.statusEl.textContent = books.reading;
    else {
      const size = books.size[book.kind](book.pages ?? 0);
      // Exams and papers are brought whole; a scan is not ready to be chosen from
      if (role !== 'book' || phase !== 'ready') this.statusEl.textContent = size;
      else {
        const count = pagesIn(book);
        const chosen = createSpan({}, this.doc);
        if (!lax && leftOut(book)) chosen.textContent = books.leftOut;
        else if (lax && count === 0) chosen.textContent = lax === 'exam' ? books.exam.whole : books.article.whole;
        else {
          // Nothing chosen stands out in amber
          if (count === 0) chosen.setAttribute('data-none', '');
          const unit = locale === 'zh' ? (onlyWords(book.kind) ? '段' : book.kind === 'slides' || book.kind === 'photos' ? '张' : '页') : '页';
          chosen.textContent = books.chosen(count, unit);
        }
        this.statusEl.append(`${size} · `, chosen);
      }
    }

    if (book.materialUrl) {
      this.statusEl.append(' · ', createEl('a', {
        text: locale === 'zh' ? '打开网站' : 'Open website',
        attrs: { href: book.materialUrl, target: '_blank', rel: 'noopener noreferrer' },
      }, this.doc));
    }
    this.drawScan(book, phase, copy);
    this.drawProgress(book, phase);
  }

  private drawScan(book: ComposerBookItem, phase: Phase, copy: ComposerCopy): void {
    if (phase !== 'unread' && phase !== 'scanning') {
      this.scan?.el.remove();
      this.scan = undefined;
      return;
    }
    if (!this.scan) {
      const el = createDiv({ className: 'dt2-scan', attrs: { 'data-whole': '' } }, this.doc);
      const hint = createEl('p', {}, this.doc);
      const ways = createDiv({ className: 'dt2-scan-ways' }, this.doc);
      const button = createEl('button', { className: 'dt2-btn dt2-btn-accent', attrs: { type: 'button', 'data-dt2-action': 'read-scan' } }, this.doc);
      ways.appendChild(button);
      el.append(hint, ways);
      this.el.appendChild(el);
      this.scan = { el, hint, button };
    }
    const { el, hint, button } = this.scan;
    hint.textContent = copy.books.scan.whole(book.pages ?? 0, book.kind === 'photos');
    const error = el.querySelector('[role="alert"]');
    if (!book.error) error?.remove();
    else if (!error) hint.after(createEl('p', { attrs: { role: 'alert' }, text: book.error }, this.doc));
    else if (error.textContent !== book.error) error.textContent = book.error;
    button.textContent = phase === 'scanning' ? copy.books.scan.reading : copy.books.scan.read(book.pages ?? 0);
    button.disabled = phase === 'scanning';
  }

  private drawProgress(book: ComposerBookItem, phase: Phase): void {
    if (typeof book.progress !== 'number' || (phase !== 'reading' && phase !== 'scanning')) {
      this.progress?.el.remove();
      this.progress = undefined;
      return;
    }
    if (!this.progress) {
      const el = createEl('p', {}, this.doc);
      const label = createSpan({ attrs: { role: 'status' } }, this.doc);
      const bar = createSpan({ className: 'dt2-paper-bar', attrs: { 'aria-hidden': 'true' } }, this.doc);
      const fill = bar.appendChild(createEl('i', {}, this.doc));
      el.append(label, bar);
      this.progress = { el, label, fill };
    }
    const { el, label, fill } = this.progress;
    const host = this.scan?.el ?? this.head;
    if (el.parentElement !== host) host.appendChild(el);
    el.setAttribute('data-dt2-progress', phase);
    const percent = `${Math.round(Math.min(1, Math.max(0, book.progress)) * 100)}%`;
    if (label.textContent !== percent) label.textContent = percent;
    fill.style.setProperty('width', percent);
  }

  /** `error` is what the host said; a bare trouble code is said in the learner's own words. */
  private trouble(error: string | undefined, copy: ComposerCopy): string {
    const said = (error ?? '').trim();
    return said ? (copy.books.trouble[said] ?? said) : (copy.books.trouble.failed ?? '');
  }

  /** What this one is: the program guessed, the learner decides. A scan still waiting and a web page have no say. */
  private drawRole(book: ComposerBookItem, phase: Phase, role: ComposerBookRole, copy: ComposerCopy): void {
    const roles = phase === 'ready' && book.kind !== 'web' ? rolesOf(book.kind) : [];
    const key = roles.join(',');
    if (key !== this.segKey) {
      this.segEl?.remove();
      this.segEl = undefined;
      this.segKey = key;
      if (roles.length === 0) return;
      const seg = createDiv({ className: 'dt2-seg', attrs: { role: 'group' } }, this.doc);
      for (const one of roles) seg.appendChild(createEl('button', { className: 'dt2-seg-item', attrs: { type: 'button', 'data-dt2-role': one }, text: copy.books.roles[one] }, this.doc));
      this.segEl = seg;
      this.head.appendChild(seg);
    }
    const seg = this.segEl;
    if (!seg) return;
    seg.setAttribute('aria-label', copy.books.role);
    seg.setAttribute('data-of', String(roles.length));
    seg.setAttribute('data-at', String(Math.max(0, roles.indexOf(role))));
    for (const button of seg.children) button.setAttribute('aria-pressed', String(button.getAttribute('data-dt2-role') === role));
  }

  /** Under the name: the contents to tick for a textbook, what happens next for an exam or a paper. */
  private drawBody(book: ComposerBookItem, phase: Phase, role: ComposerBookRole, ctx: CardContext): void {
    const key =
      phase !== 'ready' ? ''
      : role === 'book' ? (book.toc?.length && !book.byPage ? 'toc' : 'pages')
      : role === 'exam' ? 'exam'
      : this.id === ctx.lastArticle ? 'article' : '';
    if (key !== this.bodyKey) {
      this.body?.remove();
      this.body = undefined;
      this.toc = undefined;
      this.bodyKey = key;
      if (key === 'toc') {
        const toc = book.toc ?? [];
        this.toc = new TocView(this.doc, this.kit, book.id, countNodes(toc) <= SHORT_TOC);
        this.body = this.toc.el;
      } else if (key === 'pages') this.body = createDiv({ className: 'dt2-toc-spans' }, this.doc);
      else if (key === 'exam') this.body = createDiv({ className: 'dt2-snips', attrs: { 'data-dt2-snips': '0' } }, this.doc);
      else if (key === 'article') this.body = createDiv({ className: 'dt2-snips', attrs: { 'data-dt2-pieces': '' } }, this.doc);
      if (this.body) this.el.appendChild(this.body);
    }
    const body = this.body;
    if (!body) return;
    const { copy, locale, lax } = ctx;
    const { books } = copy;
    if (role === 'book' && book.toc?.length && book.pages) {
      const toggle = body.querySelector('.dt2-range-mode') ?? body.appendChild(createEl('button', {
        className: 'dt2-btn-link dt2-range-mode', attrs: { type: 'button', 'data-dt2-action': 'toggle-pages' },
      }, this.doc));
      toggle.textContent = book.byPage ? books.byChapter : books.byPage;
    }
    if (this.toc) {
      const ask = lax === 'exam' ? books.exam.which : lax === 'article' ? books.article.lookup : book.kind === 'web' ? books.whichWeb : books.which;
      this.toc.update(book.toc ?? [], ask, book.kind, copy, locale);
    } else if (key === 'pages') {
      drawPages(body, book, locale);
    } else if (key === 'exam') {
      body.querySelector(':scope > small')?.remove();
      body.replaceChildren(createEl('p', { text: books.exam.later }, this.doc));
      if (this.id === ctx.lastExam) body.appendChild(createEl('small', { text: books.exam.next }, this.doc));
    } else {
      body.replaceChildren(createEl('small', { text: books.article.next }, this.doc));
    }
  }

}

/* ---------------------------------------------------------------------------------------- the panels */

interface Hosted {
  readonly host: HTMLElement;
  /** Takes away what was drawn in `host`. */
  dispose: (() => void) | undefined;
}

interface WebPanel {
  readonly wrap: HTMLDivElement;
  readonly panel: HTMLDivElement;
  web: Hosted | undefined;
  textbooks: Hosted | undefined;
  /** What the learner had written when the textbooks were last asked. */
  topic: string;
}

interface VaultPanel {
  readonly wrap: HTMLDivElement;
  readonly panel: HTMLDivElement;
  readonly title: HTMLElement;
  readonly keep: HTMLParagraphElement;
  readonly foot: HTMLButtonElement;
  readonly footRow: HTMLDivElement;
  list: HTMLDivElement | undefined;
  shape: string;
  loading: HTMLParagraphElement | undefined;
  error: HTMLParagraphElement | undefined;
  empty: HTMLParagraphElement | undefined;
}

/** The material tray. A child of the composer, which owns the topic box and the waiting after "Start". */
export class PaperPickerComponent extends ObsidianComponent {
  readonly el: HTMLDivElement;
  private readonly kit: DesignKit;
  private readonly store: ComposerStore;
  private readonly actions: ComposerActions;
  private readonly getLocale: () => GrindLocale;
  private readonly isLocked: () => boolean;
  private readonly importCourse: ((file: File) => Promise<void>) | undefined;
  private isLoaded = false;

  private readonly cards = new Map<string, PaperCard>();
  private list: HTMLUListElement | undefined;
  private folder: { beside: readonly File[]; skipped: number } | undefined;
  private folderNote: HTMLParagraphElement | undefined;
  private missingNote: HTMLParagraphElement | undefined;
  private muchNote: HTMLParagraphElement | undefined;
  private seen = 0;
  /** Batches of files the host is still reading; while there are any, starting waits. */
  private pending = 0;

  private readonly row: HTMLDivElement;
  private readonly fileInput: HTMLInputElement;
  private readonly putButton: HTMLButtonElement;
  private readonly putText: HTMLSpanElement;
  private putIcon: SVGSVGElement | undefined;
  private putIconName = '';
  private readonly obsidianButton: HTMLButtonElement;
  private readonly obsidianLabel: HTMLSpanElement;
  private readonly webButton: HTMLButtonElement;
  private readonly webLabel: HTMLSpanElement;
  private readonly hint: HTMLElement;
  private readonly courseInput: HTMLInputElement;
  private readonly importButton: HTMLButtonElement;
  private readonly importLabel: HTMLSpanElement;

  private materials: MaterialsSearchComponent | undefined;
  private web: WebPanel | undefined;
  private webOpen = false;
  private topicTimer: number | undefined;
  private vault: VaultPanel | undefined;
  private vaultOpen = false;
  private options: readonly ComposerVaultNoteOption[] = [];
  private readonly picked = new Set<string>();
  private listing = false;
  private listFailed = false;
  private noneAdded = false;
  /** Up one every time the panel opens or closes, so a listing that comes back late is dropped. */
  private turn = 0;

  constructor(parentEl: HTMLElement, options: PaperPickerOptions) {
    super();
    this.kit = options.kit;
    this.store = options.store;
    this.actions = options.actions;
    this.getLocale = options.getLocale;
    this.isLocked = options.isLocked;
    this.importCourse = options.onImportCourse;
    this.el = parentEl.appendChild(createDiv({ className: 'dt2-papers' }, parentEl.ownerDocument));
    const doc = this.el.ownerDocument;

    this.row = createDiv({ className: 'dt2-papers-put' }, doc);
    this.fileInput = createEl('input', { attrs: { type: 'file', hidden: '', multiple: '', accept: ACCEPT, 'data-dt2-file': '' } }, doc);
    this.putButton = createEl('button', { className: 'dt2-btn dt2-btn-quiet', attrs: { type: 'button', 'data-dt2-action': 'put-papers' } }, doc);
    this.putText = createSpan({}, doc);
    this.putButton.appendChild(this.putText);
    this.obsidianButton = createEl('button', { className: 'dt2-btn dt2-btn-quiet', attrs: { type: 'button', 'data-dt2-action': 'obsidian-open-home' } }, doc);
    this.obsidianLabel = createSpan({}, doc);
    this.obsidianButton.append(this.kit.createIcon(doc, 'note', 16), this.obsidianLabel);
    this.webButton = createEl('button', { className: 'dt2-btn dt2-btn-quiet', attrs: { type: 'button', 'data-dt2-action': 'web-open' } }, doc);
    this.webLabel = createSpan({}, doc);
    this.webButton.append(this.kit.createIcon(doc, 'globe', 18), this.webLabel);
    this.hint = createEl('small', {}, doc);
    this.courseInput = createEl('input', { attrs: { type: 'file', hidden: '', accept: '.json,application/json', 'data-dt2-file': 'course' } }, doc);
    this.importButton = createEl('button', { className: 'dt2-btn dt2-btn-quiet', attrs: { type: 'button', 'data-dt2-action': 'take-course' } }, doc);
    this.importLabel = createSpan({}, doc);
    this.importButton.append(this.kit.createIcon(doc, 'file', 18), this.importLabel);
    this.row.append(this.fileInput, this.putButton, this.hint);
    this.el.appendChild(this.row);
  }

  /** Files were handed to the host and it has not answered for them yet. */
  get working(): boolean {
    return this.pending > 0;
  }

  override onload(): void {
    super.onload();
    this.isLoaded = true;
    this.register(this.store.subscribe(() => this.render()));
    this.registerDomEvent(this.el, 'click', (event) => this.onClick(event));
    this.registerDomEvent(this.el, 'change', (event) => this.onChange(event));
    this.registerDomEvent(this.el, 'keydown', (event) => {
      const field = elementOf(event)?.closest<HTMLInputElement>('.dt2-toc-pages > input');
      if (field && event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        field.blur();
      }
    });
    this.render();
  }

  override onunload(): void {
    // What the host drew in the panels is taken away first, and whatever is in flight stops at its next look
    this.closeWeb();
    this.closeVault();
    this.turn += 1;
    this.clearFolder();
    this.isLoaded = false;
    this.el.remove();
    super.onunload();
  }

  /** Draws the tray as it stands. Only what changed is touched, so nothing on it loses its place. */
  render(): void {
    if (!this.isLoaded) return;
    const locale = this.getLocale();
    const copy = composerText(locale);
    const snapshot = this.store.getSnapshot();
    const { books } = snapshot;
    const exams = examsIn(books);
    const articles = articlesIn(books);
    const lax: Lax = exams.length > 0 ? 'exam' : articles.length > 0 ? 'article' : undefined;
    const ctx: CardContext = { copy, locale, lax, lastExam: exams.at(-1)?.id, lastArticle: articles.at(-1)?.id };
    this.drawCards(books, ctx);
    this.drawMuch(books, copy);
    const missing = !lax && books.length > 1 ? booksIn(books).filter(book => !leftOut(book) && pagesIn(book) === 0) : [];
    this.missingNote = this.line(this.missingNote, !!missing.length, 'dt2-papers-note', copy.books.unpicked(missing.map(book => shortName(book.name, 16))), 'status');
    if (this.missingNote) this.missingNote.dataset.dt2Unpicked = String(missing.length);
    const { beside = [], skipped = 0 } = this.folder ?? {};
    this.folderNote = this.line(this.folderNote, !!(beside.length || skipped), 'dt2-papers-note', skipped ? copy.books.skipped(skipped) : '', 'status');
    if (this.folderNote && beside.length) {
      this.folderNote.append(' ' + copy.books.beside(beside.length) + ' ', createEl('button', {
        className: 'dt2-btn-link', text: copy.books.takeBeside(beside.length),
        attrs: { type: 'button', 'data-dt2-action': 'take-beside' },
      }, this.el.ownerDocument));
    }
    this.drawRow(snapshot, copy);
    this.drawWeb();
    this.drawVault(copy);
    const materials = this.drawMaterials(snapshot, locale);
    lineUp(this.el, [this.list, this.muchNote, this.missingNote, this.folderNote, this.row, materials, this.web?.wrap, this.vault?.wrap]);
  }

  private drawMaterials({ draft }: ComposerSnapshot, locale: GrindLocale): HTMLElement | undefined {
    if (draft.kind !== 'review') {
      this.materials?.el.remove();
      return undefined;
    }
    this.materials ??= this.addChild(new MaterialsSearchComponent(this.el, {
      service: this.actions.materials, kit: this.kit, topic: draft.topic, locale,
      slotsLeft: () => Math.max(0, MAX_BOOKS - this.store.getSnapshot().books.length),
      has: url => this.store.getSnapshot().books.some(book => book.status !== 'failed' && book.materialUrl === url),
      onImporting: busy => this.setPending(this.pending + (busy ? 1 : -1)),
      onAdopt: async (result, words) => {
        const { book, role, url } = result;
        const item = await this.actions.onAdoptMaterial?.(result) ?? {
          id: book.id, name: book.name, pages: book.pages, kind: book.kind, shift: book.shift,
          status: unreadYet(book) ? 'scan' as const : 'ready' as const,
        };
        if (!this.isLoaded) return;
        this.store.addBooks([{ ...item, materialUrl: url, ...(role ? { role } : {}) }]);
        if (!this.store.getSnapshot().draft.topic.trim()) this.store.setTopic(words);
      },
    }));
    this.materials.update(draft.topic, locale, this.isLocked());
    return this.materials.el;
  }

  clearMaterials(): void {
    if (this.materials) this.removeChild(this.materials);
    this.materials = undefined;
  }

  clearFolder(): void {
    this.folder = undefined;
  }

  async dropFolders(entries: readonly FileSystemEntry[]): Promise<void> {
    this.setPending(this.pending + 1);
    try {
      const found = await walkFolders(entries);
      if (this.isLoaded) await this.attachFolderFiles(found);
    } finally {
      this.setPending(this.pending - 1);
    }
  }

  private async attachFolderFiles(found: readonly Found[]): Promise<void> {
    const { docs, photos, beside, skipped } = sortFolder(found);
    this.folder = { beside, skipped };
    this.render();
    await this.attachFiles(docs.map(({ file }) => file));
    for (const album of photos) {
      if (!this.isLoaded) return;
      await this.attachFiles(album.files);
    }
  }

  /** Local files, chosen or dropped. Each comes back as a book on the tray. */
  async attachFiles(files: readonly File[]): Promise<void> {
    const read = this.actions.onAttachFiles?.bind(this.actions);
    if (files.length === 0 || !read) return;
    this.setPending(this.pending + 1);
    let items: readonly ComposerBookItem[];
    try {
      items = await read(files);
    } catch {
      // Nothing came back: each file is shown as one that could not be read
      const at = Date.now();
      items = files.map((file, index) => ({ id: `unread-${at}-${index}`, name: file.name, kind: kindOf(file), status: 'failed' as const }));
    }
    this.setPending(this.pending - 1);
    if (this.isLoaded) this.store.addBooks(items);
  }

  private async recognizeScan(bookId: string): Promise<void> {
    const recognize = this.actions.onRecognizeScan?.bind(this.actions);
    if (!recognize || this.isLocked()) return;
    const book = this.store.getSnapshot().books.find((one) => one.id === bookId);
    if (!book || book.status !== 'scan' || phaseOf(book) === 'scanning') return;
    this.store.updateBook({ ...book, progress: 0.05, error: undefined });
    try {
      const updated = await recognize(book);
      if (!this.isLoaded) return;
      const current = this.store.getSnapshot().books.find((one) => one.id === bookId);
      if (current) {
        const next = updated ?? { ...book, progress: undefined };
        this.store.updateBook(book.materialUrl
          ? { ...next, materialUrl: book.materialUrl, ...(book.role === 'exam' ? { role: 'exam' } : {}) }
          : next);
      }
    } catch (error) {
      if (!this.isLoaded) return;
      const current = this.store.getSnapshot().books.find((one) => one.id === bookId);
      if (current) this.store.updateBook({ ...book, progress: undefined, error: error instanceof Error ? error.message : String(error) });
    }
  }

  /** Files dropped on the composer: a `.json` is a course someone shared, the rest is material. */
  async dropFiles(files: readonly File[]): Promise<void> {
    const course = this.importCourse ? files.find(isCourseFile) : undefined;
    if (course) await this.importCourse?.(course);
    else if (files.some(file => file.webkitRelativePath)) await this.attachFolderFiles(chosenFolder(files));
    else await this.attachFiles(files);
  }

  /* ---------------------------------------------------------------------------------------- the cards */

  private drawCards(books: readonly ComposerBookItem[], ctx: CardContext): void {
    if (books.length === 0) {
      this.list?.remove();
      this.list = undefined;
      this.cards.clear();
      this.seen = 0;
      return;
    }
    const list = this.list ?? createEl('ul', {}, this.el.ownerDocument);
    this.list = list;
    const gone = new Set(this.cards.keys());
    let cursor: HTMLElement | undefined;
    for (const book of books) {
      gone.delete(book.id);
      let card = this.cards.get(book.id);
      if (!card) {
        card = new PaperCard(this.el.ownerDocument, this.kit, book.id);
        this.cards.set(book.id, card);
      }
      card.update(book, ctx);
      const el = card.el;
      if (cursor ? cursor.nextElementSibling !== el : list.firstElementChild !== el) {
        if (cursor) cursor.after(el);
        else list.prepend(el);
      }
      cursor = el;
    }
    for (const id of gone) {
      this.cards.get(id)?.el.remove();
      this.cards.delete(id);
    }
    // Dropped in while this part was off screen: once it is down, make sure it can be seen
    if (books.length > this.seen) this.reveal(list.lastElementChild);
    this.seen = books.length;
  }

  /** So much chosen that a course could not go into detail. */
  private drawMuch(books: readonly ComposerBookItem[], copy: ComposerCopy): void {
    const total = books.reduce((sum, book) => sum + pagesIn(book), 0);
    if (total > MUCH) {
      const note = this.muchNote ?? createEl('p', { className: 'dt2-papers-note', attrs: { role: 'status' } }, this.el.ownerDocument);
      this.muchNote = note;
      note.textContent = copy.books.much(total);
    } else {
      this.muchNote?.remove();
      this.muchNote = undefined;
    }
  }

  /* ------------------------------------------------------------------------------------ the action row */

  private drawRow(snapshot: ComposerSnapshot, copy: ComposerCopy): void {
    const { books, missing, tray } = snapshot;
    // `paper` it is, and there is still no paper: putting one in is what matters most
    const want = missing && tray !== 'wait';
    const reads = this.actions.onAttachFiles !== undefined;
    const noteful = this.actions.onPickVaultNotes !== undefined && this.actions.onAttachVaultNote !== undefined;
    const web = this.actions.onOpenWebCourses !== undefined;
    const textbooks = this.actions.onOpenTextbooks !== undefined;
    // "Import a course" only while the tray is empty: once there is material, the course comes from it
    const takes = tray === 'none' && this.importCourse !== undefined;

    this.putButton.className = books.length > 0 ? 'dt2-btn dt2-btn-quiet' : want ? 'dt2-btn dt2-btn-accent' : 'dt2-btn dt2-btn-tint';
    this.putButton.disabled = this.pending > 0;
    this.putText.textContent = want ? copy.books.putPaper : copy.books.put;
    this.setPutIcon(want ? 'file' : 'book');
    this.hint.textContent = want && books.length > 0 ? copy.books.article.which : books.length > 0 ? copy.books.stay : copy.books.putHint;

    this.obsidianButton.setAttribute('aria-expanded', String(this.vaultOpen));
    this.obsidianLabel.textContent = copy.obsidian.open;
    this.webButton.setAttribute('aria-expanded', String(this.webOpen));
    this.webLabel.textContent = web && textbooks ? copy.both.open : textbooks ? copy.textbook.open : copy.web.open;

    this.importButton.disabled = this.isLocked();
    this.importButton.title = copy.take.takeHint;
    this.importLabel.textContent = copy.take.take;

    if (!reads) {
      this.putButton.remove();
      this.fileInput.remove();
    }
    if (!noteful) this.obsidianButton.remove();
    if (!web && !textbooks) this.webButton.remove();
    if (!takes) {
      this.importButton.remove();
      this.courseInput.remove();
    }
    lineUp(this.row, [
      reads ? this.fileInput : undefined,
      reads ? this.putButton : undefined,
      noteful ? this.obsidianButton : undefined,
      web || textbooks ? this.webButton : undefined,
      this.hint,
      takes ? this.courseInput : undefined,
      takes ? this.importButton : undefined,
    ]);
  }

  private setPutIcon(name: 'file' | 'book'): void {
    if (name === this.putIconName) return;
    this.putIcon?.remove();
    this.putIconName = name;
    this.putIcon = this.kit.createIcon(this.el.ownerDocument, name, 18);
    this.putButton.prepend(this.putIcon);
  }

  /* ---------------------------------------------------------------------------- courses and textbooks */

  private toggleWeb(): void {
    this.webOpen = !this.webOpen;
    this.render();
  }

  private drawWeb(): void {
    const open = this.actions.onOpenWebCourses?.bind(this.actions);
    const recommend = this.actions.onOpenTextbooks?.bind(this.actions);
    if (!this.webOpen) {
      this.closeWeb();
      return;
    }
    if (!this.web) {
      const doc = this.el.ownerDocument;
      const wrap = createDiv({ className: 'dt2-web', attrs: { 'data-open': 'true' } }, doc);
      const panel = createDiv({ className: 'dt2-web-panel', attrs: { 'data-dt2-web': '' } }, doc);
      wrap.appendChild(panel);
      this.web = { wrap, panel, web: undefined, textbooks: undefined, topic: '' };
      // With two of them each gets a section of its own; with one it has the whole panel
      if (open) {
        const host = createEl('section', {}, doc);
        panel.appendChild(host);
        this.web.web = { host, dispose: open(host, (book) => this.adopt(book)) || undefined };
      }
      if (recommend) {
        const host = createEl('section', {}, doc);
        panel.appendChild(host);
        this.web.textbooks = { host, dispose: undefined };
        this.offerTextbooks(this.web, recommend);
      }
      return;
    }
    // The learner kept typing: the textbooks follow what they wrote, once they pause
    const panel = this.web;
    if (!panel.textbooks || !recommend) return;
    const topic = this.store.getSnapshot().draft.topic.trim();
    if (topic === panel.topic) return;
    this.clearTopicTimer();
    this.topicTimer = window.setTimeout(() => {
      this.topicTimer = undefined;
      if (!this.isLoaded || this.web !== panel || !recommend) return;
      panel.textbooks?.dispose?.();
      panel.textbooks?.host.replaceChildren();
      this.offerTextbooks(panel, recommend);
    }, TOPIC_WAIT);
  }

  private offerTextbooks(panel: WebPanel, recommend: NonNullable<ComposerActions['onOpenTextbooks']>): void {
    const hosted = panel.textbooks;
    if (!hosted) return;
    panel.topic = this.store.getSnapshot().draft.topic.trim();
    hosted.dispose = recommend(hosted.host, panel.topic, (book) => this.adopt(book)) || undefined;
  }

  private clearTopicTimer(): void {
    if (this.topicTimer === undefined) return;
    window.clearTimeout(this.topicTimer);
    this.topicTimer = undefined;
  }

  private closeWeb(): void {
    this.clearTopicTimer();
    const panel = this.web;
    this.web = undefined;
    panel?.web?.dispose?.();
    panel?.textbooks?.dispose?.();
    panel?.wrap.remove();
  }

  /** A course or a textbook from the panel goes onto the tray like any other book, and the panel folds. */
  private adopt(book: ComposerBookItem): void {
    if (!this.isLoaded) return;
    this.store.addBooks([book]);
    this.webOpen = false;
    this.closeWeb();
    this.render();
  }

  /* --------------------------------------------------------------------------------------- vault notes */

  private async toggleVault(): Promise<void> {
    this.vaultOpen = !this.vaultOpen;
    const turn = ++this.turn;
    if (!this.vaultOpen) {
      this.render();
      return;
    }
    this.picked.clear();
    this.options = [];
    this.listing = true;
    this.listFailed = false;
    this.noneAdded = false;
    this.render();
    const list = this.actions.onPickVaultNotes?.bind(this.actions);
    if (!list) return;
    try {
      const options = await list();
      if (this.isLoaded && turn === this.turn) this.options = options ?? [];
    } catch {
      if (this.isLoaded && turn === this.turn) this.listFailed = true;
    } finally {
      if (this.isLoaded && turn === this.turn) {
        this.listing = false;
        this.render();
      }
    }
  }

  private drawVault(copy: ComposerCopy): void {
    if (!this.vaultOpen) {
      this.closeVault();
      return;
    }
    const panel = this.vault ?? this.openVault(copy);
    const doc = this.el.ownerDocument;
    const known = new Set(this.options.map((option) => option.path));
    for (const path of [...this.picked]) if (!known.has(path)) this.picked.delete(path);

    const shape = this.options.map((option) => `${option.path}|${option.kind}|${option.title}|${option.isActive ? 1 : 0}`).join('\n');
    if (panel.list && shape !== panel.shape) {
      panel.list.remove();
      panel.list = undefined;
    }
    panel.shape = shape;
    if (!panel.list && this.options.length > 0) {
      const list = createDiv({ className: 'dt2-obsidian-list' }, doc);
      const entries = createEl('ul', { className: 'dt2-obsidian-entries' }, doc);
      for (const option of this.options) entries.appendChild(this.entry(option, copy));
      list.appendChild(entries);
      panel.list = list;
    }
    panel.loading = this.line(panel.loading, this.listing, 'dt2-muted dt2-obsidian-loading', copy.obsidian.loading, 'status');
    // Listing went wrong, or nothing came back when the notes were handed over
    panel.error = this.line(panel.error, this.listFailed || this.noneAdded, 'dt2-error', this.listFailed ? copy.obsidian.listFailed : copy.obsidian.none, 'alert');
    panel.empty = this.line(panel.empty, !this.listing && !this.listFailed && this.options.length === 0, 'dt2-muted dt2-obsidian-empty', copy.obsidian.empty);

    panel.foot.textContent = copy.obsidian.importPicked(this.picked.size);
    panel.foot.disabled = this.picked.size === 0 || this.pending > 0 || this.isLocked();
    lineUp(panel.panel, [panel.title, panel.keep, panel.loading, panel.error, panel.empty, panel.list, panel.footRow]);
  }

  /** A paragraph under the title: made when `on`, taken away when not. */
  private line(line: HTMLParagraphElement | undefined, on: boolean, className: string, text: string, role?: 'status' | 'alert'): HTMLParagraphElement | undefined {
    if (!on) {
      line?.remove();
      return undefined;
    }
    const kept = line ?? createEl('p', { className }, this.el.ownerDocument);
    kept.className = className;
    kept.textContent = text;
    if (role) kept.setAttribute('role', role);
    else kept.removeAttribute('role');
    return kept;
  }

  private openVault(copy: ComposerCopy): VaultPanel {
    const doc = this.el.ownerDocument;
    const wrap = createDiv({ className: 'dt2-obsidian-put', attrs: { 'data-open': 'true' } }, doc);
    const panel = createDiv({ className: 'dt2-obsidian', attrs: { 'data-dt2-obsidian': '' } }, doc);
    const title = createEl('h3', { className: 'dt2-obsidian-title' }, doc);
    title.append(this.kit.createIcon(doc, 'note', 16), createSpan({ text: copy.obsidian.title }, doc));
    const keep = createEl('p', { className: 'dt2-muted dt2-obsidian-keep', text: copy.obsidian.keep }, doc);
    const footRow = createDiv({ className: 'dt2-obsidian-row dt2-obsidian-foot' }, doc);
    const foot = createEl('button', { className: 'dt2-btn dt2-btn-accent', attrs: { type: 'button', 'data-dt2-action': 'obsidian-import-picked' } }, doc);
    footRow.appendChild(foot);
    panel.append(title, keep, footRow);
    wrap.appendChild(panel);
    const state: VaultPanel = { wrap, panel, title, keep, foot, footRow, list: undefined, shape: '', loading: undefined, error: undefined, empty: undefined };
    this.vault = state;
    return state;
  }

  /** A note is ticked, several at once; a folder goes in whole, so it is a button. */
  private entry(option: ComposerVaultNoteOption, copy: ComposerCopy): HTMLLIElement {
    const doc = this.el.ownerDocument;
    const li = createEl('li', {}, doc);
    const label = createSpan({ text: option.title, title: option.path }, doc);
    if (option.kind === 'folder') {
      const button = createEl('button', { className: 'dt2-obsidian-entry', attrs: { type: 'button', 'data-dt2-action': 'obsidian-folder', 'data-dt2-path': option.path, title: copy.obsidian.importFolder } }, doc);
      button.append(this.kit.createIcon(doc, 'folder', 16), label, createEl('small', { text: copy.obsidian.folderHint }, doc));
      li.appendChild(button);
      return li;
    }
    const row = createEl('label', { className: 'dt2-obsidian-entry', attrs: { 'data-dt2-note': option.title, 'data-dt2-path': option.path } }, doc);
    const box = createEl('input', { attrs: { type: 'checkbox' } }, doc);
    box.checked = this.picked.has(option.path);
    row.append(box, this.kit.createIcon(doc, 'note', 16), label);
    if (option.isActive) row.appendChild(createEl('small', { text: copy.obsidian.active }, doc));
    li.appendChild(row);
    return li;
  }

  private async importPicked(): Promise<void> {
    const attach = this.actions.onAttachVaultNote?.bind(this.actions);
    const chosen = this.options.filter((option) => option.kind === 'note' && this.picked.has(option.path));
    if (!attach || chosen.length === 0 || this.pending > 0) return;
    this.setPending(this.pending + 1);
    const books: ComposerBookItem[] = [];
    // One by one: a note that does not come back does not keep the others off the tray
    for (const option of chosen) {
      try {
        const book = await attach(option);
        if (book) books.push(book);
      } catch {
        // Left out
      }
    }
    this.setPending(this.pending - 1);
    if (!this.isLoaded) return;
    this.settleVault(books);
  }

  private async attachFolder(option: ComposerVaultNoteOption): Promise<void> {
    const attach = this.actions.onAttachVaultNote?.bind(this.actions);
    if (!attach || this.pending > 0) return;
    this.setPending(this.pending + 1);
    let book: ComposerBookItem | null = null;
    try {
      book = await attach(option);
    } catch {
      // Nothing came of it
    }
    this.setPending(this.pending - 1);
    if (!this.isLoaded) return;
    this.settleVault(book ? [book] : []);
  }

  /** What came back goes on the tray and the panel folds; when nothing did, the panel stays and says so. */
  private settleVault(books: readonly ComposerBookItem[]): void {
    this.noneAdded = books.length === 0;
    if (books.length > 0) {
      this.store.addBooks(books);
      this.vaultOpen = false;
      this.turn += 1;
    }
    this.render();
  }

  private closeVault(): void {
    this.vault?.wrap.remove();
    this.vault = undefined;
    this.options = [];
    this.picked.clear();
    this.listing = false;
    this.listFailed = false;
    this.noneAdded = false;
  }

  /* ----------------------------------------------------------------------------------------- plumbing */

  private setPending(count: number): void {
    this.pending = count;
    if (this.isLoaded) this.store.setPending(count);
  }

  private reveal(target: Element | null): void {
    const el = target as HTMLElement | null;
    if (!el || typeof el.scrollIntoView !== 'function') return;
    try {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch {
      // Somewhere that cannot scroll: nothing to bring into view
    }
  }

  private cardOf(target: Element | null | undefined): PaperCard | undefined {
    const li = target?.closest('li.dt2-paper');
    if (!li) return undefined;
    for (const card of this.cards.values()) if (card.el === li) return card;
    return undefined;
  }

  private onClick(event: MouseEvent): void {
    const target = elementOf(event);
    if (!target) return;
    const card = this.cardOf(target);
    const pressed = target.closest('[data-dt2-action]')?.getAttribute('data-dt2-action');
    // What this one is: the learner decides
    const as = target.closest('[data-dt2-role]')?.getAttribute('data-dt2-role');
    if (card && as) {
      const book = this.store.getSnapshot().books.find((one) => one.id === card.id);
      const one = book ? rolesOf(book.kind).find((role) => role === as) : undefined;
      if (one) this.store.setRole(card.id, one);
      return;
    }
    // Folds or unfolds the sections of a chapter
    if (card && target.closest('.dt2-toc-more')) {
      const key = card.tocView?.keyOf(target.closest('.dt2-toc-line')?.firstElementChild ?? null);
      if (key !== undefined) card.tocView?.toggle(key);
      this.render();
      return;
    }
    switch (pressed) {
      case 'take-beside': {
        if (!this.folder?.beside.length) return;
        const { beside, skipped } = this.folder;
        this.folder = { beside: [], skipped };
        void this.attachFiles(beside);
        return;
      }
      case 'put-papers':
        this.fileInput.click();
        return;
      case 'obsidian-open-home':
        void this.toggleVault();
        return;
      case 'web-open':
        this.toggleWeb();
        return;
      case 'take-course':
        this.courseInput.click();
        return;
      case 'read-scan':
        if (card) void this.recognizeScan(card.id);
        return;
      case 'drop-paper':
        if (card) {
          this.store.removeBook(card.id);
          this.actions.onRemoveBook?.(card.id);
        }
        return;
      case 'add-span':
      case 'drop-span':
      case 'toggle-pages': {
        const book = this.store.getSnapshot().books.find(one => one.id === card?.id);
        if (!book) return;
        if (pressed === 'toggle-pages' && book.byPage) {
          this.store.updateBook({ ...book, byPage: false });
          return;
        }
        const ranges = editRange(book, target);
        if (ranges) this.store.setRanges(book, ranges);
        return;
      }
      case 'tick-all': {
        const toc = card ? this.store.getSnapshot().books.find((one) => one.id === card.id)?.toc : undefined;
        if (card && toc) this.store.tickAll(card.id, nothingTicked(toc));
        return;
      }
      case 'obsidian-folder': {
        const path = target.closest('[data-dt2-path]')?.getAttribute('data-dt2-path');
        const option = this.options.find((one) => one.path === path && one.kind === 'folder');
        if (option) void this.attachFolder(option);
        return;
      }
      case 'obsidian-import-picked':
        void this.importPicked();
        return;
      default:
    }
  }

  private onChange(event: Event): void {
    const target = elementOf(event) as HTMLInputElement | null;
    if (!target) return;
    if (target === this.fileInput) {
      const files = [...(target.files ?? [])];
      target.value = '';
      if (files.some(file => file.webkitRelativePath)) void this.attachFolderFiles(chosenFolder(files));
      else void this.attachFiles(files);
      return;
    }
    if (target === this.courseInput) {
      const [file] = [...(target.files ?? [])];
      target.value = '';
      if (file && this.importCourse) void this.importCourse(file);
      return;
    }
    if (target.matches('.dt2-toc-pages > input[type="number"]')) {
      const id = this.cardOf(target)?.id;
      const book = this.store.getSnapshot().books.find((one) => one.id === id);
      if (!book?.pages || (book.toc?.length && !book.byPage)) return;
      const spans = editRange(book, target);
      if (spans) this.store.setRanges(book, spans);
      return;
    }
    // Notes ticked in the vault panel
    const path = target.getAttribute('data-dt2-path') ?? target.closest('[data-dt2-path]')?.getAttribute('data-dt2-path');
    if (target.type === 'checkbox' && path && target.closest('.dt2-obsidian-entry')) {
      if (target.checked) this.picked.add(path);
      else this.picked.delete(path);
      this.render();
      return;
    }
    // A chapter or a section ticked
    const row = target.closest('.dt2-toc-row');
    const card = this.cardOf(row);
    const key = card?.tocView?.keyOf(row ?? null);
    if (card && key !== undefined) this.store.tick(card.id, key);
  }
}
