import type { ZodType } from 'zod';
import { z } from 'zod';

import type {
  AnswerChoice,
  ControllerOperationResult,
  CourseCallContext,
  CreateCourseInput,
  CreateCourseResult,
  ExportLessonNotesResult,
  GrindController as IGrindController,
  GrindDomainRegistryHost,
  GrindServicePorts,
  OpenLessonResult,
  RecallAnswerResult,
  RouteLessonInput,
} from '../contracts/controller';
import { CreateCourseInputSchema, RouteLessonInputSchema } from '../contracts/controller';
import type { GrindDomainKey, GrindDomainMap, PartialGrindDomainMap } from '../contracts/controllerDomains';
import { GrindError, toGrindError } from '../contracts/errors';
import type { GrindEventBus, RunKind } from '../contracts/events';
import type { CourseId, RunId } from '../contracts/ids';
import { courseLessonKey, createCourseId, createRunId, LESSON_ID_PATTERN } from '../contracts/ids';
import type { Logger } from '../contracts/logger';

const OptionIndex = z.number().int().nonnegative();
const AnswerChoiceSchema = z.union([OptionIndex, z.array(OptionIndex).min(1).max(5), z.null()]);

interface ActiveRun {
  readonly runId: RunId;
  readonly controller: AbortController;
}

export interface DefaultGrindControllerOptions {
  readonly events: GrindEventBus;
  readonly logger: Logger;
  readonly getPorts: () => Partial<GrindServicePorts>;
  readonly createCourseId?: () => CourseId;
  readonly createRunId?: () => RunId;
}

export class DefaultGrindController implements IGrindController, GrindDomainRegistryHost {
  private readonly domains = new Map<GrindDomainKey, unknown>();
  private readonly activeRuns = new Map<CourseId, ActiveRun>();
  private readonly epochs = new Map<CourseId, number>();
  private readonly queues = new Map<CourseId, Promise<unknown>>();
  private readonly revisions = new Map<CourseId, number>();
  private disposed = false;

  constructor(private readonly options: DefaultGrindControllerOptions) {}

  async createCourse(input: CreateCourseInput, signal?: AbortSignal): Promise<CreateCourseResult> {
    this.assertActive();
    const parsed = parseSchema(CreateCourseInputSchema, input);
    return this.runWithRun('intake', null, signal, async (call) => {
      const port = requirePort(this.options.getPorts().createCourse);
      const result = await port(parsed, call);
      this.recordRevision(call.courseId, result.revision);
      this.options.events.emit('course:created', { courseId: call.courseId, revision: result.revision });
      return {
        courseId: call.courseId,
        revision: result.revision,
        ...(result.acpSessionId !== undefined ? { acpSessionId: result.acpSessionId } : {}),
        runId: call.runId,
      };
    });
  }

  async answerIntake(
    courseId: CourseId,
    roundId: string,
    answers: readonly (string | null)[],
    signal?: AbortSignal,
  ): Promise<ControllerOperationResult> {
    assertNonEmpty(roundId, 'roundId');
    // Review basics include both preference axes. Tutor rounds follow AskArgsSchema.
    parseSchema(z.array(z.union([z.string(), z.null()])).min(1).max(roundId === 'basics' ? 6 : 5), answers);
    return this.enqueueCourse(courseId, () =>
      this.runWithRun('intake', courseId, signal, async (call) => {
        const port = requirePort(this.options.getPorts().answerIntake);
        const result = await port(courseId, roundId, answers, call);
        this.recordRevision(courseId, result.revision);
        return { courseId, revision: result.revision, runId: call.runId };
      }),
    );
  }

  async updateRoute(
    courseId: CourseId,
    lessons: readonly RouteLessonInput[],
    signal?: AbortSignal,
  ): Promise<ControllerOperationResult> {
    const parsed = parseSchema(z.array(RouteLessonInputSchema).min(1), lessons);
    return this.enqueueCourse(courseId, () =>
      this.runWithRun('planning', courseId, signal, async (call) => {
        const port = requirePort(this.options.getPorts().updateRoute);
        const result = await port(courseId, parsed, call);
        this.recordRevision(courseId, result.revision);
        this.options.events.emit('route:updated', { courseId, revision: result.revision });
        return {
          courseId,
          revision: result.revision,
          ...(result.planRev !== undefined ? { planRev: result.planRev } : {}),
          runId: call.runId,
        };
      }),
    );
  }

  async confirmRoute(courseId: CourseId, signal?: AbortSignal): Promise<ControllerOperationResult> {
    return this.enqueueCourse(courseId, () =>
      this.runWithRun('planning', courseId, signal, async (call) => {
        const port = requirePort(this.options.getPorts().confirmRoute);
        const result = await port(courseId, call);
        this.recordRevision(courseId, result.revision);
        return {
          courseId,
          revision: result.revision,
          ...(result.planRev !== undefined ? { planRev: result.planRev } : {}),
          runId: call.runId,
        };
      }),
    );
  }

