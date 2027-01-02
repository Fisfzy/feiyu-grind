/**
 * What sits on the tray and whether a course can start from it.
 *
 * - `none`: nothing brought. `wait`: something is still being read. `scan`: a scan whose words are not
 *   recognised yet. `pick`: a textbook with no chapters ticked. `ready`: a course can start.
 * - With material the learner may leave the topic empty and learn from the material as it stands.
 * - Dropping in past exams usually means exam preparation, a paper usually means reading it: the kind
 *   follows. Once the learner picks a kind themselves it is never changed for them.
 */
import type { CourseKind } from '../../contracts/controller';
import type { GrindLocale } from '../../contracts/settings';
import { countPages, MAX_SPANS, mergeSpans, shortName } from '../../core/model/book/types';
import type { GrindPrefill } from '../home/intake';
import { composerText } from './text';
import type { ComposerBookItem, ComposerBookRole, ComposerPageSpan, ComposerTicked, ComposerTocNode } from './types';

export type ComposerTrayState = 'none' | 'wait' | 'scan' | 'pick' | 'ready';

/** Selecting more sheets than this gets a note: a course cannot go into detail over so much. */
export const MUCH = 120;
/** A table of contents no longer than this opens all the way at once. */
export const SHORT_TOC = 14;
/** The topic box takes at most this many characters. */
export const TOPIC_MAX = 300;

export const roleOf = (book: Pick<ComposerBookItem, 'role'>): ComposerBookRole => book.role ?? 'book';

/** The host knows what is in it: it has been read, and reading it did not fail. */
const isKnown = (book: Pick<ComposerBookItem, 'status'>): boolean => book.status === 'scan' || book.status === 'ready';

const inRole = (books: readonly ComposerBookItem[], role: ComposerBookRole): ComposerBookItem[] =>
  books.filter((book) => roleOf(book) === role && isKnown(book));
export const examsIn = (books: readonly ComposerBookItem[]): ComposerBookItem[] => inRole(books, 'exam');
export const articlesIn = (books: readonly ComposerBookItem[]): ComposerBookItem[] => inRole(books, 'article');
export const booksIn = (books: readonly ComposerBookItem[]): ComposerBookItem[] => inRole(books, 'book');

/* ------------------------------------------------------------- ticking the contents */

const isLeaf = (node: ComposerTocNode): boolean => (node.children?.length ?? 0) === 0;
const joinKey = (prefix: string, at: number): string => (prefix ? `${prefix}.${at}` : String(at));

/** Where a node sits: the dotted path of its positions, such as `0`, `0.2` or `1.0.3`. */
export function nodeAt(toc: readonly ComposerTocNode[], key: string): ComposerTocNode | undefined {
  let node: ComposerTocNode | undefined;
  let level: readonly ComposerTocNode[] = toc;
  for (const part of key.split('.')) {
    const at = Number(part);
    if (!Number.isInteger(at) || at < 0) return undefined;
    node = level[at];
    if (node === undefined) return undefined;
    level = node.children ?? [];
  }
  return node;
}

function collectLeaves(node: ComposerTocNode, prefix: string, out: string[]): void {
  if (isLeaf(node)) {
    out.push(prefix);
    return;
  }
  node.children?.forEach((child, at) => collectLeaves(child, joinKey(prefix, at), out));
}
/** Every node that can be ticked on its own: the ones without sections of their own. */
export const leafKeys = (toc: readonly ComposerTocNode[]): string[] => {
  const out: string[] = [];
  toc.forEach((node, at) => collectLeaves(node, String(at), out));
  return out;
};
/** The leaves under one node, including itself when it is a leaf. */
export const leafKeysUnder = (toc: readonly ComposerTocNode[], key: string): string[] => {
  const node = nodeAt(toc, key);
  const out: string[] = [];
  if (node) collectLeaves(node, key, out);
  return out;
};

function settle(node: ComposerTocNode): { readonly node: ComposerTocNode; readonly ticked: ComposerTicked } {
  if (isLeaf(node)) {
    const ticked: ComposerTicked = node.ticked === 'all' ? 'all' : 'none';
    return { node: ticked === node.ticked ? node : { ...node, ticked }, ticked };
  }
  const settled = (node.children ?? []).map(settle);
  const full = settled.filter((one) => one.ticked === 'all').length;
  const ticked: ComposerTicked = full === settled.length ? 'all' : full > 0 || settled.some((one) => one.ticked === 'some') ? 'some' : 'none';
  return { node: ticked === node.ticked && settled.every((one, at) => one.node === node.children?.[at]) ? node : { ...node, ticked, children: settled.map((one) => one.node) }, ticked };
}
/** Leaves count as ticked or not; every branch above them follows from what is under it. */
export const reconcileToc = (toc: readonly ComposerTocNode[]): ComposerTocNode[] => toc.map((node) => settle(node).node);

