import { GrindError } from '../../contracts/errors';
import { allLeaves, branchesOf, picksOf } from '../../core/model/book/pick';
import type { Book, Span } from '../../core/model/book/types';
import { mergeSpans, within } from '../../core/model/book/types';
import type { ChapterSelectionInput, CourseBook, LibraryBook } from './types';

export function validatePicks(picks: readonly Span[], pages: number): Span[] {
  if (picks.length === 0) {
    throw new GrindError('validation', '资料勾选范围不能为空');
  }
  for (const span of picks) {
    const [from, to] = span;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > pages) {
      throw new GrindError('validation', `勾选页码 ${String(from)}–${String(to)} 超出资料范围 1–${String(pages)}`);
    }
  }
  return mergeSpans(picks);
}

export function picksForChapterNumbers(
  book: Pick<Book, 'chapters' | 'pages'>,
  chapterNumbers: readonly number[],
): Span[] {
  if (!Array.isArray(chapterNumbers) || chapterNumbers.length === 0) {
    throw new GrindError('validation', '至少选择一个章节');
  }
  const spans: Span[] = [];
  for (const no of chapterNumbers) {
    if (!Number.isInteger(no) || no < 1 || no > book.chapters.length) {
      throw new GrindError('validation', `章节序号 ${String(no)} 超出目录范围 1–${String(book.chapters.length)}`);
    }
    const chapter = book.chapters[no - 1]!;
    spans.push([chapter.from, chapter.to]);
  }
  return mergeSpans(spans);
}

export function intersectSpans(a: readonly Span[], b: readonly Span[]): Span[] {
  const out: Span[] = [];
  for (const [a0, a1] of mergeSpans(a)) {
    for (const [b0, b1] of mergeSpans(b)) {
      const from = Math.max(a0, b0);
      const to = Math.min(a1, b1);
      if (from <= to) out.push([from, to]);
    }
  }
  return mergeSpans(out);
}

export function resolveChapterSelection(book: LibraryBook, input: ChapterSelectionInput): Span[] {
  if (input.spans) return validatePicks(input.spans, book.pages);
  if (input.chapterNumbers) return validatePicks(picksForChapterNumbers(book, input.chapterNumbers), book.pages);
  if (input.leafIndices) {
    const leaves = allLeaves(book.chapters);
    const invalid = input.leafIndices.some((i) => !Number.isInteger(i) || i < 0 || i >= leaves.length);
    if (invalid || input.leafIndices.length === 0) {
      throw new GrindError('validation', '勾选的目录小节编号不合法');
    }
    return validatePicks(picksOf(book, input.leafIndices), book.pages);
  }
  return validatePicks(book.picks, book.pages);
}

export function isWithinPicks(picks: readonly Span[], from: number, to: number): boolean {
  return within(picks, from, to);
}

export function chapterNumbersCovering(book: Pick<Book, 'chapters'>, from: number, to: number): number[] {
  const out: number[] = [];
  branchesOf(book.chapters).forEach((branch) => {
    if (branch.chapter.from <= to && branch.chapter.to >= from) {
      out.push(...branch.subs.map((s) => s.at));
      if (branch.subs.length === 0 || branch.chapter.from <= from) out.push(branch.at);
    }
  });
  return out;
}

export function toCourseBook(book: LibraryBook, picks?: readonly Span[]): CourseBook {
  const chosen = picks ? validatePicks(picks, book.pages) : validatePicks(book.picks, book.pages);
  return {
    id: book.id,
    name: book.name,
    kind: book.kind,
    pages: book.pages,
    ...(book.shift !== undefined ? { shift: book.shift } : {}),
    chapters: book.chapters.map((c) => ({ ...c })),
    picks: chosen,
  };
}
