import type { FoundArticle } from '../model/book/article';
import { dissect, sectionsOf } from '../model/book/dissect';
import type { FoundExam } from '../model/book/exam';
import type { Mark } from '../model/book/outline';
import {
  blankOf,
  chaptersOf,
  headingsOf,
  isDeck,
  MAX_CHAPTERS,
  shiftOf,
} from '../model/book/outline';
import type { InkBox } from '../model/book/split';
import { splitExam } from '../model/book/split';
import type { BookKind, BookPage, Chapter } from '../model/book/types';

export const FALLBACK_CHAPTER_SPAN = 20;

export interface KnownContent {
  readonly chapters: Chapter[];
  readonly shift?: number | undefined;
  readonly blank: number[];
  readonly exam: FoundExam;
  readonly article: FoundArticle;
  readonly kind: BookKind;
  readonly tall: number;
}

export function pageRangeChapters(total: number, kind: BookKind, span = FALLBACK_CHAPTER_SPAN): Chapter[] {
  const out: Chapter[] = [];
  if (total < 1) return out;
  const unit = kind === 'slides' || kind === 'photos' ? '张' : '页';
  for (let from = 1; from <= total; from += span) {
    const to = Math.min(total, from + span - 1);
    out.push({ title: `第 ${String(from)}–${String(to)} ${unit}`, level: 1, from, to });
  }
  return out;
}

function sectionedChapters(pages: readonly BookPage[], had: readonly Chapter[], shift: number | undefined, total: number): Chapter[] {
  if (had.length >= 3 || pages.length !== total) return [...had];
  const own = chaptersOf(pages, sectionsOf(pages), 'pdf', shift, total);
  return own.length > had.length ? own : [...had];
}

/** Computes outline, printed-page offset, blank/scan pages, exam and article parts from pure model logic. */
export function analyzeContent(input: {
  readonly pages: readonly BookPage[];
  readonly marks?: readonly Mark[];
  readonly labels?: readonly string[] | null;
  readonly kind: BookKind;
  readonly name: string;
  readonly total?: number;
  readonly inkPages?: readonly (readonly InkBox[])[];
  readonly fallbackSpan?: number;
}): KnownContent {
  const { pages, marks = [], labels = null, kind, name } = input;
  const total = input.total ?? pages.length;
  const shift = kind === 'slides' || kind === 'photos' ? undefined : shiftOf(pages, labels);
  const exam = kind === 'slides' || kind === 'photos' || total > 240 ? { likely: false, papers: [] } : splitExam(pages, name, [], input.inkPages);
  const article: FoundArticle = kind === 'slides' ? { likely: false, parts: [] } : dissect(pages);
  const effectiveKind = kind === 'pdf' && marks.length === 0 && !exam.likely && !article.likely && isDeck(pages) ? 'slides' : kind;
  let chapters = chaptersOf(pages, marks, effectiveKind, shift, total);
  if (article.likely) chapters = sectionedChapters(pages, chapters, shift, total);
  if (chapters.length === 0 && total > 0 && input.fallbackSpan !== 0) {
    chapters = pageRangeChapters(total, effectiveKind, input.fallbackSpan ?? FALLBACK_CHAPTER_SPAN);
  }
  const first = pages[0];
  const tall = first && first.w > 0 ? Math.round((first.h / first.w) * 1000) / 1000 : 1.414;
  return {
    chapters,
    ...(shift !== undefined ? { shift } : {}),
    blank: blankOf(pages),
    exam: total > 240 ? { likely: false, papers: [] } : exam,
    article: total > 260 ? { likely: false, parts: [] } : article,
    kind: effectiveKind,
    tall,
  };
}

/** Recomputes chapters from cached pages when long-running page indexing advances. */
export function reindexChapters(
  pages: readonly BookPage[],
  marks: readonly Mark[],
  kind: BookKind,
  shift: number | undefined,
  total: number,
  done: number,
): Chapter[] {
  if (total === 0 || pages.length === 0) return [];
  if (done < total) {
    const early = chaptersOf(pages, marks, kind, shift, total);
    return early.length > 0 ? early : pageRangeChapters(total, kind);
  }
  let found = chaptersOf(pages, marks, kind, shift, total);
  if (found.length === 0) {
    const extra: Mark[] = [];
    const seen = new Set<string>();
    for (const mark of headingsOf(pages, kind)) {
      if (seen.has(mark.title) || marks.some((m) => m.title === mark.title)) continue;
      seen.add(mark.title);
      extra.push(mark);
      if (extra.length >= MAX_CHAPTERS) break;
    }
    found = chaptersOf(pages, [...marks, ...extra], kind, shift, total);
  }
  return found.length > 0 ? found : pageRangeChapters(total, kind);
}
