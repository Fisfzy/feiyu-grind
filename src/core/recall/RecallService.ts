import type { RecallAnswerResult, StandaloneCallContext } from '@/contracts/controller';
import { GrindError } from '@/contracts/errors';
import type { GrindEventBus } from '@/contracts/events';
import type { CourseId } from '@/contracts/ids';
import type { RecallRepository } from '@/contracts/repositories';
import type { CourseStore } from '@/core/course/CourseStore';
import { copyCircuit, copyLab } from '@/core/model/circuit/plan';
import { localDay } from '@/core/model/course/types';
import { pointsByPlace } from '@/core/model/options';
import type { Planned, RecallCard, RecallRecord, RecallReply, RecallView } from '@/core/model/recall';
import { CARDS_MAX, comingUp, dueToday, planRecall, RecallSchema, turnAfter } from '@/core/model/recall';

export interface RecallServiceOptions {
  readonly repository: RecallRepository<RecallRecord[]>;
  readonly courses: CourseStore;
  readonly events?: GrindEventBus;
  readonly now?: () => Date;
  readonly onAnswer?: (count: number) => Promise<void> | void;
}

export class RecallService {
  private readonly repo: RecallRepository<RecallRecord[]>;
  private readonly courseStore: CourseStore;
  private readonly events: GrindEventBus | undefined;
  private readonly now: () => Date;
  private readonly onAnswer: ((count: number) => Promise<void> | void) | undefined;
  private readonly records = new Map<string, RecallRecord>();
  private readonly lastReplies = new Map<string, RecallReply>();
  private queue: Promise<unknown> = Promise.resolve();
  private readyPromise: Promise<void> | undefined;

  constructor(options: RecallServiceOptions) {
    this.repo = options.repository;
    this.courseStore = options.courses;
    this.events = options.events;
    this.now = options.now ?? (() => new Date());
    this.onAnswer = options.onAnswer;
  }

  ready(): Promise<void> {
    this.readyPromise ??= (async () => {
      const snap = await this.repo.load();
      for (const record of snap?.value ?? []) this.records.set(record.id, record);
    })();
    return this.readyPromise;
  }

