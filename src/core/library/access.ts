import { GrindError } from '../../contracts/errors';
import type { CourseId } from '../../contracts/ids';
import type { Span } from '../../core/model/book/types';
import { MAX_BOOKS } from '../../core/model/book/types';
import { intersectSpans, validatePicks } from './selection';
import type { LibraryBook } from './types';

export interface CourseMaterialGrant {
  readonly courseId: CourseId;
  readonly bookId: string;
  readonly picks: readonly Span[];
}

export interface CourseMaterialSummary {
  readonly id: string;
  readonly picks?: readonly Span[] | undefined;
}

export type CourseBooksResolver = (
  courseId: CourseId,
  signal?: AbortSignal,
) => Promise<readonly CourseMaterialSummary[]> | readonly CourseMaterialSummary[];

export interface LibraryAccessPolicyOptions {
  readonly loadCourseBooks?: CourseBooksResolver | undefined;
}

export class LibraryAccessPolicy {
  private readonly courseGrants = new Map<string, Map<string, Span[]>>();
  private readonly bookPages = new Map<string, number>();
  private readonly loadCourseBooks: CourseBooksResolver | undefined;

  constructor(options: LibraryAccessPolicyOptions = {}) {
    this.loadCourseBooks = options.loadCourseBooks;
  }

  rememberBook(book: Pick<LibraryBook, 'id' | 'pages'>): void {
    this.bookPages.set(book.id, book.pages);
  }

  async grantBook(
    courseId: CourseId,
    book: LibraryBook,
    picks?: readonly Span[],
    signal?: AbortSignal,
  ): Promise<readonly CourseMaterialGrant[]> {
    this.rememberBook(book);
    const chosen = validatePicks(picks ?? book.picks, book.pages);
    return this.grantMany(courseId, [{ bookId: book.id, picks: chosen }], signal);
  }

  async grantMany(
    courseId: CourseId,
    additions: readonly { readonly bookId: string; readonly picks: readonly Span[] }[],
    signal?: AbortSignal,
  ): Promise<readonly CourseMaterialGrant[]> {
    if (signal?.aborted) throw new GrindError('cancelled', '资料授权已取消');
    const existing = this.courseGrants.get(courseId) ?? new Map<string, Span[]>();
    const external = this.loadCourseBooks ? await this.loadCourseBooks(courseId, signal) : [];
    const combinedIds = new Set<string>([...external.map((b) => b.id), ...existing.keys(), ...additions.map((a) => a.bookId)]);
    if (combinedIds.size > MAX_BOOKS) {
      throw new GrindError('validation', `一门课程最多携带 ${String(MAX_BOOKS)} 份资料，本次操作已拒绝且未改动已有资料`, {
        details: { reason: 'too-many-books', maxBooks: MAX_BOOKS },
      });
    }
    const next = new Map(existing);
    for (const addition of additions) {
      const knownPages = this.bookPages.get(addition.bookId);
      const pageCount = knownPages ?? Math.max(...addition.picks.map((s) => s[1]), 1);
      next.set(addition.bookId, validatePicks(addition.picks, pageCount));
    }
    this.courseGrants.set(courseId, next);
    return this.grantsFor(courseId, signal);
  }

  async revokeBook(courseId: CourseId, bookId: string, signal?: AbortSignal): Promise<readonly CourseMaterialGrant[]> {
    const own = this.courseGrants.get(courseId);
    if (own) {
      own.delete(bookId);
      if (own.size === 0) this.courseGrants.delete(courseId);
    }
    return this.grantsFor(courseId, signal);
  }

  async setBookPicks(courseId: CourseId, bookId: string, picks: readonly Span[], signal?: AbortSignal): Promise<CourseMaterialGrant> {
    const own = this.courseGrants.get(courseId);
    if (!own || !own.has(bookId)) {
      const grants = await this.grantsFor(courseId, signal);
      if (!grants.some((g) => g.bookId === bookId)) {
        throw new GrindError('permission_denied', `资料 ${bookId} 未授权给当前课程`);
      }
    }
    const knownPages = this.bookPages.get(bookId) ?? Math.max(...picks.map((s) => s[1]), 1);
    const checked = validatePicks(picks, knownPages);
    const target = own ?? new Map<string, Span[]>();
    target.set(bookId, checked);
    this.courseGrants.set(courseId, target);
    const grants = await this.grantsFor(courseId, signal);
    const found = grants.find((g) => g.bookId === bookId);
    if (!found) throw new GrindError('permission_denied', `资料 ${bookId} 未授权给当前课程`);
    return found;
  }

  async grantsFor(courseId: CourseId, signal?: AbortSignal): Promise<readonly CourseMaterialGrant[]> {
    const own = this.courseGrants.get(courseId) ?? new Map<string, Span[]>();
    const external = this.loadCourseBooks ? await this.loadCourseBooks(courseId, signal) : [];
    const merged = new Map<string, Span[] | undefined>();
    for (const entry of external) {
      merged.set(entry.id, entry.picks && entry.picks.length > 0 ? [...entry.picks] : undefined);
    }
    for (const [bookId, picks] of own) {
      const prior = merged.get(bookId);
      merged.set(bookId, prior ? intersectSpans(prior, picks) : [...picks]);
    }
    const out: CourseMaterialGrant[] = [];
    for (const [bookId, picks] of merged) {
      const knownPages = this.bookPages.get(bookId) ?? picks?.at(-1)?.[1] ?? 1;
      const resolved = picks && picks.length > 0 ? picks : ([[1, knownPages]] as Span[]);
      out.push({ courseId, bookId, picks: resolved });
    }
    return out;
  }

  clearCourse(courseId: CourseId): void {
    this.courseGrants.delete(courseId);
  }
}
