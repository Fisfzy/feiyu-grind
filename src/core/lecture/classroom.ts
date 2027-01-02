import type { ControllerOperationResult } from '../../contracts/controller';
import type { LectureDomainController, TeachingDepth } from '../../contracts/controllerDomains';
import { GrindError } from '../../contracts/errors';
import type { GrindEventBus } from '../../contracts/events';
import type { CourseId, RunId } from '../../contracts/ids';
import { courseLessonKey, LESSON_ID_PATTERN, splitCourseLessonKey } from '../../contracts/ids';
import type { GrindLocale } from '../../contracts/settings';
import { prepAfter, progressOf, stepAt } from '../model/lecture/guide';
import type { Jot, JotChange } from '../model/lecture/jots';
import { openRetell, TELL_LENGTH, TELL_LINES } from '../model/lecture/retell';
import type { AskFollowMove, Circled, Cursor, Guess, Lecture, LectureView, Locale, RaisedHand, ToldLine } from '../model/lecture/types';
import type { Said } from '../protocols/tutor';
import { continueText, lectureContextText } from './promptText';
import type { LectureService } from './service';

export interface LecturePromptRequest {
  readonly sessionKey: string;
  readonly courseId?: CourseId | undefined;
  readonly lessonId?: string | undefined;
  readonly text: string;
  readonly said?: Said | undefined;
  readonly expectedTool?: 'whiteboard_teach' | 'whiteboard_listen' | undefined;
  readonly requestId?: string | undefined;
  readonly depth?: TeachingDepth | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface LecturePromptResult {
  readonly prompted: boolean;
  readonly runId?: RunId | undefined;
}

export type LecturePromptRunner = (request: LecturePromptRequest) => Promise<LecturePromptResult> | LecturePromptResult;

export interface LessonMeta {
  readonly title: string;
  readonly goal?: string | undefined;
  readonly points?: readonly string[] | undefined;
  readonly minutes?: number | undefined;
}

export interface LectureClassroomOptions {
  readonly locale?: Locale | undefined;
  readonly events?: GrindEventBus | undefined;
  readonly prompt?: LecturePromptRunner | undefined;
  readonly isRunning?: ((sessionKey: string) => boolean) | undefined;
  readonly isTeaching?: ((sessionKey: string) => boolean) | undefined;
  readonly lessonMeta?: ((courseId: CourseId, lessonId: string) => Promise<LessonMeta | undefined> | LessonMeta | undefined) | undefined;
  readonly wrongAgain?: ((key: string, segmentId: string, choice: string) => { mends: string; text: string } | undefined) | undefined;
  readonly mendsOf?: ((key: string, point: number) => string | undefined) | undefined;
  readonly quizNext?: ((key: string) => string | undefined) | undefined;
  readonly onStudied?: ((what: 'steps' | 'answers') => void) | undefined;
}

interface TrackedRequest {
  readonly marker: string;
  readonly untilSeq: number;
  readonly startedAt: number;
}

export function localeOf(value: GrindLocale): Locale {
  return value === 'en' ? 'en' : 'zh';
}

export class LectureClassroom {
  readonly service: LectureService;
  private readonly prompt: LecturePromptRunner | undefined;
  private readonly isRunning: (sessionKey: string) => boolean;
  private readonly isTeaching: (sessionKey: string) => boolean;
  private readonly options: LectureClassroomOptions;
  private readonly activeLessons = new Map<CourseId, string>();
  private readonly depths = new Map<CourseId, TeachingDepth>();
  private readonly tracked = new Map<string, TrackedRequest>();
  private readonly cachedMeta = new Map<string, LessonMeta>();

  constructor(service: LectureService, options: LectureClassroomOptions = {}) {
    this.service = service;
    this.options = options;
    this.prompt = options.prompt;
    this.isRunning = options.isRunning ?? (() => false);
    this.isTeaching = options.isTeaching ?? (() => true);
  }

  bindActiveLesson(courseId: CourseId, lessonId: string): string {
    if (!LESSON_ID_PATTERN.test(lessonId)) throw new GrindError('validation', `Invalid lessonId: ${lessonId}`);
    this.activeLessons.set(courseId, lessonId);
    return courseLessonKey(courseId, lessonId);
  }

  activeLessonKey(courseId: CourseId, lessonId?: string): string {
    if (lessonId) {
      if (!LESSON_ID_PATTERN.test(lessonId)) throw new GrindError('validation', `Invalid lesson id: ${lessonId}`);
      return courseLessonKey(courseId, lessonId);
    }
    const active = this.activeLessons.get(courseId);
    if (active) return courseLessonKey(courseId, active);
    const loaded = this.service.knownKeys().filter((key) => key.startsWith(`${courseId}--l`)).sort();
    return loaded.at(-1) ?? courseId;
  }