  private today(now?: Date): string {
    return localDay(now ?? this.now());
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async planned(signal?: AbortSignal): Promise<Planned[]> {
    await this.courseStore.ready();
    const [courses, studies] = await Promise.all([this.courseStore.listCourses(signal), this.courseStore.listStudies(signal)]);
    const studyById = new Map(studies.map((s) => [s.sessionId, s]));
    const quizzes = await Promise.all(
      courses
        .filter((course) => {
          const study = studyById.get(course.sessionId);
          return !study?.away && !study?.deletedAt;
        })
        .map((course) => this.courseStore.listQuizzes(course.sessionId, signal)),
    );
    return quizzes.flatMap((list) => planRecall(list, (id) => this.records.get(id))).filter((p) => {
      const study = studyById.get(p.quiz.sessionId);
      return !study?.away && !study?.deletedAt;
    });
  }

  private async topicTitle(sessionId: string, signal?: AbortSignal): Promise<{ topic: string; lessons: Map<string, string> }> {
    const detail = await this.courseStore.detail(sessionId, signal);
    return {
      topic: detail?.topic.title ?? '',
      lessons: new Map((detail?.view.lessons ?? []).map((lesson) => [lesson.id, lesson.title])),
    };
  }

  async view(today?: string, signal?: AbortSignal): Promise<RecallView> {
    await this.ready();
    const day = today ?? this.today();
    const planned = await this.planned(signal);
    const due = dueToday(planned, day).slice(0, CARDS_MAX);
    const courseIds = [...new Set([...due.map((p) => p.quiz.sessionId), ...comingUp(planned, day).map((c) => c.sessionId)])];
    const meta = new Map(await Promise.all(courseIds.map(async (id) => [id, await this.topicTitle(id, signal)] as const)));
    const cards: RecallCard[] = due.map(({ id, quiz, index }) => {
      const question = quiz.questions[index]!;
      const { sessionId, lessonId } = quiz;
      const lesson = meta.get(sessionId)?.lessons.get(lessonId) ?? '';
      return {
        id,
        sessionId,
        lessonId,
        topic: meta.get(sessionId)?.topic ?? '',
        lesson,
        question: question.question,
        options: [...question.options],
        ...(question.lab ? { lab: copyLab(question.lab) } : {}),
        ...(question.circuit ? { circuit: copyCircuit(question.circuit, true) } : {}),
        ...(question.kept ? { fixed: true } : {}),
      };
    });
    return { today: day, cards, coming: comingUp(planned, day) };
  }

  async countDue(today?: string, signal?: AbortSignal): Promise<number> {
    await this.ready();
    const day = today ?? this.today();
    return dueToday(await this.planned(signal), day).length;
  }

  settled(sessionId: string, lessonId: string, no: number, index: number): boolean {
    return this.records.get(`${sessionId}--${lessonId}--${String(no)}-${String(index)}`)?.right === true;
  }

  lastReply(cardId: string): RecallReply | undefined {
    return this.lastReplies.get(cardId);
  }

  async forget(sessionId: string): Promise<void> {
    await this.ready();
    return this.enqueue(async () => {
      const snap = await this.repo.load();
      const kept = (snap?.value ?? []).filter((record) => record.sessionId !== sessionId);
      const removedIds = (snap?.value ?? []).filter((record) => record.sessionId === sessionId).map((r) => r.id);
      if (removedIds.length === 0) return;
      const saved = await this.repo.save(kept, snap?.revision ?? null);
      for (const id of removedIds) this.records.delete(id);
      this.events?.emit('recall:updated', { revision: saved.revision });
    });
  }

  async answer(id: string, choice: number | null, today?: string, signal?: AbortSignal): Promise<RecallReply | undefined> {
    await this.ready();
    return this.enqueue(async () => {
      const day = today ?? this.today();
      const planned = await this.planned(signal);
      const card = dueToday(planned, day).find((entry) => entry.id === id);
      const question = card?.quiz.questions[card.index];
      if (!card || !question) return undefined;
      if (choice !== null && (choice < 0 || choice >= question.options.length)) {
        throw new GrindError('validation', 'no such option');
      }
      const correct = choice === question.right;
      const turn = turnAfter(card.step, correct, day);
      const record: RecallRecord = RecallSchema.parse({ v: 1, id, sessionId: card.quiz.sessionId, ...turn });
      const snap = await this.repo.load(signal);
      const others = (snap?.value ?? []).filter((item) => item.id !== id);
      const saved = await this.repo.save([...others, record], snap?.revision ?? null, signal);
      this.records.set(id, record);
      const reply: RecallReply = {
        right: question.right,
        why: question.why,
        ...(question.lab ? { lab: copyLab(question.lab) } : {}),
        ...(question.circuit ? { circuit: copyCircuit(question.circuit) } : {}),
        correct,
        due: turn.due,
        ...(!question.kept && pointsByPlace(question.why, question.options.length) ? { astray: true } : {}),
      };
      this.lastReplies.set(id, reply);
      await this.onAnswer?.(1);
      this.events?.emit('recall:updated', { cardId: id, revision: saved.revision });
      return reply;
    });
  }

  async answerCard(cardId: string, choice: number, signal?: AbortSignal): Promise<RecallAnswerResult> {
    const reply = await this.answer(cardId, choice, undefined, signal);
    if (!reply) throw new GrindError('conflict', 'this question is not due today or has already been answered today');
    return { cardId, correct: reply.correct, due: reply.due };
  }

  servicePort(): (cardId: string, choice: number, call: StandaloneCallContext) => Promise<RecallAnswerResult> {
    return (cardId, choice, call) => this.answerCard(cardId, choice, call.signal);
  }

  cardsForCourse(courseId: CourseId): RecallRecord[] {
    return [...this.records.values()].filter((record) => record.sessionId === courseId);
  }
}
