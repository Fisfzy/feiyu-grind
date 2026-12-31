import { GrindError } from '@/contracts/errors';
import type { CourseId } from '@/contracts/ids';
import { asCourseId, createCourseId, isCourseId } from '@/contracts/ids';
import type { CourseRepository, StudyRepository } from '@/contracts/repositories';
import type { CourseStore } from '@/core/course/CourseStore';
import type { Book, CourseBook, Span } from '@/core/model/book/types';
import { within } from '@/core/model/book/types';
import { courseView } from '@/core/model/course/guide';
import { otherLines } from '@/core/model/course/material-lines';
import { CourseSchema, SharedCourseSchema } from '@/core/model/course/schema';
import type { SharedCourse, SharedLesson as SharedCourseLesson } from '@/core/model/course/shared';
import { packCourse, SHARED_FORMAT, SHARED_VERSION, sheetsApart, shifted, unpackCourse } from '@/core/model/course/shared';
import type { Course, CourseView, PlanLesson } from '@/core/model/course/types';
import { ROUTE_RULES } from '@/core/model/rules';
import type { StudyRecord } from '@/core/model/study';

import { assertExportSafety, assertSafeWebUrl } from './security';

export { SHARED_FORMAT, SHARED_VERSION, SharedCourseSchema };
export type { SharedCourse } from '@/core/model/course/shared';

export const MAX_COURSE_PACKAGE_BYTES = 5 * 1024 * 1024;

export interface CourseDetailLike {
  readonly course: Course;
  readonly study?: StudyRecord | undefined;
}

export interface ExportCoursePackageOptions {
  readonly title?: string;
  readonly forbiddenValues?: readonly string[];
}

export function exportCoursePackage(
  input: Course | CourseDetailLike,
  options: ExportCoursePackageOptions = {},
): SharedCourse {
  const isDetail = 'course' in input;
  const course = isDetail ? input.course : input;
  const renamed = options.title ?? (isDetail ? input.study?.title : undefined) ?? course.topic;
  if (!course.plan || course.plan.lessons.length === 0) {
    throw new GrindError('conflict', '课程尚未排好路线，不能导出转移包', { details: { status: 409 } });
  }
  const packed = packCourse(course, renamed);
  const cleanBooks = packed.books?.map((book) => ({
    ...book,
    ...(book.url !== undefined ? { url: book.url } : {}),
  })).map((book) => {
    if (book.url === undefined) return book;
    const safe = assertSafeWebUrl(book.url);
    const { url: _url, ...withoutUrl } = book;
    void _url;
    return safe ? { ...withoutUrl, url: safe } : withoutUrl;
  });
  const candidate: SharedCourse = {
    format: SHARED_FORMAT,
    v: SHARED_VERSION,
    topic: packed.topic,
    kind: packed.kind,
    locale: packed.locale,
    lessons: packed.lessons.map((lesson) => {
      const out: SharedCourseLesson = {
        kind: lesson.kind,
        title: lesson.title,
        ...(lesson.en !== undefined ? { en: lesson.en } : {}),
        ...(lesson.ask !== undefined ? { ask: lesson.ask } : {}),
        goal: lesson.goal,
        points: [...lesson.points],
        minutes: lesson.minutes,
        day: lesson.day,
        ...(lesson.unit !== undefined ? { unit: lesson.unit } : {}),
        ...(lesson.pages ? { pages: { ...lesson.pages } } : {}),
      };
      return out;
    }),
    ...(cleanBooks && cleanBooks.length > 0 ? { books: cleanBooks } : {}),
  };
  assertExportSafety(candidate, {
    ...(options.forbiddenValues !== undefined ? { forbiddenValues: options.forbiddenValues } : {}),
    maxSerializedBytes: MAX_COURSE_PACKAGE_BYTES,
  });
  return SharedCourseSchema.parse(candidate);
}

export function serializeCoursePackage(pkg: SharedCourse): string {
  const parsed = SharedCourseSchema.parse(pkg);
  assertExportSafety(parsed, { maxSerializedBytes: MAX_COURSE_PACKAGE_BYTES });
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

export function coursePackageFileName(topic: string): string {
  const base = topic
    .replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+/, '')
    .slice(0, 60)
    .trim() || 'course';
  return `${base}.json`;
}

export function parseCoursePackage(raw: unknown, maxBytes = MAX_COURSE_PACKAGE_BYTES): SharedCourse {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    if (new TextEncoder().encode(raw).byteLength > maxBytes) {
      throw new GrindError('validation', '课程转移包超过大小上限', { details: { status: 400 } });
    }
    try {
      value = JSON.parse(raw) as unknown;
    } catch (error) {
      throw new GrindError('validation', '课程转移包不是有效的 JSON', { cause: error, details: { status: 400 } });
    }
  }
  const result = SharedCourseSchema.safeParse(value);
  if (!result.success) {
    throw new GrindError('validation', '课程转移包 Schema 校验失败', {
      details: {
        status: 400,
        issues: result.error.issues.map((issue) => ({ path: issue.path.join('.'), code: issue.code })),
      },
    });
  }
  return result.data;
}

