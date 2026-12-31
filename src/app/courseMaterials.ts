import type { DesktopDocumentPipeline } from '../core/documents/pipeline';
import type { LibraryBook, LibraryShelf } from '../core/library';
import type { ArticlePart, FoundArticle } from '../core/model/book/article';
import type { CourseExam, ExamPaper, FoundExam } from '../core/model/book/exam';
import { keyOf, MAX_PAPERS } from '../core/model/book/exam';
import type { Chapter, CourseBook, Span } from '../core/model/book/types';
import { MAX_BOOKS, mergeSpans } from '../core/model/book/types';
import type { ComposerBookItem } from '../views/composer';
import { roleOf, selectedPagesOf } from '../views/composer/trayState';

export interface CourseMaterialResolver {
  readonly getBook: (id: string) => Promise<LibraryBook | null>;
  readonly findArticle?: (bookId: string) => Promise<FoundArticle | undefined>;
  readonly splitExam?: (bookId: string) => Promise<FoundExam>;
}

export interface BuiltCourseMaterials {
  readonly books?: CourseBook[];
  readonly exam?: CourseExam;
}

const clampSpan = (span: readonly [number, number], pages: number): Span | null => {
  const from = Math.max(1, Math.min(pages, Math.round(span[0])));
  const to = Math.max(1, Math.min(pages, Math.round(span[1])));
  return from <= to ? [from, to] : null;
};

function fullPicks(book: LibraryBook): Span[] {
  const clamped = (book.picks ?? [])
    .map((span) => clampSpan([span[0], span[1]], book.pages))
    .filter((span): span is Span => span !== null);
  const merged = mergeSpans(clamped);
  return merged.length > 0 ? merged : [[1, Math.max(1, book.pages)]];
}

function chaptersOf(book: LibraryBook): Chapter[] {
  return (book.chapters ?? []).map((c) => ({ title: c.title, level: c.level, from: c.from, to: c.to }));
}

function articleOf(found: FoundArticle): NonNullable<CourseBook['article']> {
  const parts: ArticlePart[] = found.parts.map((part) => ({ ...part, cuts: part.cuts.map((cut) => ({ ...cut })) }));
  return {
    ...(found.title !== undefined ? { title: found.title } : {}),
    parts,
  };
}