function setLeaves(toc: readonly ComposerTocNode[], keys: ReadonlySet<string>, on: boolean): ComposerTocNode[] {
  const walk = (nodes: readonly ComposerTocNode[], prefix: string): ComposerTocNode[] =>
    nodes.map((node, at) => {
      const path = joinKey(prefix, at);
      if (isLeaf(node)) return keys.has(path) ? { ...node, ticked: on ? 'all' : 'none' } : node;
      return { ...node, children: walk(node.children ?? [], path) };
    });
  return reconcileToc(walk(toc, ''));
}
/** Clicking a chapter or a section: not full yet makes it full, full makes it empty. */
export function toggledToc(toc: readonly ComposerTocNode[], key: string): ComposerTocNode[] | undefined {
  const node = nodeAt(toc, key);
  if (!node) return undefined;
  const leaves = leafKeysUnder(toc, key);
  const full = leaves.every((leaf) => nodeAt(toc, leaf)?.ticked === 'all');
  return setLeaves(toc, new Set(leaves), !full);
}
export const tickedToc = (toc: readonly ComposerTocNode[], on: boolean): ComposerTocNode[] => setLeaves(toc, new Set(leafKeys(toc)), on);

function spansUnder(node: ComposerTocNode): ComposerPageSpan[] {
  if (node.ticked === 'none') return [];
  // A whole chapter counts from its first sheet, so the few lines that introduce it are in too
  if (node.ticked === 'all' || isLeaf(node)) return [[Math.min(node.from, node.to), Math.max(node.from, node.to)]];
  return node.children?.flatMap(spansUnder) ?? [];
}
/** The sheets the ticked chapters cover, neighbouring ones joined. */
export const pickedSpans = (toc: readonly ComposerTocNode[]): ComposerPageSpan[] => mergeSpans(toc.flatMap(spansUnder));

type RangeSource = Pick<ComposerBookItem, 'ranges' | 'selectedPages' | 'pages' | 'shift'>;

export function rangesOf(book: RangeSource): ComposerPageSpan[] {
  if (book.ranges?.length) return [...book.ranges];
  if (book.selectedPages?.length) return [...book.selectedPages];
  return book.pages ? [[1 + (book.shift ?? 0), book.pages]] : [];
}

export function nextSpan(book: RangeSource): number | undefined {
  const spans = rangesOf(book);
  if (!book.pages || spans.length > MAX_SPANS) return undefined;
  const sorted = mergeSpans(spans);
  const after = (sorted.at(-1)?.[1] ?? 0) + 1;
  if (after <= book.pages) return after;
  let next = 1 + (book.shift ?? 0);
  for (const [from, to] of sorted) {
    if (next < from) return next;
    next = Math.max(next, to + 1);
  }
  return undefined;
}

export function selectedPagesOf(book: ComposerBookItem): ComposerPageSpan[] {
  if (!book.byPage && book.toc?.length) return pickedSpans(book.toc);
  return mergeSpans(rangesOf(book));
}
/** Exams and papers are brought whole and do not count as chosen sheets. */
export const pagesIn = (book: ComposerBookItem): number => (roleOf(book) === 'book' ? countPages(selectedPagesOf(book)) : 0);

/** Only one chapter ticked: its name. Several, or just some sections of one: nothing. */
export function onlyChapterOf(toc: readonly ComposerTocNode[]): string | undefined {
  const some = toc.filter((node) => node.ticked !== 'none');
  if (some.length !== 1 || toc.length < 2) return undefined;
  const [branch] = some;
  if (!branch) return undefined;
  const subs = (branch.children ?? []).filter((child) => child.ticked !== 'none');
  return branch.ticked === 'some' && subs.length === 1 ? subs[0]!.title : branch.title;
}

/** Ticks and the sheets they cover written back into an item handed in by the host. */
export function withSettledToc(book: ComposerBookItem): ComposerBookItem {
  if (!book.toc || book.toc.length === 0) return book;
  const toc = reconcileToc(book.toc);
  return { ...book, toc, selectedPages: book.byPage ? mergeSpans(rangesOf(book)) : pickedSpans(toc) };
}

/* ------------------------------------------------------------- can it start */

export const leftOut = (book: ComposerBookItem): boolean =>
  !!book.out && !book.byPage && roleOf(book) === 'book' && pagesIn(book) === 0;

const withReferences = (books: readonly ComposerBookItem[]): boolean => examsIn(books).length + articlesIn(books).length > 0;
export const broughtBooks = (books: readonly ComposerBookItem[]): readonly ComposerBookItem[] =>
  withReferences(books) ? books : books.filter((book) => !leftOut(book));

