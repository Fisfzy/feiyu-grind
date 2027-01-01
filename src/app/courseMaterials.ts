import { createHash } from 'node:crypto';

import type { CourseId } from '../contracts/ids';
import { artifactKeys } from '../core/documents/artifacts';
import { sha256Of } from '../core/documents/photoPipeline';
import type { DesktopDocumentPipeline } from '../core/documents/pipeline';
import type { StoredDocumentMeta } from '../core/documents/types';
import type { LibraryBook, LibraryShelf } from '../core/library';
import type { ArticlePart, Clipping, FoundArticle } from '../core/model/book/article';
import { clippingKey, partName } from '../core/model/book/article';
import { between, linesIn } from '../core/model/book/dissect';
import type { CourseExam, Cut, ExamPaper, FoundExam } from '../core/model/book/exam';
import { keyOf, MAX_PAPERS, questionName, questionOf } from '../core/model/book/exam';
import { findChars } from '../core/model/book/find';
import type { BookPage, Chapter, CourseBook, Span } from '../core/model/book/types';
import { MAX_BOOKS, mergeSpans, pageName, within } from '../core/model/book/types';
import type { Course } from '../core/model/course/types';
import type { Element } from '../core/model/lecture/elements';
import { type Action, type Step, stepActions } from '../core/model/lecture/types';
import type { MissedExamResolver } from '../core/tools/course';
import type { LectureToolsOptions } from '../core/tools/lecture';
import type { ComposerBookItem } from '../views/composer';
import { kindOf } from '../views/composer';
import { roleOf, selectedPagesOf } from '../views/composer/trayState';

export function composerBook(book: LibraryBook, source?: string): ComposerBookItem {
  // Older imports expose scan as an array. Current document metadata keeps a todo list.
  const scan = book.scan;
  const unread = Array.isArray(scan) ? scan.length : scan?.todo?.length;
  const needsScan = book.kind === 'photos' || !!book.blank?.length || !!unread || !!book.scanAll?.length;
  return {
    id: book.id, name: book.name, kind: book.kind, pages: book.pages, source,
    status: needsScan ? 'scan' : 'ready',
    role: book.exam ? 'exam' : book.article ? 'article' : undefined,
    toc: book.chapters?.map(({ title, from, to }) => ({ title, from, to, ticked: 'all' })),
  };
}

// importPhotos produces the PDF and per-page artifacts but does not create
// the two shelf records needed by OCR, course grants and book_read.
async function registerPhotos(
  shelf: LibraryShelf, documents: DesktopDocumentPipeline, id: string,
  files: readonly { bytes: Uint8Array }[], signal: AbortSignal,
): Promise<LibraryBook> {
  const meta = await documents.store.readJson<StoredDocumentMeta>(artifactKeys.meta(id));
  if (!meta) throw new Error('Missing photo metadata');
  const pages: BookPage[] = [];
  for (let page = 1; page <= meta.pages; page++) {
    const text = await documents.store.readJson<BookPage>(artifactKeys.pageText(id, page));
    if (!text) throw new Error('Missing photo page');
    pages.push(text);
  }
  const originals = new Map(files.map(({ bytes }) => [sha256Of(bytes), bytes]));
  const hash = createHash('sha256');
  for (const key of meta.photoHashes ?? []) {
    const bytes = originals.get(key);
    if (bytes) hash.update(bytes);
  }
  const book: LibraryBook = {
    v: 1, id, name: meta.name, kind: 'photos', pages: meta.pages,
    chapters: [...meta.chapters], tall: meta.tall, addedAt: meta.addedAt, blank: [],
    scan: { all: [...meta.scanAll], todo: [...meta.scanAll] }, scanAll: meta.scanAll,
    sourceKind: 'files', tags: [], links: [], origins: [], picks: [[1, meta.pages]],
    contentHash: hash.digest('hex'),
  };
  const saved = await shelf.repository.saveBook(id, book, null, signal);
  try {
    await shelf.repository.saveBookText(id, pages, null, signal);
  } catch (error) {
    await shelf.repository.deleteBook(id, saved.revision);
    throw error;
  }
  shelf.access.rememberBook(book);
  return book;
}

