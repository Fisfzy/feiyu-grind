import { GrindError } from '../../contracts/errors';
import { chaptersOf } from '../model/book/outline';
import type { Book, BookPage, Chapter, Span } from '../model/book/types';
import { mergeSpans } from '../model/book/types';
import { artifactKeys } from './artifacts';
import { pageRangeChapters } from './outline';
import type { ArtifactStore, PdfEngine, StoredDocumentMeta } from './types';

export interface IndexBookStore {
  loadBook(bookId: string): Promise<{ readonly value: Book; readonly revision: number } | undefined>;
  saveBook(book: Book, expectedRevision: number): Promise<void>;
}

export interface PageIndexDeps {
  readonly store: ArtifactStore;
  readonly pdf: PdfEngine;
  readonly sourceFor: (bookId: string) => Promise<{ readonly bytes?: Uint8Array; readonly filePath?: string } | undefined>;
  readonly books: IndexBookStore;
}

const DEFAULT_BATCH = 20;

function pickSpans(index: NonNullable<Book['index']>, total: number): Span[] {
  return index.picks && index.picks.length > 0 ? mergeSpans(index.picks) : [[1, total]];
}

function candidatesFor(index: NonNullable<Book['index']>, total: number, batchSize: number): number[] {
  const cursor = index.through ?? index.done;
  const out: number[] = [];
  for (const [start, end] of pickSpans(index, total)) {
    for (let no = Math.max(start, cursor + 1); no <= Math.min(end, total); no += 1) {
      out.push(no);
      if (out.length >= batchSize) return out;
    }
  }
  return out;
}

function mergeChapterList(existing: readonly Chapter[], next: readonly Chapter[]): Chapter[] {
  return next.length > 0 ? [...next] : [...existing];
}

export class PageIndexRunner {
  private readonly halts = new Map<string, AbortController>();
  private disposed = false;

  constructor(private readonly deps: PageIndexDeps) {}

  async cached(bookId: string, page: number): Promise<BookPage | undefined> {
    return (await this.deps.store.readJson<BookPage>(artifactKeys.pageText(bookId, page))) ?? undefined;
  }

  pause(bookId: string): void {
    this.halts.get(bookId)?.abort();
  }

  cancel(bookId: string): void {
    this.halts.get(bookId)?.abort();
  }

  dispose(): void {
    this.disposed = true;
    for (const controller of this.halts.values()) controller.abort();
    this.halts.clear();
  }