export function trayStateOf(books: readonly ComposerBookItem[], pending = 0): ComposerTrayState {
  const good = books.filter(({ status }) => status !== 'failed');
  if (good.length === 0 && pending === 0) return 'none';
  if (pending > 0 || good.some(({ status }) => status === 'reading')) return 'wait';
  const chosen = broughtBooks(good);
  if (chosen.some(({ status }) => status === 'scan')) return 'scan';
  if (!chosen.length || (!withReferences(good) && chosen.some((book) => pagesIn(book) === 0))) return 'pick';
  return 'ready';
}

export interface ComposerReadyInput {
  readonly kind: CourseKind;
  readonly topic: string;
  readonly books: readonly ComposerBookItem[];
  /** Files handed to the host that it has not answered for yet. */
  readonly pending?: number | undefined;
}

/** `paper` with no paper cannot start. With nothing brought a topic is needed; with material the tray must be ready. */
export function isComposerReady({ kind, topic, books, pending = 0 }: ComposerReadyInput): boolean {
  if (kind === 'paper' && articlesIn(books).length === 0) return false;
  const tray = trayStateOf(books, pending);
  return tray === 'none' ? topic.trim() !== '' : tray === 'ready';
}

/** The kind that fits what was brought, for as long as the learner has not picked one. */
export function autoKindOf(kind: CourseKind, books: readonly ComposerBookItem[]): CourseKind {
  const exams = examsIn(books).length > 0;
  const articles = articlesIn(books).length > 0;
  return exams ? 'review' : articles ? 'paper' : kind === 'paper' ? 'short' : kind;
}

function titleOf(locale: GrindLocale, books: readonly ComposerBookItem[]): string {
  const copy = composerText(locale).books;
  const [good, exams, articles] = [booksIn(books), examsIn(books), articlesIn(books)];
  const names = (items: readonly ComposerBookItem[]): string[] => items.map((book) => shortName(book.name));
  if (articles.length > 0) return copy.article.title(articles.map((book) => shortName(book.name, 120)));
  if (exams.length > 0) return copy.examTitle(names(good.length > 0 ? good : exams), exams.length, good.length > 0);
  const chapter = good.length === 1 && !good[0]?.byPage && exams.length === 0 ? onlyChapterOf(good[0]!.toc ?? []) : undefined;
  return copy.title(names(good), chapter);
}
/** What the course is called: what the learner wrote, or else the names of what was brought. */
export function goalOf(locale: GrindLocale, topic: string, books: readonly ComposerBookItem[]): string {
  const written = topic.trim();
  if (written) return written;
  if (trayStateOf(books) === 'none') return '';
  return titleOf(locale, broughtBooks(books)).slice(0, TOPIC_MAX);
}

/* ------------------------------------------------------------- the tray itself */

export interface ComposerDraft {
  readonly background?: string;
  readonly kind: CourseKind;
  /** The learner picked the kind themselves, so it is not changed for them. */
  readonly chosen: boolean;
  readonly topic: string;
}

export interface ComposerSnapshot {
  readonly draft: ComposerDraft;
  readonly books: readonly ComposerBookItem[];
  readonly tray: ComposerTrayState;
  /** `paper` it is, and there is still no paper to read. */
  readonly missing: boolean;
  readonly ready: boolean;
}

type Listener = () => void;

export class ComposerStore {
  private books: readonly ComposerBookItem[] = [];
  private draft: ComposerDraft;
  private pending = 0;
  private locale: GrindLocale;
  /** Books already read as a paper on the learner's behalf, so each is only asked for once. */
  private readonly taken = new Set<string>();
  private readonly listeners = new Set<Listener>();

  constructor(options: { readonly locale: GrindLocale; readonly kind?: CourseKind | undefined }) {
    this.locale = options.locale;
    this.draft = { kind: options.kind ?? 'short', chosen: false, topic: '' };
  }