export async function attachCourseFiles(
  files: readonly File[],
  shelf: LibraryShelf,
  documents: DesktopDocumentPipeline,
  signal: AbortSignal,
): Promise<ComposerBookItem[]> {
  const photos = files.filter((file) => kindOf(file) === 'photos');
  const read = async (file: File) => ({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
  const items: ComposerBookItem[] = [];
  for (const file of files) {
    const kind = kindOf(file);
    if (kind === 'photos' && file !== photos[0]) continue;
    try {
      let book: LibraryBook | null;
      if (kind === 'photos') {
        const inputs = await Promise.all(photos.map(read));
        const { bookId } = await documents.importPhotos(inputs, { signal });
        book = await shelf.getBook(bookId, signal) ?? await registerPhotos(shelf, documents, bookId, inputs, signal);
      } else {
        book = (await shelf.importTextFile(await read(file), { signal })).book;
      }
      if (!book) throw new Error('Imported material is missing from the library');
      items.push(composerBook(book, file.name));
    } catch (error) {
      items.push({
        id: `failed-${file.name}-${Date.now()}`, name: file.name, kind, status: 'failed',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return items;
}

/** Resolve only the pages referenced by this tool call, including marks on prior steps. */
export function lectureMaterials(
  shelf: LibraryShelf,
  courseFor: (key: string) => Course | undefined,
): Pick<LectureToolsOptions, 'pageOf' | 'questionOf' | 'clipOf' | 'named'> {
  const references = (steps: readonly Step[], board: ReadonlyMap<string, Element>) =>
    steps.flatMap(stepActions).flatMap((action) => {
      const target = action.type === 'mark' ? board.get(action.target) : undefined;
      return target ?? action;
    });

  async function load(course: Course, book: string, page: number) {
    const selected = course.books?.find((item) => item.id === book);
    const exam = course.exam?.files.find((item) => item.id === book);
    if (!(selected && within(selected.picks, page)) && !(exam && page > 0 && page <= exam.pages)) return null;
    const grants = await shelf.access.grantsFor(course.sessionId as CourseId);
    if (!grants.some((grant) => grant.bookId === book && within(grant.picks, page))) return null;
    return shelf.getPage(book, page);
  }

  async function pieces(course: Course, book: string, cuts: readonly Cut[]) {
    const parts: Pick<BookPage, 'lines'>[] = [];
    for (const cut of cuts) {
      const page = await load(course, book, cut.page);
      if (!page) return 'This page is unavailable or outside the selected material.';
      parts.push({ lines: linesIn(page, cut) });
    }
    return parts.length ? parts : 'No cuts found for this material.';
  }

  async function clipping(course: Course, clip: Clipping) {
    const articles = course.books?.filter((item) => item.article && (!clip.book || item.id === clip.book)) ?? [];
    const book = articles.length === 1 ? articles[0] : undefined;
    if (!book) return 'Specify a single attached article.';
    if (clip.part) {
      const part = book.article?.parts.find((item) => item.id === clip.part);
      if (!part) return 'Unknown article part.';
      return { book: book.id, cuts: part.cuts, label: partName(part, course.locale) };
    }
    if (!clip.page || !clip.from) return 'Specify the page and starting words.';
    const page = await load(course, book.id, clip.page);
    if (!page) return 'Unknown article page.';
    const cut = between(page, clip.page, clip.from, clip.to);
    if (typeof cut === 'string') return cut;
    return { book: book.id, cuts: [cut], label: pageName(book, clip.page, clip.page, course.locale) };
  }

  type Pieces = string | Pick<BookPage, 'lines'>[];
  return {
    async pageOf(key, steps, board) {
      const course = courseFor(key);
      if (!course) return;
      const pages = new Map<string, BookPage | null>();
      for (const action of references(steps, board)) {
        if (action.type !== 'page') continue;
        const id = `${action.book}:${action.page}`;
        if (!pages.has(id)) pages.set(id, await load(course, action.book, action.page));
      }
      return (book, page) => pages.get(`${book}:${page}`) ?? 'Choose a page from the selected material.';
    },
    async questionOf(key, steps, board) {
      const course = courseFor(key);
      if (!course?.exam) return;
      const questions = new Map<string, Pieces>();
      for (const action of references(steps, board)) {
        if (action.type !== 'exam' || questions.has(action.q)) continue;
        const item = questionOf(course.exam, action.q);
        if (item) questions.set(action.q, await pieces(course, item.paper.book, item.question.cuts));
      }
      return (id) => questions.get(id) ?? 'Unknown exam question.';
    },
    async clipOf(key, steps, board) {
      const course = courseFor(key);
      if (!course) return;
      const clips = new Map<string, Pieces>();
      for (const action of references(steps, board)) {
        if (action.type !== 'clip') continue;
        const clip = await clipping(course, action);
        clips.set(clippingKey(action), typeof clip === 'string' ? clip : await pieces(course, clip.book, clip.cuts));
      }
      return (clip) => clips.get(clippingKey(clip)) ?? 'Unknown article clip.';
    },
    async named(key, steps) {
      const course = courseFor(key);
      if (!course) return [...steps];
      const name = async (action: Action): Promise<Action> => {
        if (action.type === 'exam' && course.exam) {
          const item = questionOf(course.exam, action.q);
          if (item) return { ...action, book: item.paper.book, cuts: item.question.cuts, label: questionName(course.exam, action.q, course.locale) };
        }
        if (action.type === 'clip') {
          const clip = await clipping(course, action);
          if (typeof clip !== 'string') return { ...action, ...clip };
        }
        if (action.type === 'page') {
          const book = course.books?.find((item) => item.id === action.book);
          if (book) return { ...action, label: pageName(book, action.page, action.page, course.locale) };
        }
        return action;
      };
      return Promise.all(steps.map(async (step) => ({
        ...step,
        ...(step.do && { do: await name(step.do) }),
        ...(step.beside && { beside: await name(step.beside) }),
      })));
    },
  };
}

export function missedExamResolver(shelf: LibraryShelf, documents: DesktopDocumentPipeline): MissedExamResolver {
  return {
    async withMissed(exam, missed) {
      const papers = exam.papers.map((paper) => ({ ...paper, questions: [...paper.questions] }));
      const placed: { id: string; topic: string }[] = [];
      const issues: string[] = [];
      for (const { book, sheet, starts, topic } of missed) {
        const paper = papers.find((item) => item.book === book && item.from <= sheet && sheet <= item.to);
        if (!paper) {
          issues.push(`Unknown exam sheet ${sheet} in ${book}`);
          continue;
        }
        const page = await shelf.getPage(book, sheet);
        const line = page && findChars(page, starts)?.[0]?.line;
        let question = paper.questions.find((item) => item.at[0] === sheet && (item.at[1] === line || item.start.includes(starts)));
        if (!question && line != null) {
          const result = await documents.splitExamForBook(book, [[sheet, line]]);
          const found = result.papers.flatMap((item) => item.questions).find((item) => item.at[0] === sheet && item.at[1] === line);
          if (found) {
            question = { ...found, id: `${paper.key}${paper.questions.length + 1}`, by: 'tutor' };
            paper.questions.push(question);
          }
        }
        if (question) placed.push({ id: question.id, topic });
        else issues.push(`Could not locate the supplied words on sheet ${sheet} of ${book}`);
      }
      return { exam: { ...exam, papers }, placed, issues };
    },
  };
}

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
  if (examEntries.length > 0) {
    const papers: ExamPaper[] = [];
    const fileIds = new Set<string>();
    for (const { book } of examEntries) {
      if (papers.length >= MAX_PAPERS) break;
      const found = book.exam?.papers.length ? book.exam : await resolver.splitExam?.(book.id).catch(() => undefined);
      if (!found) continue;
      for (const paper of found.papers) {
        if (papers.length >= MAX_PAPERS) break;
        if (!paper.questions.length || paper.from < 1 || paper.from > book.pages) continue;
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
    role: item.role ?? (fresh.exam?.likely ? 'exam' : fresh.article?.likely ? 'article' : undefined),
    status: result.remainingTodo.length > 0 ? 'scan' : 'ready',
    progress: undefined,
    error: undefined,
    pages: fresh.pages,
    ...(toc.length > 0 ? { toc } : { selectedPages: [[1, fresh.pages]] }),
  };
}