  depthOf(courseId: CourseId): TeachingDepth | undefined {
    return this.depths.get(courseId);
  }

  metaOf(sessionKey: string): LessonMeta | undefined {
    return this.cachedMeta.get(sessionKey);
  }

  pointsOf(sessionKey: string): readonly string[] | undefined {
    return this.cachedMeta.get(sessionKey)?.points;
  }

  async load(sessionKey: string, signal?: AbortSignal): Promise<LectureView | undefined> {
    return this.service.load(sessionKey, signal);
  }

  async openLesson(courseId: CourseId, lessonId: string, signal?: AbortSignal): Promise<LectureView> {
    const sessionKey = this.bindActiveLesson(courseId, lessonId);
    const meta = await this.options.lessonMeta?.(courseId, lessonId);
    if (meta) this.cachedMeta.set(sessionKey, meta);
    const locale: Locale = meta && /[\u3400-\u9fff]/.test(meta.title) ? 'zh' : (this.options.locale ?? 'zh');
    let view = await this.service.ensureStarted({
      sessionId: sessionKey,
      topic: (meta?.title ?? lessonId).slice(0, 300),
      ...(meta?.goal !== undefined ? { background: meta.goal } : {}),
      locale,
    }, signal);
    if (view.lecture.early) view = await this.service.opened(sessionKey, view.lecture.topic, signal);
    this.options.events?.emit('lesson:opened', { courseId, lessonId });
    const hasLesson = view.segments.some((segment) => segment.kind === 'lesson' && !segment.dropped);
    if (!hasLesson && !view.lecture.cursor) {
      await this.wake(view, this.say(view, `我想学「${view.lecture.topic}」。请开始在白板上讲。`, `I want to learn "${view.lecture.topic}". Please start teaching on the whiteboard.`), {
        expectedTool: 'whiteboard_teach',
        lessonId,
      });
    }
    return view;
  }

  async startStandalone(input: {
    sessionId: string;
    topic: string;
    background?: string | undefined;
    locale: Locale;
  }, signal?: AbortSignal): Promise<LectureView> {
    const view = await this.service.start(input, signal);
    await this.wake(view, this.say(view, `我想学「${input.topic}」。请开始在白板上讲。`, `I want to learn "${input.topic}". Please start teaching on the whiteboard.`), {
      expectedTool: 'whiteboard_teach',
    });
    return view;
  }

  async resume(sessionKey: string, signal?: AbortSignal): Promise<LectureView> {
    return this.service.resume(sessionKey, signal);
  }

  async reportCursor(sessionKey: string, cursor: Cursor, rate: number, signal?: AbortSignal): Promise<LectureView> {
    const view = await this.service.setCursor(sessionKey, cursor, rate, signal);
    if (!cursor.playing) {
      this.options.onStudied?.('steps');
      await this.prepareAhead(view, signal);
    }
    return this.service.requireView(sessionKey);
  }

  async setRate(sessionKey: string, rate: number): Promise<void> {
    await this.service.setRate(sessionKey, rate);
  }

  async setAnchor(sessionKey: string, segmentId: string, anchor: string): Promise<void> {
    try {
      await this.service.setAnchor(sessionKey, segmentId, anchor);
    } catch (error) {
      if (!(error instanceof GrindError && (error.code === 'validation' || error.code === 'conflict' || error.code === 'not_found'))) throw error;
    }
  }

  async submitGuess(sessionKey: string, segmentId: string, target: string, guess: Guess): Promise<LectureView> {
    return this.service.setGuess(sessionKey, segmentId, target, guess);
  }