export async function buildCourseMaterials(
  items: readonly ComposerBookItem[],
  resolver: CourseMaterialResolver,
): Promise<BuiltCourseMaterials> {
  const seen = new Set<string>();
  const ready: { item: ComposerBookItem; book: LibraryBook }[] = [];
  for (const item of items) {
    if (item.status !== 'ready' || seen.has(item.id)) continue;
    seen.add(item.id);
    if (ready.length >= MAX_BOOKS) break;
    const book = await resolver.getBook(item.id).catch(() => null);
    if (book) ready.push({ item, book });
  }

  const books: CourseBook[] = [];
  const examEntries: { book: LibraryBook }[] = [];

  for (const { item, book } of ready) {
    const role = roleOf(item);
    if (role === 'exam') {
      examEntries.push({ book });
      continue;
    }
    const basePicks = role === 'book'
      ? (() => {
          const chosen = selectedPagesOf(item)
            .map((s) => clampSpan([s[0], s[1]], book.pages))
            .filter((s): s is Span => s !== null);
          const merged = mergeSpans(chosen);
          return merged.length > 0 ? merged : fullPicks(book);
        })()
      : fullPicks(book);
    let article: NonNullable<CourseBook['article']> | undefined;
    if (role === 'article') {
      const found = resolver.findArticle ? await resolver.findArticle(book.id).catch(() => undefined) : undefined;
      const chosen = found ?? book.article;
      if (chosen) article = articleOf(chosen);
    }
    books.push({
      id: book.id,
      name: book.name,
      kind: book.kind,
      pages: book.pages,
      ...(book.shift !== undefined ? { shift: book.shift } : {}),
      chapters: chaptersOf(book),
      picks: basePicks,
      ...(book.source ? { source: { ...book.source } } : {}),
      ...(article ? { article } : {}),
    });
  }

  let exam: CourseExam | undefined;
  if (examEntries.length > 0 && resolver.splitExam) {
    const papers: ExamPaper[] = [];
    const fileIds = new Set<string>();
    for (const { book } of examEntries) {
      if (papers.length >= MAX_PAPERS) break;
      const found = await resolver.splitExam(book.id).catch(() => ({ likely: false, papers: [] }));
      for (const paper of found.papers) {
        if (papers.length >= MAX_PAPERS) break;
        if (paper.from < 1 || paper.from > book.pages) continue;
        const paperKey = keyOf(papers.length);
        const from = Math.max(1, Math.min(book.pages, Math.round(paper.from)));
        const to = Math.max(from, Math.min(book.pages, Math.round(paper.to)));
        const questions = paper.questions.slice(0, 999).map((q, qi) => {
          const page = Math.max(from, Math.min(to, Math.round(q.at[0])));
          const line = Math.max(0, Math.round(q.at[1]));
          const cuts = q.cuts.length > 0
            ? q.cuts.map((cut) => ({ ...cut }))
            : [{ page, x: 0, y: 0, w: 1, h: 0.05 }];
          return {
            id: `${paperKey}${qi + 1}`,
            no: q.no || String(qi + 1),
            at: [page, line] as [number, number],
            ...(q.marks !== undefined ? { marks: q.marks } : {}),
            start: q.start || q.no,
            cuts,
          };
        });
        fileIds.add(book.id);
        papers.push({
          key: paperKey,
          book: book.id,
          name: (paper.name ?? '').trim() || book.name,
          from,
          to,
          questions,
        });
      }
    }
    if (papers.length > 0) {
      const files = examEntries
        .filter(({ book }) => fileIds.has(book.id))
        .map(({ book }) => ({ id: book.id, name: book.name, kind: book.kind, pages: book.pages }));
      exam = { files, papers };
    }
  }

  // Exam files whose question numbers could not be recognized still reach the course as readable books.
  if (examEntries.length > 0 && !exam) {
    const examBooks = new Set(examEntries.map(({ book }) => book.id));
    for (const { item, book } of ready) {
      if (!examBooks.has(book.id)) continue;
      const chosen = selectedPagesOf(item)
        .map((s) => clampSpan([s[0], s[1]], book.pages))
        .filter((s): s is Span => s !== null);
      books.push({
        id: book.id,
        name: book.name,
        kind: book.kind,
        pages: book.pages,
        chapters: chaptersOf(book),
        picks: chosen.length > 0 ? mergeSpans(chosen) : fullPicks(book),
      });
    }
  }

  return {
    ...(books.length > 0 ? { books } : {}),
    ...(exam ? { exam } : {}),
  };
}

export async function recognizeScanBook(
  documentBackend: DesktopDocumentPipeline,
  shelf: LibraryShelf,
  item: ComposerBookItem,
  signal?: AbortSignal,
  now?: () => Date,
): Promise<ComposerBookItem> {
  const result = await documentBackend.recognizePages({
    bookId: item.id,
    confirmation: {
      confirmed: true,
      engine: 'mac',
      at: (now ?? (() => new Date()))().toISOString(),
    },
    ...(signal ? { signal } : {}),
  });
  const fresh = await shelf.getBook(item.id, signal);
  if (!fresh) throw new Error(`资料 ${item.id} 识别后不在书架中`);
  const toc = (fresh.chapters ?? []).map((chapter) => ({
    title: chapter.title,
    from: chapter.from,
    to: chapter.to,
    ticked: 'all' as const,
  }));
  return {
    ...item,
    status: result.remainingTodo.length > 0 ? 'scan' : 'ready',
    progress: undefined,
    error: undefined,
    pages: fresh.pages,
    ...(toc.length > 0 ? { toc } : { selectedPages: [[1, fresh.pages]] }),
  };
}