  async setState(bookId: string, state: NonNullable<Book['index']>['state'], chosen?: readonly Span[]): Promise<Book | undefined> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const snap = await this.deps.books.loadBook(bookId);
      if (!snap) return undefined;
      const book = snap.value;
      const current = book.index ?? { done: 0, preview: 0, state };
      if (current.done >= book.pages && state === 'reading') return book;
      const index: NonNullable<Book['index']> = { ...current, state };
      if (state === 'reading' && chosen && chosen.length > 0) {
        const picks = mergeSpans(chosen)
          .filter(([from]) => from <= book.pages)
          .map(([a, b]): Span => [a, Math.min(b, book.pages)]);
        if (picks.length > 0) {
          index.picks = picks;
          index.through = Math.min(index.done, picks[picks.length - 1]![1]);
          index.state = picks[picks.length - 1]![1] <= index.done ? 'selected' : 'reading';
        }
      }
      try {
        await this.deps.books.saveBook({ ...book, index }, snap.revision);
        return { ...book, index };
      } catch (error) {
        if (!GrindError.is(error) || error.code !== 'revision_conflict' || attempt === 3) throw error;
      }
    }
    return undefined;
  }

  /** Runs index batches in the foreground until finished, paused, cancelled, or interrupted. Resumable. */
  async run(bookId: string, options: { readonly signal?: AbortSignal; readonly batchSize?: number } = {}): Promise<Book | undefined> {
    if (this.disposed) throw new GrindError('cancelled', '索引器已关闭');
    this.halts.get(bookId)?.abort();
    const halt = new AbortController();
    this.halts.set(bookId, halt);
    const signal = options.signal ? AbortSignal.any([options.signal, halt.signal]) : halt.signal;
    const batchSize = Math.max(1, Math.min(100, options.batchSize ?? DEFAULT_BATCH));

    try {
      await this.setState(bookId, 'reading');
      for (;;) {
        const snap = await this.deps.books.loadBook(bookId);
        if (!snap) return undefined;
        const book = snap.value;
        if (!book.index || book.index.state !== 'reading') return book;
        if (signal.aborted || this.disposed) return this.setState(bookId, 'paused');

        const wanted = candidatesFor(book.index, book.pages, batchSize);
        if (wanted.length === 0) {
          const current = await this.setState(bookId, book.index.picks ? 'selected' : 'ready');
          return current ? this.refreshChapters(bookId, current) : current;
        }

        const missing: number[] = [];
        for (const no of wanted) {
          if (!await this.deps.store.exists(artifactKeys.pageText(bookId, no))) missing.push(no);
        }

        let extractFailed = false;
        if (missing.length > 0) {
          const source = await this.deps.sourceFor(bookId);
          if (!source) throw new GrindError('not_found', '找不到资料对应的 PDF 原件');
          let extracted: Awaited<ReturnType<PdfEngine['extract']>>;
          try {
            extracted = await this.deps.pdf.extract(source, { pages: missing, signal });
          } catch {
            await this.advanceContiguous(bookId, wanted);
            return this.setState(bookId, signal.aborted ? 'paused' : 'stopped');
          }
          const pages = extracted.ok ? extracted.pages : (extracted.partialPages ?? []);
          for (let i = 0; i < pages.length; i += 1) {
            const no = missing[i];
            const page = pages[i];
            if (no !== undefined && page) await this.deps.store.writeJson(artifactKeys.pageText(bookId, no), page);
          }
          extractFailed = !extracted.ok;
        }

        await this.advanceContiguous(bookId, wanted);
        if (extractFailed || signal.aborted) {
          return this.setState(bookId, signal.aborted ? 'paused' : 'stopped');
        }

        const fresh = (await this.deps.books.loadBook(bookId))?.value;
        if (!fresh) return undefined;
        const idx = fresh.index;
        const finished = idx ? (idx.picks ? candidatesFor(idx, fresh.pages, 1).length === 0 : idx.done >= fresh.pages) : true;
        if (finished) {
          const doneBook = await this.setState(bookId, idx?.picks ? 'selected' : 'ready');
          return doneBook ? this.refreshChapters(bookId, doneBook) : doneBook;
        }
      }
    } finally {
      if (this.halts.get(bookId) === halt) this.halts.delete(bookId);
    }
  }

  private async advanceContiguous(bookId: string, wanted: readonly number[]): Promise<void> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const snap = await this.deps.books.loadBook(bookId);
      if (!snap || !snap.value.index) return;
      const index = snap.value.index;
      let cursor = index.through ?? index.done;
      for (const no of wanted) {
        if (no <= cursor) continue;
        if (await this.deps.store.exists(artifactKeys.pageText(bookId, no))) cursor = no;
        else break;
      }
      const nextIndex: NonNullable<Book['index']> = { ...index, through: cursor, done: Math.max(index.done, cursor) };
      try {
        await this.deps.books.saveBook({ ...snap.value, index: nextIndex }, snap.revision);
        return;
      } catch (error) {
        if (!GrindError.is(error) || error.code !== 'revision_conflict' || attempt === 3) throw error;
      }
    }
  }

  private async refreshChapters(bookId: string, book: Book): Promise<Book> {
    try {
      const total = book.pages;
      const sampleCount = Math.min(40, total);
      const sample: BookPage[] = [];
      for (let no = 1; no <= sampleCount; no += 1) {
        const page = await this.cached(bookId, no);
        if (page) sample.push(page);
      }
      const meta = await this.deps.store.readJson<StoredDocumentMeta>(artifactKeys.meta(bookId));
      let chapters: Chapter[] = [];
      if (sample.length > 0) {
        chapters = chaptersOf(sample, meta?.marks ?? [], book.kind, book.shift, total);
      }
      if (chapters.length === 0) chapters = pageRangeChapters(total, book.kind);
      const merged = mergeChapterList(book.chapters, chapters);
      const snap = await this.deps.books.loadBook(bookId);
      if (!snap) return book;
      const next: Book = { ...snap.value, chapters: merged };
      await this.deps.books.saveBook(next, snap.revision).catch(() => undefined);
      return next;
    } catch {
      return book;
    }
  }

  /** On-demand page extraction for book_read; never disturbs contiguous index progress. */
  async need(bookId: string, numbers: readonly number[], signal?: AbortSignal): Promise<readonly BookPage[]> {
    const snap = await this.deps.books.loadBook(bookId);
    if (!snap) return [];
    const wanted = [...new Set(numbers.filter((n) => Number.isSafeInteger(n) && n >= 1 && n <= snap.value.pages))].sort((a, b) => a - b);
    const missing: number[] = [];
    for (const no of wanted) if (!await this.deps.store.exists(artifactKeys.pageText(bookId, no))) missing.push(no);
    if (missing.length > 0) {
      const source = await this.deps.sourceFor(bookId);
      if (!source) return [];
      const out = await this.deps.pdf.extract(source, { ...(signal ? { signal } : {}), pages: missing });
      if (out.ok) {
        for (let i = 0; i < out.pages.length; i += 1) {
          const no = missing[i];
          const page = out.pages[i];
          if (no !== undefined && page) await this.deps.store.writeJson(artifactKeys.pageText(bookId, no), page);
        }
      } else {
        throw new GrindError('service_unavailable', '按需读取页面时解析失败，可稍后重试', { details: { trouble: out.trouble, retryable: true } });
      }
    }
    const pages: BookPage[] = [];
    for (const no of wanted) {
      const page = await this.cached(bookId, no);
      if (page) pages.push(page);
    }
    return pages;
  }
}