  async answer(sessionKey: string, segmentId: string, reply: string | null, signal?: AbortSignal): Promise<{ view: LectureView; owed: boolean }> {
    const before = await this.service.getView(sessionKey, signal);
    const segment = before.segments.find((item) => item.id === segmentId && !item.dropped);
    if (!segment) throw new GrindError('not_found', `no part "${segmentId}"`);
    const again = reply === null ? undefined : this.options.wrongAgain?.(sessionKey, segmentId, reply);
    const { view, owed } = await this.service.setReply(sessionKey, segmentId, reply, again?.mends, signal);
    if (reply !== null) this.options.onStudied?.('answers');
    if (again) {
      const sent = await this.wake(view, again.text, { expectedTool: 'whiteboard_teach', requestId: segmentId });
      if (!sent.prompted) {
        await this.service.sayPrepared(sessionKey, segmentId, signal);
        return { view: this.service.requireView(sessionKey), owed: false };
      }
      this.track(view, segmentId);
      return { view, owed };
    }
    const ask = segment.steps.at(-1)?.do;
    const quiz = reply === null ? this.options.quizNext?.(sessionKey) : undefined;
    if (quiz) {
      if (this.isRunning(sessionKey)) {
        this.track(view, segmentId);
        return { view, owed };
      }
      await this.wake(view, quiz, { expectedTool: 'whiteboard_teach', requestId: segmentId });
      return { view, owed };
    }
    if (!owed) {
      const next = await this.prepareAhead(view, signal);
      return { view: next, owed };
    }
    const question = ask?.type === 'ask' ? ask.question : '';
    await this.wake(
      view,
      this.say(view, `「${question}」我的回答：${reply}`, `My answer to "${question}": ${reply}`),
      { expectedTool: 'whiteboard_teach', requestId: segmentId, said: reply ?? undefined },
      signal,
    );
    this.track(view, segmentId);
    return { view, owed };
  }

  async followup(sessionKey: string, segmentId: string, move: AskFollowMove, signal?: AbortSignal): Promise<LectureView> {
    return this.service.setFollowup(sessionKey, segmentId, move, signal);
  }

  async ask(
    sessionKey: string,
    input: { readonly text: string; readonly circled?: Circled | undefined; readonly known?: boolean | undefined; readonly edit?: RaisedHand['edit']; readonly point?: number | undefined },
    signal?: AbortSignal,
  ): Promise<LectureView> {
    const text = input.text.trim();
    if (!text) throw new GrindError('validation', 'Question text is required');
    const before = await this.service.getView(sessionKey, signal);
    const onBoard = (at: string): boolean => stepAt(before, at) !== undefined;
    const spot = input.circled && onBoard(input.circled.at)
      ? { ...input.circled, ...(input.circled.more ? { more: input.circled.more.filter(({ at }) => onBoard(at)) } : {}) }
      : undefined;
    const point = input.point;
    const mends = point !== undefined ? this.options.mendsOf?.(sessionKey, point) : undefined;
    const view = await this.service.setAsked(
      sessionKey,
      spot,
      input.known && !input.edit ? undefined : text.replace(/\s+/g, ' ').slice(0, 300),
      point,
      mends,
      input.edit,
      signal,
    );
    const at = view.lecture.cursor;
    const title = view.segments.find(({ id }) => id === at?.segmentId)?.title ?? '';
    const zh = spot ? `我在白板上圈住了${spot.words}。${text}` : text;
    const en = spot ? `I circled ${spot.words} on the board. ${text}` : text;
    const handId = `q${view.lecture.handCount ?? view.lecture.hands?.length ?? 1}`;
    await this.wake(
      view,
      this.say(view, `我打断一下（正讲到「${title}」）：${zh}`, `Let me interrupt (we are at "${title}"): ${en}`),
      { expectedTool: 'whiteboard_teach', requestId: handId, said: text },
      signal,
    );
    this.track(view, handId);
    return view;
  }

  async raiseHand(sessionKey: string, signal?: AbortSignal): Promise<LectureView> {
    const view = await this.service.getView(sessionKey, signal);
    const next = await this.service.setAsked(sessionKey, undefined, undefined, undefined, undefined, signal);
    await this.wake(
      next,
      this.say(view, '我举手想插一句，请先听我要问什么。', 'I raised my hand. Please pause and take my question.'),
      { expectedTool: 'whiteboard_teach', requestId: `q${next.lecture.handCount ?? 1}` },
    );
    return next;
  }

  async correct(sessionKey: string, segmentId: string, correction: string, signal?: AbortSignal): Promise<LectureView> {
    const text = correction.trim();
    if (!text) throw new GrindError('validation', 'Correction text is required');
    const before = await this.service.getView(sessionKey, signal);
    const target = before.segments.find((segment) => segment.id === segmentId && !segment.dropped);
    if (!target) throw new GrindError('not_found', `no part "${segmentId}"`);
    const view = await this.service.setAsked(sessionKey, undefined, text, undefined, segmentId, signal);
    const message = this.say(
      view,
      `你刚才在「${target.title}」里说的内容可能有错：${text}。请从头核对，不要急着附和。若确实错了，用 cross 划掉错的并写出完整正确版本，标 correction: true；若没错，请在板上写出核对过程。`,
      `The learner says something in "${target.title}" may be wrong: ${text}. Check it again from the start without assuming either side is right. If it is wrong, cross out the wrong item, write the correct version in full and set correction: true. If it was right, show the check on the board.`,
    );
    await this.wake(view, message, {
      expectedTool: 'whiteboard_teach',
      requestId: `q${view.lecture.handCount ?? 1}`,
      said: text,
      atHint: `${target.id}:0`,
    });
    return view;
  }