  getSnapshot(): ComposerSnapshot {
    const missing = this.draft.kind === 'paper' && articlesIn(this.books).length === 0;
    return {
      draft: this.draft,
      books: this.books,
      tray: trayStateOf(this.books, this.pending),
      missing,
      ready: !missing && isComposerReady({ kind: this.draft.kind, topic: this.draft.topic, books: this.books, pending: this.pending }),
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setLocale(locale: GrindLocale): void {
    if (locale === this.locale) return;
    this.locale = locale;
    this.emit();
  }

  prefillTopic({ topic, background }: GrindPrefill): void {
    this.draft = { kind: 'short', chosen: false, topic, background: background.slice(0, TOPIC_MAX) };
    this.emit();
  }

  setBackground(value: string): void {
    this.draft = { ...this.draft, background: value.slice(0, TOPIC_MAX) };
    this.emit();
  }

  setTopic(topic: string): void {
    if (topic === this.draft.topic) return;
    this.draft = { ...this.draft, topic };
    this.emit();
  }

  /** The learner chose how to learn. From here on the kind is theirs. */
  chooseKind(kind: CourseKind): void {
    if (kind === this.draft.kind && this.draft.chosen) return;
    this.draft = { ...this.draft, kind, chosen: true };
    this.reconcile();
    this.emit();
  }

  /** Adds what is not on the tray yet and replaces what already is, keeping the order. */
  addBooks(items: readonly ComposerBookItem[]): void {
    const next = [...this.books];
    for (const item of items) {
      const at = next.findIndex((book) => book.id === item.id);
      const settled = withSettledToc(item);
      if (at === -1) next.push(settled);
      else next[at] = settled;
    }
    this.setBooks(next);
  }

  setBooks(items: readonly ComposerBookItem[]): void {
    this.books = items.map(withSettledToc);
    for (const id of this.taken) if (!this.books.some((book) => book.id === id)) this.taken.delete(id);
    this.reconcile();
    this.emit();
  }

  /** A progress update from the host. Ignored when that book is no longer on the tray. */
  updateBook(item: ComposerBookItem): void {
    if (!this.books.some((book) => book.id === item.id)) return;
    this.books = this.books.map((book) => (book.id === item.id ? withSettledToc(item) : book));
    this.reconcile();
    this.emit();
  }

  removeBook(id: string): void {
    if (!this.books.some((book) => book.id === id)) return;
    this.books = this.books.filter((book) => book.id !== id);
    this.taken.delete(id);
    this.reconcile();
    this.emit();
  }

  setRole(id: string, role: ComposerBookRole): void {
    const book = this.books.find((one) => one.id === id);
    if (!book || roleOf(book) === role) return;
    this.books = this.books.map((one) => (one.id === id ? { ...one, role } : one));
    this.reconcile();
    this.emit();
  }

  /** Clicking a chapter or a section. */
  tick(id: string, key: string): void {
    const book = this.books.find((one) => one.id === id);
    const toc = book?.toc ? toggledToc(book.toc, key) : undefined;
    if (!book || !toc) return;
    this.choose(book, toc);
  }

  tickAll(id: string, on: boolean): void {
    const book = this.books.find((one) => one.id === id);
    if (!book?.toc) return;
    const toc = tickedToc(book.toc, on);
    this.choose(book, toc);
  }

  private choose(book: ComposerBookItem, toc: ComposerTocNode[]): void {
    const out = !withReferences(this.books) && pickedSpans(toc).length === 0;
    this.updateBook({ ...book, toc, byPage: false, out });
  }

  setRanges(book: ComposerBookItem, ranges: readonly ComposerPageSpan[]): void {
    if (!ranges.length || ranges.length > MAX_SPANS + 1) return;
    this.updateBook({ ...book, ranges, byPage: true, selectedPages: mergeSpans(ranges) });
  }

  /** How many files the host is still reading. While there are any, starting waits. */
  setPending(count: number): void {
    const pending = Math.max(0, Math.trunc(count));
    if (pending === this.pending) return;
    this.pending = pending;
    this.emit();
  }

  /** The course started: the tray is cleared and the learner is back to an empty topic, keeping the kind. */
  resetAfterStart(): void {
    this.books = [];
    this.pending = 0;
    this.taken.clear();
    this.draft = { kind: this.draft.kind, chosen: false, topic: '' };
    this.emit();
  }

  /** Exams or a paper brought in choose the kind, unless the learner already did. */
  private reconcile(): void {
    const exams = examsIn(this.books).length > 0;
    const articles = articlesIn(this.books).length > 0;
    if (!this.draft.chosen) {
      const kind = exams ? 'review' : articles ? 'paper' : this.draft.kind === 'paper' ? 'short' : this.draft.kind;
      if (kind !== this.draft.kind) this.draft = { ...this.draft, kind };
    }
    // They said they want to read a paper and brought one the program did not recognise: that is it.
    // They changed it to something else, so it is not changed back for them.
    const missing = this.draft.kind === 'paper' && !articles;
    const one = missing && this.draft.chosen ? this.books.find((book) => roleOf(book) === 'book' && isKnown(book) && !this.taken.has(book.id)) : undefined;
    if (one) {
      this.taken.add(one.id);
      this.books = this.books.map((book) => (book.id === one.id ? { ...book, role: 'article' } : book));
    }
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }
}
