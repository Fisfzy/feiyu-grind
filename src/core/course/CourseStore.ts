import type { TFile, Vault } from 'obsidian';

import { GrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import type { VaultPaths } from '@/contracts/paths';
import type {
  CourseRepository,
  LectureRepository,
  RepositorySnapshot,
  StudyRepository,
} from '@/contracts/repositories';
import type { CourseExam } from '@/core/model/book/exam';
import { pilesOf } from '@/core/model/book/exam';
import { draftOf } from '@/core/model/book/pick';
import { moved as moveExamQuestion } from '@/core/model/book/sort';
import type { DraftBook } from '@/core/model/book/textbook';
import type { CourseBook } from '@/core/model/book/types';
import { workFigureProblems } from '@/core/model/circuit/quiz';
import { addLessons } from '@/core/model/course/add';
import { wantsGauge } from '@/core/model/course/gauge';
import { requestedQuiz } from '@/core/model/course/guide';
import { courseView } from '@/core/model/course/guide';
import { forNewcomer, withWayOut } from '@/core/model/course/level';
import type { Picked } from '@/core/model/course/picks';
import type { LessonEdit, PlanArgs, QuizArgs } from '@/core/model/course/schema';
import { BasicsSchema, CourseSchema, MAX_LESSONS, MAX_ROUNDS, QuizSchema, WaySchema } from '@/core/model/course/schema';
import { WorkSchema } from '@/core/model/course/schema';
import type { Course, CourseKind, CourseSource, CourseView, LessonView, PlanLesson, Quiz, Told } from '@/core/model/course/types';
import { isNewcomer } from '@/core/model/course/types';
import { tidyUnits, UNIT_FREE } from '@/core/model/course/units';
import { takesWork, type Work } from '@/core/model/course/work';
import { tellingsOf } from '@/core/model/lecture/tellings';
import type { LectureView } from '@/core/model/lecture/types';
import { ROUTE_RULES } from '@/core/model/rules';
import type { StudyRecord, StudyTopic } from '@/core/model/study';
import { arranged, summarizeTopic } from '@/core/model/study';

import { answerOne, skipOne } from './answering';
import { asked, placeProblems, quizProblems, readable, shuffled as defaultShuffled } from './asked';
import { readFigure, undrawn } from './figure';
import { walked as walkedForPlan } from './gauge';
import { checkPages, checkStart, checkTopics, requireIntake, skipRemaining } from './guards';
import { parseInput } from './parseInput';
import { newWork } from './work';

export interface CourseQuizRepositoryLike {
  load(courseId: CourseId, lessonId: string, quizNo: number, signal?: AbortSignal): Promise<RepositorySnapshot<Quiz> | null>;
  save(courseId: CourseId, lessonId: string, quizNo: number, value: Quiz, expectedRevision: number | null, signal?: AbortSignal): Promise<RepositorySnapshot<Quiz>>;
  delete(courseId: CourseId, lessonId: string, quizNo: number, expectedRevision: number | null, signal?: AbortSignal): Promise<void>;
}

export type CourseLectureEnvelope = LectureView;

export interface CourseStoreOptions {
  readonly courses: CourseRepository<Course>;
  readonly quizzes: CourseQuizRepositoryLike;
  readonly lectures: LectureRepository<CourseLectureEnvelope>;
  readonly study: StudyRepository<StudyRecord>;
  readonly vault: Vault;
  readonly deleteFile: (file: TFile) => Promise<void>;
  readonly paths: VaultPaths;
  readonly events?: GrindEventBus;
  readonly now?: () => Date;
  readonly random?: () => number;
  readonly idSuffix?: () => string;
}

export interface CourseDetail {
  readonly course: Course;
  readonly revision: number;
  readonly quizzes: readonly Quiz[];
  readonly view: CourseView;
  readonly study?: StudyRecord | undefined;
  readonly topic: StudyTopic;
  readonly boards: ReadonlyMap<string, LectureView>;
}

export interface StartCourseInput {
  readonly sessionId: CourseId;
  readonly kind: CourseKind;
  readonly topic: string;
  readonly brief?: string | undefined;
  readonly locale: 'zh' | 'en';
  readonly textbooks?: boolean | undefined;
  readonly source?: CourseSource | undefined;
  readonly books?: CourseBook[] | undefined;
  readonly exam?: CourseExam | undefined;
}

const inOrder = (lessons: PlanLesson[]): PlanLesson[] =>
  tidyUnits(lessons.map((lesson, i) => [lesson, i] as const).sort(([a, i], [b, j]) => a.day - b.day || i - j).map(([lesson]) => lesson));

export class CourseStore {
  readonly #requestedFigure = new Set<string>();
  #queue: Promise<unknown> = Promise.resolve();
  readonly #courseCache = new Map<string, Course>();
  readonly #studyCache = new Map<string, StudyRecord>();
  readonly #now: () => Date;
  readonly #random: () => number;
  readonly #idSuffix: () => string;
  #readyPromise: Promise<void> | undefined;

  constructor(private readonly deps: CourseStoreOptions) {
    this.#now = deps.now ?? (() => new Date());
    this.#random = deps.random ?? Math.random;
    this.#idSuffix = deps.idSuffix ?? (() => crypto.randomUUID().replace(/-/g, '').slice(0, 8));
  }

  ready(): Promise<void> {
    this.#readyPromise ??= (async () => {
      const [courses, studies] = await Promise.all([this.deps.courses.list(), this.deps.study.list()]);
      for (const course of courses) this.#courseCache.set(course.sessionId, course);
      for (const record of studies) this.#studyCache.set(record.sessionId, record);
    })();
    return this.#readyPromise;
  }

  has(sessionId: string): boolean {
    return this.#courseCache.has(sessionId);
  }

  getCachedCourse(sessionId: string): Course | undefined {
    return this.#courseCache.get(sessionId);
  }

  getCachedStudy(sessionId: string): StudyRecord | undefined {
    return this.#studyCache.get(sessionId);
  }

  sessionIds(): string[] {
    return [...this.#courseCache.keys()];
  }

  private nowIso(): string {
    return this.#now().toISOString();
  }

  private write<T>(task: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(task, task);
    this.#queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private emitCourse(courseId: string, revision: number, source: 'local' | 'tool' = 'local'): void {
    this.deps.events?.emit('course:updated', { courseId: courseId as CourseId, revision, source });
  }

  private emitRoute(courseId: string, revision: number): void {
    this.deps.events?.emit('route:updated', { courseId: courseId as CourseId, revision });
  }

  async listQuizzes(sessionId: string, signal?: AbortSignal): Promise<Quiz[]> {
    const prefix = `${this.deps.paths.quizzesDir(sessionId as CourseId)}/`;
    const refs = this.deps.vault
      .getFiles()
      .map((file) => file.path)
      .filter((path) => path.startsWith(prefix))
      .map((path) => path.slice(prefix.length))
      .flatMap((name) => {
        const match = /^(l\d+)-(\d+)\.json$/.exec(name);
        return match && match[1] && match[2] ? [{ lessonId: match[1], quizNo: Number(match[2]) }] : [];
      });
    const loaded = await Promise.all(refs.map((ref) => this.deps.quizzes.load(sessionId as CourseId, ref.lessonId, ref.quizNo, signal)));
    return loaded
      .filter((snap): snap is RepositorySnapshot<Quiz> => snap !== null && snap.value.sessionId === sessionId)
      .map((snap) => snap.value)
      .sort((a, b) => a.lessonId.localeCompare(b.lessonId, undefined, { numeric: true }) || a.no - b.no);
  }

  async getQuiz(sessionId: string, lessonId: string, no: number, signal?: AbortSignal): Promise<RepositorySnapshot<Quiz> | null> {
    return this.deps.quizzes.load(sessionId as CourseId, lessonId, no, signal);
  }

  async loadBoard(sessionId: string, lessonId: string): Promise<LectureView | undefined> {
    const snap = await this.deps.lectures.load(sessionId as CourseId, lessonId);
    return snap?.value;
  }

  async saveBoard(sessionId: string, lessonId: string, value: LectureView, expectedRevision: number | null): Promise<number> {
    const parsed = await this.deps.lectures.save(sessionId as CourseId, lessonId, value, expectedRevision);
    this.deps.events?.emit('lecture:updated', { courseId: sessionId as CourseId, lessonId, revision: parsed.revision });
    return parsed.revision;
  }

  private async buildDetail(course: Course, revision: number, signal?: AbortSignal): Promise<CourseDetail> {
    this.#courseCache.set(course.sessionId, course);
    const quizzes = await this.listQuizzes(course.sessionId, signal);
    const boards = new Map<string, LectureView>();
    const planned = course.plan?.lessons ?? [];
    await Promise.all(
      planned.map(async (lesson) => {
        const board = await this.loadBoard(course.sessionId, lesson.id);
        if (board) boards.set(lesson.id, board);
      }),
    );
    const tellings = (id: string): LectureView[] => {
      const board = boards.get(id);
      return board ? tellingsOf(board) : [];
    };
    const view = courseView({
      course,
      quizzes,
      lectureOf: (id) => tellings(id).at(-1),
      pastOf: (id) => tellings(id).slice(0, -1),
    });
    const studySnap = await this.deps.study.load(course.sessionId);
    const study = studySnap?.value ?? this.#studyCache.get(course.sessionId);
    if (study) this.#studyCache.set(study.sessionId, study);
    const summarized = summarizeTopic({ sessionId: course.sessionId, mode: 'course', record: study, lecture: undefined, goal: undefined, course: view });
    const topic: StudyTopic = summarized
      ? arranged(summarized, study)
      : { sessionId: course.sessionId, title: course.topic, locale: course.locale, mode: 'course', lastAt: course.createdAt, teach: null, review: null, course: null };
    return { course, revision, quizzes, view, ...(study ? { study } : {}), topic, boards };
  }

  async detail(sessionId: string, signal?: AbortSignal): Promise<CourseDetail | undefined> {
    const snap = await this.deps.courses.load(sessionId as CourseId, signal);
    if (!snap) return undefined;
    return this.buildDetail(snap.value, snap.revision, signal);
  }

  async view(sessionId: string, signal?: AbortSignal): Promise<CourseView | undefined> {
    return (await this.detail(sessionId, signal))?.view;
  }

  async needDetail(sessionId: string, signal?: AbortSignal): Promise<CourseDetail> {
    const found = await this.detail(sessionId, signal);
    if (!found) throw new GrindError('not_found', 'this conversation has no course');
    return found;
  }

  async need(sessionId: string, signal?: AbortSignal): Promise<CourseView> {
    return (await this.needDetail(sessionId, signal)).view;
  }

  needLesson(view: CourseView, lessonId: string): LessonView {
    const lesson = view.lessons.find(({ id }) => id === lessonId);
    if (!lesson) throw new GrindError('not_found', `no lesson "${lessonId}" on the route`);
    return lesson;
  }

  async listDetails(signal?: AbortSignal): Promise<CourseDetail[]> {
    await this.ready();
    const list = await this.deps.courses.list(signal);
    const snaps = await Promise.all(list.map((course) => this.deps.courses.load(course.sessionId as CourseId, signal)));
    const details = await Promise.all(
      snaps.filter((s): s is RepositorySnapshot<Course> => s !== null).map((s) => this.buildDetail(s.value, s.revision, signal)),
    );
    return details.sort((a, b) => b.topic.lastAt.localeCompare(a.topic.lastAt));
  }

  async listCourses(signal?: AbortSignal): Promise<readonly Course[]> {
    await this.ready();
    const courses = await this.deps.courses.list(signal);
    for (const course of courses) this.#courseCache.set(course.sessionId, course);
    return courses;
  }

  async listStudies(signal?: AbortSignal): Promise<readonly StudyRecord[]> {
    await this.ready();
    const records = await this.deps.study.list(signal);
    for (const record of records) this.#studyCache.set(record.sessionId, record);
    return records;
  }

  async start(input: StartCourseInput, signal?: AbortSignal): Promise<CourseDetail> {
    return this.write(async () => {
      const existing = await this.deps.courses.load(input.sessionId, signal);
      if (existing) throw new GrindError('conflict', 'this conversation already has a course');
      const now = this.nowIso();
      const offer = input.textbooks && !input.books?.length && !input.exam && input.kind !== 'paper' && !input.source;
      const draft: Course = {
        v: 1,
        sessionId: input.sessionId,
        kind: input.kind,
        topic: input.topic.slice(0, 300),
        ...(input.brief ? { brief: input.brief.trim().slice(0, 300) } : {}),
        locale: input.locale,
        createdAt: now,
        rounds: [],
        lastLesson: 0,
        ...(input.source ? { source: input.source } : {}),
        ...(input.books ? { books: input.books } : {}),
        ...(input.exam ? { exam: input.exam } : {}),
        ...(offer ? { textbooks: { step: 'ask' as const } } : {}),
      };
      const saved = await this.deps.courses.save(input.sessionId, CourseSchema.parse(draft), null, signal);
      this.#courseCache.set(input.sessionId, saved.value);
      const studyExisting = await this.deps.study.load(input.sessionId, signal);
      if (!studyExisting) {
        const record: StudyRecord = { v: 1, sessionId: input.sessionId, mode: 'course', openedAt: now };
        await this.deps.study.save(input.sessionId, record, null, signal);
        this.#studyCache.set(input.sessionId, record);
      }
      const detail = await this.buildDetail(saved.value, saved.revision, signal);
      this.emitCourse(input.sessionId, saved.revision);
      return detail;
    });
  }

  private async patch(
    sessionId: string,
    change: (view: CourseView) => Partial<Course> | Promise<Partial<Course>>,
    origin: 'local' | 'tool' = 'local',
    signal?: AbortSignal,
  ): Promise<CourseDetail> {
    return this.write(async () => {
      const current = await this.deps.courses.load(sessionId as CourseId, signal);
      if (!current) throw new GrindError('not_found', 'this conversation has no course');
      const beforeView = await this.buildDetail(current.value, current.revision, signal);
      const partial = await change(beforeView.view);
      const next = { ...current.value, ...partial };
      const saved = await this.deps.courses.save(sessionId as CourseId, next, current.revision, signal);
      this.#courseCache.set(saved.value.sessionId, saved.value);
      this.emitCourse(sessionId, saved.revision, origin);
      if (partial.plan !== undefined || ('plan' in partial && next.plan !== current.value.plan)) {
        this.emitRoute(sessionId, saved.revision);
      }
      return this.buildDetail(saved.value, saved.revision, signal);
    });
  }

  change(sessionId: string, make: (view: CourseView) => Partial<Course> | Promise<Partial<Course>>, origin: 'local' | 'tool' = 'local', signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, make, origin, signal);
  }

  saveDraft(sessionId: string, draft: DraftBook[], signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course: { textbooks }, phase }) => {
      if (phase !== 'textbooks' || !textbooks || textbooks.step === 'ask') throw new GrindError('conflict', 'the learner is not choosing books');
      return { textbooks: { ...textbooks, draft } };
    }, 'local', signal);
  }

  chooseBooks(
    sessionId: string,
    choice: 'own' | 'find' | 'use' | 'skip' | 'revise',
    books?: CourseBook[],
    topic?: string,
    signal?: AbortSignal,
  ): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course, phase }) => {
      if (choice === 'revise') {
        const selection = course.textbooks;
        if (phase !== 'planning' || selection?.step !== 'use' || course.plan || !course.books) throw new GrindError('conflict', 'the selection is closed');
        return { books: undefined, textbooks: { ...selection, step: selection.cards ? 'find' : 'own', draft: course.books.map(draftOf), read: undefined } };
      }
      if (phase !== 'textbooks' || !course.textbooks || course.books || course.exam || course.plan || course.confirmedAt) {
        throw new GrindError('conflict', 'the learner is not choosing books');
      }
      if (choice === 'use' && !books?.length) throw new GrindError('validation', 'choose chapters first');
      return {
        textbooks: {
          ...course.textbooks,
          step: choice,
          draft: choice === 'own' || choice === 'find' ? course.textbooks.draft : undefined,
        },
        ...(choice === 'use' ? { books } : {}),
        ...(choice === 'find' && topic ? { textbooks: { ...course.textbooks, step: 'find', topic } } : {}),
      };
    }, 'local', signal);
  }

  async recordReading(sessionId: string, id: string): Promise<void> {
    await this.patch(sessionId, ({ course }) => {
      const selection = course.textbooks;
      if (selection?.step !== 'use' || course.plan || selection.read?.includes(id) || !course.books?.some((book) => book.id === id)) return {};
      return { textbooks: { ...selection, read: [...new Set([...(selection.read ?? []), id])] } };
    });
  }

  setWay(sessionId: string, change: { way?: string | null | undefined; learn?: string | null | undefined }): Promise<CourseDetail> {
    return this.patch(sessionId, () => ({
      ...(change.way !== undefined ? { way: change.way === null ? undefined : parseInput(WaySchema, change.way) } : {}),
      ...(change.learn !== undefined ? { learn: change.learn === null ? undefined : parseInput(WaySchema, change.learn) } : {}),
    }));
  }

  setBasics(sessionId: string, basics: Told[], ways: { way?: string | undefined; learn?: string | undefined } = {}, signal?: AbortSignal): Promise<CourseDetail> {
    const parsedBasics = parseInput(BasicsSchema, basics);
    return this.patch(sessionId, ({ course }) => {
      if (course.basics) throw new GrindError('conflict', 'these questions are already answered');
      const rounds = isNewcomer({ ...course, basics: parsedBasics })
        ? course.rounds.flatMap((round) => {
            const questions = round.answers ? round.questions : forNewcomer(round.questions);
            return questions.length > 0 ? [{ ...round, questions }] : [];
          })
        : course.rounds;
      return {
        basics: parsedBasics,
        rounds,
        ...(ways.way === undefined ? {} : { way: parseInput(WaySchema, ways.way) }),
        ...(ways.learn === undefined ? {} : { learn: parseInput(WaySchema, ways.learn) }),
      };
    }, 'local', signal);
  }

  ask(sessionId: string, questions: Course['rounds'][number]['questions'], signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course, phase, asking }) => {
      if (phase === 'textbooks') throw new GrindError('conflict', 'the learner is choosing a textbook; stop and wait');
      if (phase === 'picking') throw new GrindError('conflict', 'the learner is choosing from the topics; stop and wait');
      if (wantsGauge(course) && (!course.exam || course.exam.topics)) {
        throw new GrindError(
          'conflict',
          course.gauge
            ? 'the learner is going through the memory check; stop and wait'
            : 'this course reviews what was learned before: call course_gauge instead, one question for each block',
        );
      }
      if (phase !== 'asking' && phase !== 'planning') throw new GrindError('conflict', 'the route already exists; do not ask intake questions now');
      if (asking) throw new GrindError('conflict', 'your earlier questions are still waiting for answers; stop and wait');
      if (course.exam && !course.exam.picked) {
        throw new GrindError(
          'conflict',
          course.exam.topics ? 'the learner is choosing from the topics; stop and wait' : 'sort the questions of the past papers with course_topics first; the learner answers by choosing from the topics',
        );
      }
      if (course.intakeSkippedAt) throw new GrindError('conflict', 'the learner skipped the remaining questions; plan the route now');
      if (course.rounds.length >= MAX_ROUNDS) throw new GrindError('conflict', `you have already asked ${MAX_ROUNDS} times; plan the route with what you know`);
      const fit = (isNewcomer(course) ? forNewcomer(questions) : questions).map((question) => withWayOut(question, course.locale));
      if (fit.length === 0) {
        throw new GrindError('conflict', 'nothing was shown: the learner says they have never learned this, so do not ask what they know. Plan the route now, from the very first step');
      }
      return { rounds: [...course.rounds, { id: `r-${this.#idSuffix()}`, askedAt: this.nowIso(), questions: fit }] };
    }, 'tool', signal);
  }

  setExam(sessionId: string, exam: CourseExam, signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course }) => {
      if (!course.exam) throw new GrindError('conflict', 'the learner brought no past papers');
      if (course.exam.picked) throw new GrindError('conflict', 'the learner has already chosen from the topics; they can move a question themselves');
      return { exam, gauge: undefined };
    }, 'tool', signal);
  }

  moveQuestion(sessionId: string, id: string, from: string | undefined, to: string | undefined): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course }) => {
      const exam = course.exam && moveExamQuestion(course.exam, id, from, to);
      if (!exam) throw new GrindError('validation', 'no such question or topic');
      return { exam };
    });
  }

  pickTopics(sessionId: string, pickedIds: readonly string[]): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course, phase }) => {
      if (phase === 'asking' || !course.exam?.topics) throw new GrindError('conflict', 'there is nothing to choose from now');
      const known = pilesOf(course.exam).map(({ topic }) => topic.id);
      const own = known.filter((id) => pickedIds.includes(id));
      if (own.length === 0) throw new GrindError('validation', 'choose at least one topic');
      return { exam: { ...course.exam, picked: own } };
    });
  }

  skipIntake(sessionId: string, roundId?: string, answers: readonly (string | null)[] = [], signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, (view) => skipRemaining(view, roundId, answers, this.nowIso()), 'local', signal);
  }

  answerRound(sessionId: string, roundId: string, answers: readonly (string | null)[], signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course }) => {
      const round = course.rounds.find(({ id }) => id === roundId);
      if (!round) throw new GrindError('not_found', 'no such questions');
      if (round.answers) throw new GrindError('conflict', 'these questions are already answered');
      if (answers.length !== round.questions.length) throw new GrindError('validation', 'answer every question, or leave it as null');
      return {
        rounds: course.rounds.map((item) =>
          item === round ? { ...round, answers: [...answers], answeredAt: this.nowIso() } : item,
        ),
      };
    }, 'local', signal);
  }

  setPlan(sessionId: string, args: PlanArgs, signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, (view) => {
      requireIntake(view);
      const { course, lessons: now } = view;
      const lessons = walkedForPlan(course, args.lessons);
      const started = new Set(now.flatMap(({ id, started: begun }) => (begun ? [id] : [])));
      const adding = args.after !== undefined || args.instead_of !== undefined;
      if (adding && !course.plan) throw new GrindError('conflict', 'there is no route yet, so leave out "after" and "instead_of" and send all of it');
      const kept = (course.plan?.lessons ?? []).filter(({ id }) => (adding ? !args.instead_of?.includes(id) : started.has(id)));
      if (kept.length + lessons.length > MAX_LESSONS) throw new GrindError('validation', `at most ${MAX_LESSONS} lessons in all`);
      const loose = adding ? -1 : lessons.findIndex(({ unit }) => !unit);
      if (kept.length + lessons.length > UNIT_FREE && loose >= 0) {
        throw new GrindError('validation', `lesson ${loose + 1} has no unit. With more than ${UNIT_FREE} lessons, group them: give every lesson the name of its unit`);
      }
      if (course.textbooks?.step === 'use' && !adding && lessons.some((lesson) => lesson.kind !== 'test' && !lesson.pages)) {
        throw new GrindError('validation', 'give the selected sheets in "pages" for each lesson');
      }
      checkPages(course.books, lessons, adding || course.exam !== undefined || course.books?.some(({ article }) => article) === true);
      if (!course.plan && course.textbooks?.step === 'use') {
        const missing = course.books?.find(({ id }) => !course.textbooks?.read?.includes(id));
        if (missing) throw new GrindError('conflict', `Read the chosen pages with book_read first. No readable text or image yet for ${missing.id}`);
      }
      checkTopics(course.exam, lessons, kept);
      let last = course.lastLesson;
      const rev = (course.plan?.rev ?? 0) + 1;
      if (adding) {
        const route = addLessons(course.plan!.lessons, started, lessons.map((lesson) => ({ id: `l${(last += 1)}`, ...lesson })), args, course.kind === 'review');
        if (typeof route === 'string') throw new GrindError('validation', route);
        checkStart(view, route);
        return { plan: { rev, note: args.note, lessons: route, by: 'tutor' as const, rules: course.plan!.rules }, lastLesson: last };
      }
      const floor = Math.max(1, ...kept.map(({ day }) => day));
      const added = inOrder(lessons.map((lesson) => ({ id: `l${(last += 1)}`, ...lesson, day: Math.max(floor, lesson.day) })));
      const route = tidyUnits([...kept, ...added]);
      checkStart(view, route);
      return { plan: { rev, note: args.note, lessons: route, by: 'tutor' as const, rules: ROUTE_RULES }, lastLesson: last };
    }, 'tool', signal);
  }

  keepPlan(sessionId: string): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course }) => {
      if (!course.plan) throw new GrindError('conflict', 'there is no route yet');
      return { plan: { ...course.plan, rules: ROUTE_RULES } };
    });
  }

  editPlan(sessionId: string, rev: number | undefined, edits: readonly LessonEdit[], signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course, lessons: now }) => {
      if (!course.plan) throw new GrindError('conflict', 'there is no route yet');
      if (rev !== undefined && course.plan.rev !== rev) throw new GrindError('conflict', 'the route has changed; read it again');
      const ids = edits.flatMap(({ id }) => id ?? []);
      if (new Set(ids).size !== ids.length || ids.some((id) => !now.some((lesson) => lesson.id === id))) {
        throw new GrindError('validation', 'unknown or repeated lesson');
      }
      if (now.some(({ id, started }) => started && !ids.includes(id))) {
        throw new GrindError('validation', 'a lesson that has started cannot be removed');
      }
      let last = course.lastLesson;
      const lessons = edits.map(({ id, ...edit }): PlanLesson => {
        const before = now.find((lesson) => lesson.id === id);
        return {
          ...edit,
          id: id ?? `l${(last += 1)}`,
          kind: before?.kind ?? edit.kind ?? 'lesson',
          ...(before?.pages ? { pages: before.pages } : {}),
          ...(before?.exam ? { exam: before.exam } : {}),
          ...(before?.depth ? { depth: before.depth } : {}),
          ...(before?.pace ? { pace: before.pace } : {}),
          ...(before?.blocks ? { blocks: before.blocks } : {}),
        };
      });
      return { plan: { ...course.plan, rev: course.plan.rev + 1, lessons: inOrder(lessons), by: 'learner' as const }, lastLesson: last };
    }, 'local', signal);
  }

  confirm(sessionId: string, rev: number | undefined, startOn: string, signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course, phase }) => {
      if (phase !== 'draft') throw new GrindError('conflict', 'there is no draft to confirm');
      if (rev !== undefined && course.plan?.rev !== rev) throw new GrindError('conflict', 'the route has changed; read it again');
      if (course.kind === 'paper' && !course.books?.some(({ article }) => article) && !course.source && !(course.books && course.books.length > 0)) {
        throw new GrindError('conflict', 'put the paper in first');
      }
      return { confirmedAt: this.nowIso(), startOn };
    }, 'local', signal);
  }

  open(sessionId: string, lessonId: string, intent?: 'again' | 'rest' | 'quiz', signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, ({ course, lessons }) => {
      const lesson = lessons.find((one) => one.id === lessonId);
      if (!lesson) throw new GrindError('not_found', `no lesson "${lessonId}" on the route`);
      if (course.confirmedAt === undefined) throw new GrindError('conflict', 'confirm the route first');
      const reset = course.open !== lessonId || intent === 'again' || intent === 'rest';
      const wants = intent === 'quiz' && lesson.kind === 'lesson' && lesson.quiz?.done !== false;
      return {
        open: lessonId,
        ...(reset && course.checking ? { checking: undefined } : {}),
        ...(wants ? { quizRequest: { lessonId, after: lesson.quiz?.no ?? 0 } } : reset && course.quizRequest ? { quizRequest: undefined } : {}),
      };
    }, 'local', signal);
  }

  setChecking(sessionId: string, lessonId: string, pauses: string[]): Promise<CourseDetail> {
    return this.patch(sessionId, () => ({ checking: { lessonId, pauses }, quizRequest: undefined }));
  }

  addQuiz(sessionId: string, args: QuizArgs, signal?: AbortSignal): Promise<{ detail: CourseDetail; quiz: Quiz; workSaved: boolean }> {
    return this.write(async () => {
      const cleanQuestions = readable(args.questions);
      const current = await this.deps.courses.load(sessionId as CourseId, signal);
      if (!current) throw new GrindError('not_found', 'this conversation has no course');
      const beforeDetail = await this.buildDetail(current.value, current.revision, signal);
      const { course, lessons } = beforeDetail.view;
      const lesson = lessons.find((one) => one.id === args.lesson);
      if (!lesson) throw new GrindError('not_found', `no lesson "${args.lesson}" on the route`);
      const places = course.checking?.lessonId === args.lesson ? course.checking.pauses : [];
      const waiting = lesson.quiz !== undefined && !lesson.quiz.done;
      const check = places.length > 0 && (waiting || cleanQuestions.some(({ place }) => place !== undefined));
      const requested = !check && requestedQuiz(course, lesson);
      if (check) {
        const invalid = placeProblems(places.length, cleanQuestions);
        if (invalid.length) throw new GrindError('validation', `the learner asked to be tested only on the places where they paused. ${invalid.join('; ')}`);
      } else if (waiting) {
        throw new GrindError('conflict', `lesson ${args.lesson} already has a quiz the learner has not finished; stop and wait`);
      } else if (lesson.kind !== 'test' && !requested) {
        const pending = lessons.find((one) => (one.id === args.lesson || one.id === course.open) && one.waitingForAnswer);
        if (pending) {
          throw new GrindError('conflict', `lesson ${pending.id} has a pending question or answer. Follow the current lesson state and wait to make a quiz.`);
        }
      }
      const problems = quizProblems(beforeDetail.view, lesson, cleanQuestions);
      const { work, work_circuit: circuit, work_figure: drawing } = args;
      const setsWork = work !== undefined && !check && !lesson.work && takesWork(course, lesson);
      const drawn = readFigure(setsWork ? drawing : undefined);
      if (setsWork) {
        if (circuit && drawing) problems.push('Choose either work_circuit or work_figure.');
        if (drawing) problems.push(...drawn.problems.map(text => 'work_' + text));
        else problems.push(...workFigureProblems(work, circuit).map(text => 'work_circuit: ' + text));
      }
      if (problems.length) throw new GrindError('validation', problems.join('; '));
      const requestKey = sessionId + ':' + args.lesson;
      const missing = this.#requestedFigure.has(requestKey) ? [] : undrawn(setsWork ? args : { lesson: args.lesson, questions: cleanQuestions });
      if (missing.length) {
        this.#requestedFigure.add(requestKey);
        throw new GrindError('validation', missing.join('. ') + '. Attach figure or work_figure. If the words alone suffice, resend unchanged.');
      }
      const existingQuizzes = await this.listQuizzes(sessionId, signal);
      const no = Math.max(0, ...existingQuizzes.filter((quiz) => quiz.lessonId === args.lesson).map((quiz) => quiz.no)) + 1;
      const now = this.nowIso();
      const quiz: Quiz = {
        v: 1,
        sessionId,
        lessonId: args.lesson,
        no,
        createdAt: now,
        answers: [],
        questions: asked(beforeDetail.view, lesson, cleanQuestions, (options) => defaultShuffled(options, this.#random), check ? places : undefined),
      };
      const homework = setsWork ? WorkSchema.parse(newWork(sessionId, args.lesson, work, { circuit, figure: drawn.figure }, now)) : undefined;
      const quizSnap = await this.deps.quizzes.save(sessionId as CourseId, args.lesson, no, QuizSchema.parse(quiz), null, signal);
      let courseSnap = current;
      if (check || requested || homework) {
        const nextCourse: Course = {
          ...course,
          ...(check ? { checking: undefined } : requested ? { quizRequest: undefined } : {}),
          ...(homework ? { works: [...(course.works ?? []), homework] } : {}),
        };
        try {
          courseSnap = await this.deps.courses.save(sessionId as CourseId, nextCourse, current.revision, signal);
        } catch (error) {
          // A failed course revision must not leave an orphaned, unanswerable quiz.
          await this.deps.quizzes.delete(sessionId as CourseId, args.lesson, no, quizSnap.revision);
          throw error;
        }
      }
      this.#requestedFigure.delete(requestKey);
      const courseRevision = courseSnap.revision;
      const detail = await this.buildDetail(courseSnap.value, courseRevision, signal);
      this.deps.events?.emit('quiz:updated', { courseId: sessionId as CourseId, lessonId: args.lesson, quizNo: no, revision: quizSnap.revision });
      this.emitCourse(sessionId, courseRevision, 'tool');
      return { detail, quiz, workSaved: !!homework };
    });
  }

  changeWork(sessionId: string, lessonId: string, change: (work: Work) => Work, signal?: AbortSignal, origin: 'local' | 'tool' = 'local'): Promise<CourseDetail> {
    return this.patch(sessionId, (view) => {
      const { work } = this.needLesson(view, lessonId);
      if (!work) throw new GrindError('not_found', 'this lesson has no homework');
      const updated = WorkSchema.parse(change(work));
      return { works: view.course.works?.map(one => one.lessonId === lessonId ? updated : one) };
    }, origin, signal);
  }

  switchWork(sessionId: string, on: boolean, signal?: AbortSignal): Promise<CourseDetail> {
    return this.patch(sessionId, () => ({ homework: on }), 'local', signal);
  }

  answerQuizStep(sessionId: string, lessonId: string, no: number, choices: readonly (Picked | null)[], signal?: AbortSignal, index?: number) {
    return this.changeQuiz(sessionId, lessonId, no, (quiz) => {
      if (!choices.length) throw new GrindError('validation', 'an answer is required');
      if (quiz.answers.length + choices.length > quiz.questions.length) {
        throw new GrindError('conflict', 'more answers than remaining questions; refresh the quiz');
      }
      const first = index ?? quiz.answers.length;
      return choices.reduce<Quiz>((current, choice, i) => answerOne(current, first + i, choice, this.nowIso()), quiz);
    }, signal);
  }

  skipQuizStep(sessionId: string, lessonId: string, no: number, index: number, signal?: AbortSignal) {
    return this.changeQuiz(sessionId, lessonId, no, quiz => skipOne(quiz, index), signal);
  }

  private changeQuiz(
    sessionId: string, lessonId: string, no: number, change: (quiz: Quiz) => Quiz, signal?: AbortSignal,
  ): Promise<{ detail: CourseDetail; quiz: Quiz; quizRevision: number }> {
    return this.write(async () => {
      const snap = await this.deps.quizzes.load(sessionId as CourseId, lessonId, no, signal);
      if (!snap) throw new GrindError('not_found', 'no such quiz');
      const quiz = change(snap.value);
      const saved = await this.deps.quizzes.save(sessionId as CourseId, lessonId, no, QuizSchema.parse(quiz), snap.revision, signal);
      const courseSnap = await this.deps.courses.load(sessionId as CourseId, signal);
      const courseRevision = courseSnap?.revision ?? 1;
      this.deps.events?.emit('quiz:updated', { courseId: sessionId as CourseId, lessonId, quizNo: no, revision: saved.revision });
      this.emitCourse(sessionId, courseRevision);
      if (saved.value.answeredAt && saved.value.answers.length === saved.value.questions.length) {
        this.deps.events?.emit('recall:updated', { revision: courseRevision });
      }
      const detail = await this.buildDetail(courseSnap?.value ?? (await this.needDetail(sessionId)).course, courseRevision, signal);
      return { detail, quiz: saved.value, quizRevision: saved.revision };
    });
  }

  async eraseQuizzesAndCourse(sessionId: string, signal?: AbortSignal): Promise<void> {
    return this.write(async () => {
      const courseSnap = await this.deps.courses.load(sessionId as CourseId, signal);
      if (courseSnap) {
        const quizzes = await this.listQuizzes(sessionId, signal);
        for (const quiz of quizzes) {
          const quizSnap = await this.getQuiz(sessionId, quiz.lessonId, quiz.no, signal);
          if (quizSnap) await this.deps.quizzes.delete(sessionId as CourseId, quiz.lessonId, quiz.no, quizSnap.revision, signal);
        }
        await this.deps.courses.delete(sessionId as CourseId, courseSnap.revision, signal);
        this.#courseCache.delete(sessionId);
        this.emitCourse(sessionId, courseSnap.revision);
      }
    });
  }

  async hardDeleteAllFiles(sessionId: string, signal?: AbortSignal): Promise<void> {
    const dirPrefix = `${this.deps.paths.courseDir(sessionId as CourseId)}/`;
    const files: TFile[] = this.deps.vault.getFiles().filter((file) => file.path.startsWith(dirPrefix));
    for (const file of files) {
      await this.deps.deleteFile(file);
    }
    const studySnap = await this.deps.study.load(sessionId);
    if (studySnap) await this.deps.study.delete(sessionId, studySnap.revision, signal);
    this.#studyCache.delete(sessionId);
  }
}
