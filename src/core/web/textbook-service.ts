import type { Title } from '../model/book/textbook';
import type { Course } from '../model/course/types';
import { recommend } from './textbooks/catalog';
import { type BookSearch, type CheckBook, createPublicTextbookSearch, findOnline, type Outcome, searchFor } from './textbooks/search';

export { createPublicTextbookSearch };

export type OnlineBookStatus = Outcome['status'] | 'unconfirmed';
export interface OnlineBookResult {
  readonly status: OnlineBookStatus;
  readonly books: readonly Title[];
  readonly query?: string;
}

const KEEP_MS = 10 * 60_000;
const KEEP = 12;

/**
 * Textbook recommendation and online book discovery.
 * Local catalog matching never touches the network and never downloads PDF files.
 * Online search only runs when `confirmed: true` is passed after the learner saw the query.
 */
export class TextbookService {
  private readonly kept = new Map<string, { at: number; run: Promise<Outcome> }>();
  private readonly search: BookSearch;

  constructor(
    private readonly options: {
      readonly search?: BookSearch | undefined;
      readonly verifyBook?: CheckBook | undefined;
      readonly now?: () => number;
    } = {},
  ) {
    this.search = options.search ?? createPublicTextbookSearch();
  }

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  recommendLocal(course: Course) {
    return recommend(course);
  }

  previewOnline(course: Course): { topic: string; subject: Title['subject']; query: string } | undefined {
    return searchFor(course);
  }

  onlineResult(course: Course, confirmed: boolean, signal: AbortSignal, verifyBook?: CheckBook): Promise<OnlineBookResult> {
    const preview = this.previewOnline(course);
    if (!preview) return Promise.resolve({ status: 'unavailable', books: [] });
    if (!confirmed) return Promise.resolve({ status: 'unconfirmed', books: [], query: preview.query });

    const now = this.now();
    for (const [key, item] of this.kept) if (now - item.at > KEEP_MS) this.kept.delete(key);
    const cached = this.kept.get(preview.query);
    if (cached) {
      return cached.run.then((outcome) => ({ status: outcome.status, books: outcome.books, query: preview.query }));
    }
    const run = findOnline(course, this.search, signal, verifyBook ?? this.options.verifyBook);
    this.kept.set(preview.query, { at: now, run });
    for (const old of [...this.kept.keys()].slice(0, -KEEP)) this.kept.delete(old);
    return run.then((outcome) => {
      if (outcome.status === 'failed' || outcome.status === 'unavailable') {
        if (this.kept.get(preview.query)?.run === run) this.kept.delete(preview.query);
      }
      return { status: outcome.status, books: outcome.books, query: preview.query };
    });
  }
}