export function importedCoursePromptLines(course: Pick<Course, 'fromOther'>): string[] {
  return course.fromOther ? otherLines(course.fromOther) : [];
}

export interface CoursePackageRepositories {
  readonly courses: CourseRepository<Course>;
  readonly study: StudyRepository<StudyRecord>;
}

export interface ImportCoursePackageOptions {
  readonly repositories?: CoursePackageRepositories;
  readonly courseStore?: CourseStore;
  readonly courseId?: CourseId | string;
  readonly shelf?: () => Promise<readonly Book[]>;
  readonly preferredBookIds?: readonly string[];
  readonly makeCourseBook?: (book: Book, picks: readonly Span[]) => Promise<CourseBook | undefined> | CourseBook | undefined;
  readonly now?: () => Date;
  readonly signal?: AbortSignal;
}

export interface ImportedCoursePackageResult {
  readonly courseId: CourseId;
  readonly course: Course;
  readonly view: CourseView;
  readonly file: SharedCourse;
  readonly missingMaterials: readonly { readonly name: string; readonly id: string }[];
  readonly requiresPaper: boolean;
  readonly promptLines: string[];
  readonly agentCalled: false;
}

function defaultCourseBook(book: Book, picks: readonly Span[]): CourseBook {
  return {
    id: book.id,
    name: book.name,
    kind: book.kind,
    pages: book.pages,
    ...(book.shift !== undefined ? { shift: book.shift } : {}),
    chapters: book.chapters.map(({ title, level, from, to }) => ({ title, level, from, to })),
    picks: picks.map(([from, to]) => [from, to] as Span),
    ...(book.source ? { source: book.source } : {}),
    ...(book.article ? { article: { ...(book.article.title !== undefined ? { title: book.article.title } : {}), parts: book.article.parts } } : {}),
  };
}

function isReadable(book: Book, spans: readonly Readonly<Span>[]): boolean {
  const todo = book.scan?.todo ?? [];
  return !todo.some((page) => within(spans, page, page));
}

async function placeMaterials(course: Course, parsed: SharedCourse, options: ImportCoursePackageOptions): Promise<Course> {
  const lacks = course.fromOther?.lacks ?? [];
  if (lacks.length === 0 || !course.plan || !course.fromOther) return course;
  const shelf = options.shelf ? await options.shelf() : [];
  const preferred = new Set(options.preferredBookIds ?? []);
  const taken = new Set<string>();
  const found: { lackId: string; book: CourseBook; apart: number; originalLackId: string }[] = [];

  for (const lack of lacks) {
    const candidates = [...shelf].sort((a, b) =>
      Number(b.id === lack.id) - Number(a.id === lack.id) ||
      Number(preferred.has(b.id)) - Number(preferred.has(a.id)) ||
      Number(Boolean(lack.article) && Boolean(b.article)) - Number(Boolean(lack.article) && Boolean(a.article)),
    );
    for (const candidate of candidates) {
      if (taken.has(candidate.id)) continue;
      if (lack.article && !candidate.article) continue;
      const apart = sheetsApart(lack, candidate, preferred.has(candidate.id));
      if (apart === undefined) continue;
      const shiftedSpans = shifted(lack.picks, apart);
      if (!isReadable(candidate, shiftedSpans)) continue;
      const custom = options.makeCourseBook
        ? await options.makeCourseBook(candidate, shiftedSpans)
        : defaultCourseBook(candidate, shiftedSpans);
      if (!custom) continue;
      found.push({ lackId: lack.id, originalLackId: lack.id, book: custom, apart });
      taken.add(candidate.id);
      break;
    }
  }
  if (found.length === 0) return course;

  const pagesByLesson = new Map<string, { book: string; from: number; to: number }>();
  for (const item of found) {
    const lack = course.fromOther.lacks.find(({ id }) => id === item.lackId);
    if (!lack) continue;
    for (const ref of lack.lessons) {
      if (!pagesByLesson.has(ref.id)) pagesByLesson.set(ref.id, { book: item.book.id, from: ref.from + item.apart, to: ref.to + item.apart });
    }
  }
  const nextBooks = [...(course.books ?? []), ...found.map(({ book }) => book)];
  const nextPlan = {
    ...course.plan,
    lessons: course.plan.lessons.map((lesson) => (!lesson.pages && pagesByLesson.has(lesson.id) ? { ...lesson, pages: pagesByLesson.get(lesson.id)! } : lesson)),
  };
  void parsed;
  return {
    ...course,
    books: nextBooks,
    plan: nextPlan,
    fromOther: {
      ...course.fromOther,
      lacks: course.fromOther.lacks.filter((lack) => !found.some((item) => item.originalLackId === lack.id)),
    },
  };
}