  async reteach(sessionKey: string, note?: string, signal?: AbortSignal): Promise<LectureView> {
    const before = await this.service.getView(sessionKey, signal);
    if (!before.lecture.cursor && before.segments.length === 0) throw new GrindError('conflict', 'the learner has not heard this lesson yet');
    const previous: Lecture = before.lecture;
    const want = note?.trim().slice(0, 300) || undefined;
    await this.service.again(sessionKey, want, signal);
    const active = this.service.requireView(sessionKey);
    const sent = await this.wake(
      active,
      this.say(
        active,
        `请把「${active.lecture.topic}」从头重讲一遍。${want ? `我想这样听：${want}` : ''}`,
        `Please teach "${active.lecture.topic}" again from the start.${want ? ` This is how I want it: ${want}` : ''}`,
      ),
      { expectedTool: 'whiteboard_teach' },
    );
    if (!sent.prompted) {
      await this.service.restoreLectureHeader(sessionKey, previous, signal);
      return before;
    }
    return this.service.requireView(sessionKey);
  }

  async tell(sessionKey: string, lines: readonly ToldLine[], signal?: AbortSignal): Promise<LectureView> {
    const before = await this.service.getView(sessionKey, signal);
    if (!before.lecture.cursor) throw new GrindError('conflict', 'there is nothing to explain back yet');
    if (!lines.length || lines.length > TELL_LINES || lines.some((line) => !line.text.trim() || line.text.trim().length > TELL_LENGTH)) {
      throw new GrindError('validation', `Retell requires 1-${TELL_LINES} lines of 1-${TELL_LENGTH} characters`);
    }
    const view = await this.service.tell(sessionKey, lines, signal);
    this.options.onStudied?.('answers');
    const retells = view.lecture.retells ?? [];
    const again = retells.length > 1;
    const spoken = lines.some((line) => line.spoken);
    await this.wake(
      view,
      [
        again
          ? this.say(view, '我换更简单的话再讲一遍，你还是当没学过，听听看：', 'Let me explain it again in simpler words. Listen as if you never learned it:')
          : this.say(view, '换我来讲一遍。你就当没学过，听听哪里不对：', 'My turn to explain it. Listen as if you never learned it, and tell me what is off:'),
        ...(spoken ? [this.say(view, '（我是开口说的，字是自动转出来的，有的字可能听错了。）', '(I said this out loud; automatic transcription may mishear a few words.)')] : []),
        ...lines.map(({ text, circled }, index) => `${index + 1}. ${circled ? this.say(view, `（指着${circled.words}）`, `(pointing at ${circled.words}) `) : ''}${text}`),
      ].join('\n'),
      { expectedTool: 'whiteboard_listen', said: lines.map((line) => line.text).join('\n') },
    );
    return view;
  }

  async continueLesson(sessionKey: string, signal?: AbortSignal): Promise<void> {
    const view = await this.service.getView(sessionKey, signal);
    this.tracked.delete(sessionKey);
    await this.wake(view, continueText(view), { expectedTool: 'whiteboard_teach' });
  }

  async applyJots(sessionKey: string, change: JotChange, signal?: AbortSignal): Promise<readonly Jot[]> {
    return this.service.jot(sessionKey, change, signal);
  }

  async setLocale(sessionKey: string, locale: Locale): Promise<LectureView> {
    return this.service.setLocale(sessionKey, locale);
  }

  async setLectureDepth(courseId: CourseId, depth: TeachingDepth): Promise<{ readonly revision: number }> {
    this.depths.set(courseId, depth);
    const key = this.activeLessonKey(courseId);
    return { revision: this.service.revision(key) || 1 };
  }