  async openLesson(courseId: CourseId, lessonId: string, signal?: AbortSignal): Promise<OpenLessonResult> {
    assertLessonId(lessonId);
    return this.enqueueCourse(courseId, () =>
      this.runWithRun('teaching', courseId, signal, async (call) => {
        const port = requirePort(this.options.getPorts().openLesson);
        const opened = await port(courseId, lessonId, call);
        this.recordRevision(courseId, opened.revision);
        this.options.events.emit('lesson:opened', { courseId, lessonId });
        return { lessonKey: courseLessonKey(courseId, lessonId), revision: opened.revision, runId: call.runId };
      }),
    );
  }

  async ask(courseId: CourseId, text: string, signal?: AbortSignal): Promise<ControllerOperationResult> {
    assertNonEmpty(text, 'text');
    return this.enqueueCourse(courseId, () =>
      this.runWithRun('question', courseId, signal, async (call) => {
        const port = requirePort(this.options.getPorts().ask);
        const result = await port(courseId, text, call);
        this.recordRevision(courseId, result.revision);
        return { courseId, revision: result.revision, runId: call.runId };
      }),
    );
  }

  async cancel(courseId: CourseId): Promise<void> {
    this.epochs.set(courseId, (this.epochs.get(courseId) ?? 0) + 1);
    const active = this.activeRuns.get(courseId);
    if (!active) return;
    active.controller.abort();
    const cancelPort = this.options.getPorts().cancelRun;
    if (cancelPort) {
      try {
        await cancelPort(courseId, active.runId);
      } catch (error) {
        this.options.logger.warn('Failed to send remote run cancellation', {
          courseId,
          runId: active.runId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  async answerQuiz(
    courseId: CourseId,
    lessonId: string,
    quizNo: number,
    answers: readonly AnswerChoice[],
    signal?: AbortSignal,
  ): Promise<ControllerOperationResult> {
    assertLessonId(lessonId);
    parseSchema(z.number().int().positive(), quizNo);
    parseSchema(z.array(AnswerChoiceSchema).min(1).max(12), answers);
    return this.enqueueCourse(courseId, () =>
      this.runWithRun('quiz', courseId, signal, async (call) => {
        const port = requirePort(this.options.getPorts().answerQuiz);
        const result = await port(courseId, lessonId, quizNo, answers, call);
        this.recordRevision(courseId, result.revision);
        this.options.events.emit('quiz:updated', { courseId, lessonId, quizNo, revision: result.revision });
        return { courseId, revision: result.revision, runId: call.runId };
      }),
    );
  }

  async answerRecall(cardId: string, choice: AnswerChoice, signal?: AbortSignal): Promise<RecallAnswerResult> {
    assertNonEmpty(cardId, 'cardId');
    parseSchema(AnswerChoiceSchema, choice);
    this.assertActive();
    const port = requirePort(this.options.getPorts().answerRecall);
    const controller = new AbortController();
    const unlink = linkAbort(signal, controller);
    try {
      const result = await port(cardId, choice, {
        runId: this.options.createRunId?.() ?? createRunId(),
        signal: controller.signal,
      });
      throwIfAborted(controller.signal);
      this.options.events.emit('recall:updated', { cardId });
      return result;
    } finally {
      unlink();
    }
  }

  async exportLessonNotes(
    courseId: CourseId,
    lessonId: string,
    signal?: AbortSignal,
  ): Promise<ExportLessonNotesResult> {
    assertLessonId(lessonId);
    this.assertActive();
    const port = requirePort(this.options.getPorts().exportLessonNotes);
    const controller = new AbortController();
    const unlink = linkAbort(signal, controller);
    try {
      const result = await port(courseId, lessonId, {
        courseId,
        runId: this.options.createRunId?.() ?? createRunId(),
        signal: controller.signal,
      });
      throwIfAborted(controller.signal);
      return result;
    } finally {
      unlink();
    }
  }

  domain<K extends GrindDomainKey>(key: K): GrindDomainMap[K] {
    this.assertActive();
    const found = this.domains.get(key);
    if (!found) throw new GrindError('service_unavailable', `控制器领域尚未接入: ${key}`);
    return found as GrindDomainMap[K];
  }

  registerDomains(domains: PartialGrindDomainMap): void {
    this.assertActive();
    for (const [key, value] of Object.entries(domains) as [GrindDomainKey, unknown][]) {
      if (value !== undefined) this.domains.set(key, value);
    }
  }

  clearDomains(): void {
    for (const value of this.domains.values()) {
      const maybeDisposable = value as { dispose?: () => unknown };
      if (typeof maybeDisposable.dispose === 'function') {
        try {
          void Promise.resolve(maybeDisposable.dispose()).catch((error: unknown) => {
            this.options.logger.warn('Domain dispose failed', { error: error instanceof Error ? error.message : String(error) });
          });
        } catch (error) {
          this.options.logger.warn('Domain dispose failed', { error: error instanceof Error ? error.message : String(error) });
        }
      }
    }
    this.domains.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.clearDomains();
    this.disposed = true;
    for (const key of new Set([...this.activeRuns.keys(), ...this.queues.keys()])) {
      this.epochs.set(key, (this.epochs.get(key) ?? 0) + 1);
    }
    const active = [...this.activeRuns.entries()];
    this.activeRuns.clear();
    for (const [, run] of active) run.controller.abort();
    this.queues.clear();
    this.revisions.clear();
    this.domains.clear();
    const cancelPort = this.options.getPorts().cancelRun;
    if (cancelPort) {
      for (const [courseId, run] of active) {
        void cancelPort(courseId, run.runId).catch((error: unknown) => {
          this.options.logger.warn('Failed to cancel run during plugin unload', {
            courseId,
            runId: run.runId,
            error: error instanceof Error ? error.message : String(error),
          });
        });
      }
    }
  }

  activeRunCount(): number {
    return this.activeRuns.size;
  }

  private enqueueCourse<T>(courseId: CourseId, task: () => Promise<T>): Promise<T> {
    this.assertActive();
    const epoch = this.epochs.get(courseId) ?? 0;
    const previous = this.queues.get(courseId) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(() => {
        if ((this.epochs.get(courseId) ?? 0) !== epoch) {
          throw new GrindError('cancelled', '排队中的课程操作已取消');
        }
        this.assertActive();
        return task();
      });
    const tail = next.then(
      () => undefined,
      () => undefined,
    );
    this.queues.set(courseId, tail);
    void tail.then(() => {
      if (this.queues.get(courseId) === tail) this.queues.delete(courseId);
    });
    return next;
  }

  private async runWithRun<T>(
    kind: RunKind,
    existingCourseId: CourseId | null,
    externalSignal: AbortSignal | undefined,
    action: (call: CourseCallContext) => Promise<T>,
  ): Promise<T> {
    this.assertActive();
    const courseId = existingCourseId ?? this.options.createCourseId?.() ?? createCourseId();
    const runId = this.options.createRunId?.() ?? createRunId();
    const controller = new AbortController();
    const unlink = linkAbort(externalSignal, controller);
    const call: CourseCallContext = { courseId, runId, signal: controller.signal };
    const revision = this.revisions.get(courseId) ?? 1;
    let errorReported = false;
    const unsubscribe = this.options.events.subscribe('run:error', (event) => {
      if (event.courseId === courseId && event.runId === runId) errorReported = true;
    });
    this.activeRuns.set(courseId, { runId, controller });
    this.options.events.emit('run:started', { courseId, runId, revision, kind });
    try {
      throwIfAborted(controller.signal);
      const result = await raceWithAbort(Promise.resolve().then(() => action(call)), controller.signal);
      throwIfAborted(controller.signal);
      if (!errorReported) this.options.events.emit('run:finished', { courseId, runId, stopReason: 'end_turn', revision: this.revisions.get(courseId) ?? revision });
      return result;
    } catch (error) {
      const normalized = controller.signal.aborted
        ? new GrindError('cancelled', '运行已取消', { cause: error })
        : toGrindError(error);
      if (normalized.code === 'cancelled') {
        this.options.events.emit('run:finished', { courseId, runId, stopReason: 'cancelled', revision: this.revisions.get(courseId) ?? revision });
      } else if (!errorReported) {
        this.options.events.emit('run:error', {
          courseId,
          runId,
          revision,
          error: { code: normalized.code, message: normalized.message },
        });
      }
      throw normalized;
    } finally {
      unsubscribe();
      unlink();
      if (this.activeRuns.get(courseId)?.runId === runId) this.activeRuns.delete(courseId);
    }
  }

  private recordRevision(courseId: CourseId, revision: number): void {
    this.revisions.set(courseId, revision);
    this.options.events.emit('course:updated', { courseId, revision, source: 'controller' });
  }

  private assertActive(): void {
    if (this.disposed) throw new GrindError('service_unavailable', '插件控制器已卸载');
  }
}

function requirePort<T>(port: T | undefined): T {
  if (!port) {
    throw new GrindError('service_unavailable', '课程服务尚未接入，请稍后重试或检查插件配置');
  }
  return port;
}

function linkAbort(external: AbortSignal | undefined, target: AbortController): () => void {
  if (!external) return () => undefined;
  if (external.aborted) {
    target.abort();
    return () => undefined;
  }
  const onAbort = (): void => target.abort();
  external.addEventListener('abort', onAbort, { once: true });
  return () => external.removeEventListener('abort', onAbort);
}

function raceWithAbort<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(new GrindError('cancelled', '操作已取消'));
    signal.addEventListener('abort', onAbort, { once: true });
    work.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error instanceof Error ? error : new GrindError('internal', String(error)));
      },
    );
  });
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new GrindError('cancelled', '运行结果已失效或操作已取消');
}

function assertNonEmpty(value: string, field: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new GrindError('validation', `${field} 不能为空`);
  }
}

function assertLessonId(lessonId: string): void {
  if (typeof lessonId !== 'string' || !LESSON_ID_PATTERN.test(lessonId)) {
    throw new GrindError('validation', `非法的 lessonId: ${lessonId}`);
  }
}

function parseSchema<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new GrindError('validation', '控制器输入校验失败', { details: { issues: result.error.issues } });
  return result.data;
}