function makeDraftCourse(courseId: CourseId, file: SharedCourse, now: Date): Course {
  const unpacked = unpackCourse(file, now.toISOString());
  const { lessons, ...rest } = unpacked;
  const draft: Course = {
    v: 1,
    sessionId: courseId,
    kind: rest.kind,
    topic: rest.topic,
    locale: rest.locale,
    lastLesson: rest.lastLesson,
    fromOther: rest.fromOther,
    createdAt: now.toISOString(),
    rounds: [],
    plan: {
      rev: 1,
      note: file.locale === 'zh' ? '我会按你的底子来讲。' : 'I will teach this to fit you.',
      lessons: lessons.map((lesson: PlanLesson) => ({ ...lesson, points: [...lesson.points] })),
      rules: ROUTE_RULES,
      by: 'learner',
    },
  };
  return CourseSchema.parse(draft);
}

function buildView(course: Course): CourseView {
  return courseView({ course, quizzes: [], lectureOf: () => undefined });
}

export async function importCoursePackage(
  input: unknown,
  options: ImportCoursePackageOptions,
): Promise<ImportedCoursePackageResult> {
  const file = parseCoursePackage(input);
  const now = (options.now ?? (() => new Date()))();
  let placedDraft = makeDraftCourse(asCourseId(options.courseId ?? createCourseId()), file, now);
  const explicitId = options.courseId !== undefined;

  if (options.repositories) {
    const repos = options.repositories;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidateId = attempt === 0 ? placedDraft.sessionId : createCourseId();
      const existing = await repos.courses.load(candidateId as CourseId, options.signal);
      if (existing) {
        if (explicitId) throw new GrindError('conflict', '目标课程已存在', { details: { status: 409 } });
        placedDraft = { ...placedDraft, sessionId: candidateId };
        continue;
      }
      const courseWithId: Course = CourseSchema.parse({ ...placedDraft, sessionId: candidateId });
      const placed = await placeMaterials(courseWithId, file, options);
      const validated = CourseSchema.parse(placed);
      const saved = await repos.courses.save(candidateId as CourseId, validated, null, options.signal);
      try {
        const study: StudyRecord = { v: 1, sessionId: candidateId, mode: 'course', openedAt: now.toISOString() };
        await repos.study.save(candidateId, study, null, options.signal);
      } catch (error) {
        await repos.courses.delete(candidateId as CourseId, saved.revision, options.signal).catch(() => undefined);
        throw error;
      }
      const view = buildView(saved.value);
      return finishImport(candidateId as CourseId, saved.value, view, file);
    }
    throw new GrindError('conflict', '无法分配不冲突的课程 ID');
  }

  if (options.courseStore) {
    const store = options.courseStore;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidateId = (attempt === 0 && explicitId ? placedDraft.sessionId : createCourseId()) as CourseId;
      try {
        await store.start({ sessionId: candidateId, kind: file.kind, topic: file.topic, locale: file.locale }, options.signal);
      } catch (error) {
        if (GrindError.is(error) && (error.code === 'conflict' || error.code === 'revision_conflict')) continue;
        throw error;
      }
      const placed = await placeMaterials(makeDraftCourse(candidateId, file, now), file, options);
      await store.change(candidateId, () => ({
        plan: placed.plan,
        lastLesson: placed.lastLesson,
        fromOther: placed.fromOther,
        ...(placed.books ? { books: placed.books } : {}),
        rounds: [],
        basics: undefined,
      }), 'local', options.signal);
      const finalDetail = await store.detail(candidateId, options.signal);
      if (!finalDetail) throw new GrindError('storage', '导入课程后读取失败');
      return finishImport(candidateId, finalDetail.course, finalDetail.view, file);
    }
    throw new GrindError('conflict', '无法导入课程包');
  }

  throw new GrindError('validation', '导入课程包需要 repositories 或 courseStore');
}

function finishImport(courseId: CourseId, course: Course, view: CourseView, file: SharedCourse): ImportedCoursePackageResult {
  if (view.phase !== 'draft') {
    throw new GrindError('internal', '导入的课程未处于草稿状态');
  }
  const requiresPaper = course.kind === 'paper' && !course.books?.some((book) => book.article !== undefined);
  return {
    courseId,
    course,
    view,
    file,
    missingMaterials: (course.fromOther?.lacks ?? []).map(({ id, name }) => ({ id, name })),
    requiresPaper,
    promptLines: importedCoursePromptLines(course),
    agentCalled: false,
  };
}

export function asImportCourseId(value: string): CourseId {
  if (!isCourseId(value)) throw new GrindError('validation', '非法的内部 courseId');
  return value;
}

export const exportSharedCourse = exportCoursePackage;
export const importSharedCourse = importCoursePackage;
export const parseSharedCoursePackage = parseCoursePackage;
export const serializeSharedCoursePackage = serializeCoursePackage;
export { packCourse, unpackCourse } from '@/core/model/course/shared';