  async notifyRunEnded(sessionKey: string): Promise<void> {
    const job = this.tracked.get(sessionKey);
    if (!job) return;
    const view = await this.load(sessionKey);
    if (!view || !this.isTeaching(sessionKey)) {
      this.tracked.delete(sessionKey);
      return;
    }
    if (view.lecture.raised || progressOf(view).owed || openRetell(view.lecture)) return;
    const answered = view.segments.some((segment) =>
      segment.seq > job.untilSeq &&
      !segment.dropped &&
      segment.kind === 'answer' &&
      (segment.replyTo?.includes(job.marker) || segment.anchor?.startsWith(`${job.marker}:`) === true),
    );
    if (answered || Date.now() - job.startedAt > 10 * 60_000) {
      this.tracked.delete(sessionKey);
      await this.prepareAhead(view);
    }
  }

  dispose(): void {
    this.tracked.clear();
  }

  domainController(): LectureDomainController {
    return {
      reteachLesson: async (courseId, lessonId, note, signal): Promise<ControllerOperationResult> => {
        const key = this.bindActiveLesson(courseId, lessonId);
        await this.load(key, signal);
        await this.reteach(key, note, signal);
        return { courseId, revision: this.service.revision(key) };
      },
      correctSegment: async (courseId, lessonId, segmentId, correction, signal): Promise<ControllerOperationResult> => {
        const key = this.bindActiveLesson(courseId, lessonId);
        await this.load(key, signal);
        await this.correct(key, segmentId, correction, signal);
        return { courseId, revision: this.service.revision(key) };
      },
      setLectureDepth: (courseId, depth, signal) => {
        if (signal?.aborted) return Promise.reject(new GrindError('cancelled', 'Operation cancelled'));
        return this.setLectureDepth(courseId, depth);
      },
      setLocale: async (courseId, locale: GrindLocale, signal) => {
        if (signal?.aborted) throw new GrindError('cancelled', 'Operation cancelled');
        const key = this.activeLessonKey(courseId);
        await this.service.getView(key);
        await this.service.setLocale(key, localeOf(locale));
        return { revision: this.service.revision(key) };
      },
    };
  }

  private async prepareAhead(view: LectureView, signal?: AbortSignal): Promise<LectureView> {
    const sessionKey = view.lecture.sessionId;
    const after = prepAfter(view);
    if (after === undefined || !this.isTeaching(sessionKey) || this.isRunning(sessionKey)) return view;
    const { current } = progressOf(view);
    const result = await this.wake(
      view,
      this.say(view, `正讲到「${current?.title ?? ''}」，请接着准备下一段。`, `We are at "${current?.title ?? ''}". Please prepare the next part.`),
      { expectedTool: 'whiteboard_teach' },
      signal,
    );
    if (result.prompted) return this.service.markWoken(sessionKey, after, signal);
    return view;
  }

  private async wake(
    view: LectureView,
    text: string,
    extra: { readonly expectedTool?: 'whiteboard_teach' | 'whiteboard_listen'; readonly lessonId?: string; readonly requestId?: string; readonly atHint?: string; readonly said?: Said | undefined },
    signal?: AbortSignal,
  ): Promise<LecturePromptResult> {
    if (!this.prompt) return { prompted: false };
    const split = splitCourseLessonKey(view.lecture.sessionId);
    const lessonIdFromKey = split.lessonId && LESSON_ID_PATTERN.test(split.lessonId) ? split.lessonId : undefined;
    const courseId = lessonIdFromKey && split.courseId ? (split.courseId as CourseId) : undefined;
    const lessonId = extra.lessonId ?? lessonIdFromKey;
    if (openRetell(view.lecture) && extra.expectedTool !== 'whiteboard_listen') return { prompted: false };
    try {
      const message = extra.atHint ? `${text}\nReference part: ${extra.atHint}` : text;
      return await this.prompt({
        sessionKey: view.lecture.sessionId,
        ...(courseId ? { courseId } : {}),
        ...(lessonId ? { lessonId } : {}),
        // Course context is assembled separately by the runtime.
        text: courseId ? message : `${message}\n\n${lectureContextText(view)}`,
        ...(extra.said ? { said: extra.said } : {}),
        expectedTool: extra.expectedTool,
        ...(extra.requestId ? { requestId: extra.requestId } : {}),
        ...(courseId && this.depths.get(courseId) ? { depth: this.depths.get(courseId)! } : {}),
        ...(signal ? { signal } : {}),
      });
    } catch {
      return { prompted: false };
    }
  }

  private track(view: LectureView, marker: string): void {
    this.tracked.set(view.lecture.sessionId, {
      marker,
      untilSeq: Math.max(0, ...view.segments.map((segment) => segment.seq)),
      startedAt: Date.now(),
    });
  }

  private say(view: LectureView, zh: string, en: string): string {
    return view.lecture.locale === 'zh' ? zh : en;
  }
}
