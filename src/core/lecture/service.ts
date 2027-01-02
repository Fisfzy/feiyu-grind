import { GrindError } from '../../contracts/errors';
import { fixFor } from '../model/lecture/ask';
import { ReviseSchema } from '../model/lecture/chalk-schema';
import { guessFits, inviteOf } from '../model/lecture/guess';
import { atEnd } from '../model/lecture/guide';
import { handFrameIssue } from '../model/lecture/hand-frame';
import { instantAnswer } from '../model/lecture/instant';
import type { Jot, JotBook } from '../model/lecture/jots';
import { JotBookSchema, JotChange, MOST_JOTS } from '../model/lecture/jots';
import { withJots } from '../model/lecture/jots-limits';
import { handsOf, pending } from '../model/lecture/pending';
import { KEEP_ROUNDS } from '../model/lecture/retell';
import { SAFE_KEY } from '../model/lecture/schema';
import { halfwayOf, keepAhead, resumeLesson, startedAgain, tellingsOf } from '../model/lecture/tellings';
import type {
  AskFollowMove, Circled, Cursor, Guess, HeardBack, Lecture, LectureView, LessonCard, LessonSheet,
  Locale, RaisedHand, Retell, Segment, SegmentKind, Step, ToldLine,
} from '../model/lecture/types';
import { heardEnd } from '../model/lecture/types';
import { LESSON_RULES } from '../model/rules';
import { KeyedWriteQueue } from '../store/writeQueue';
import { advanceFollowup } from './followup';
import { untouchedBoard } from './opening';
import type { LecturePersistence } from './persistence';
import { discardable, fitsBoard } from './standing';

const MAX_CONFLICT_RETRIES = 4;

export interface LectureChange {
  readonly sessionKey: string;
  readonly view: LectureView;
  readonly jots: readonly Jot[];
  readonly revision: number;
  readonly jotRevision: number;
}

export type LectureChangeListener = (change: LectureChange) => void;

export interface AddSegmentInput {
  readonly emptyOnly?: boolean | undefined;
  readonly redraw?: Segment['redraw'];
  readonly forLecture?: string | undefined;
  readonly correction?: boolean | undefined;
  readonly replyTo?: readonly string[] | undefined;
  readonly more?: boolean | undefined;
  readonly kind: SegmentKind;
  readonly title: string;
  readonly steps: readonly Step[];
  readonly covers?: readonly number[] | undefined;
  readonly lost?: readonly number[] | undefined;
  readonly missed?: readonly number[] | undefined;
  readonly wonder?: readonly string[] | undefined;
  readonly card?: LessonCard | undefined;
  readonly sheet?: LessonSheet | undefined;
  readonly last: boolean;
  readonly replan?: ReadonlySet<string> | undefined;
  readonly anchor?: string | undefined;
}

interface CacheEntry {
  envelope: LectureView;
  revision: number;
  jots: JotBook;
  jotRevision: number;
}

interface ResolvedAnswer {
  replyTo: readonly string[];
  answered: RaisedHand[];
  remaining: RaisedHand[];
  otherRepair: string | undefined;
  owed: Segment | undefined;
  mends: string | undefined;
}

export { discardable } from './standing';

function projectHands(hands: readonly RaisedHand[], repair?: string): Partial<Lecture> {
  const last = hands.at(-1);
  return {
    hands: hands.length ? [...hands] : undefined,
    raised: last ? true : undefined,
    asked: last?.asked,
    question: last?.question,
    point: last?.point,
    mends: last?.mends ?? repair,
  };
}

function resolveAnswer(full: LectureView, input: Pick<AddSegmentInput, 'kind' | 'replyTo' | 'missed'>): ResolvedAnswer {
  const before = viewForTelling(full);
  const { hands, written, ids } = pending(before);
  const answer = input.kind === 'answer';
  const replyTo = answer ? input.replyTo ?? (ids.length <= 1 ? ids : undefined) : [];
  if (
    !replyTo ||
    (answer && ids.length > 0 && !replyTo.length) ||
    replyTo.some((id) => !ids.includes(id)) ||
    new Set(replyTo).size !== replyTo.length
  ) {
    throw new GrindError('conflict', `rejected: set replyTo to the pending IDs this answer actually addresses. Pending: ${JSON.stringify(ids)}. Nothing was cleared.`);
  }
  const issue = handFrameIssue(before, replyTo);
  if (issue) throw new GrindError('conflict', issue);
  const targets = new Set(replyTo);
  const answered = hands.filter((hand) => targets.has(hand.id));
  const replies = written.filter((segment) => targets.has(segment.id));
  const fixes = new Set(
    [
      ...answered.map((hand) => hand.mends),
      ...replies.map((segment) => segment.repairFor ?? (!full.lecture.raised ? full.lecture.mends : undefined)),
    ].filter((value): value is string => typeof value === 'string' && value.length > 0),
  );
  if (fixes.size > 1 || (replies.length > 1 && input.missed?.length)) {
    throw new GrindError('conflict', 'rejected: attach each correction to one specific replyTo so the learner mistakes are recorded on the right question.');
  }
  const remaining = hands.filter((hand) => !targets.has(hand.id));
  const otherRepair = written.find((segment) => !targets.has(segment.id) && segment.repairFor)?.repairFor;
  return { replyTo, answered, remaining, otherRepair, owed: replies[0], mends: [...fixes][0] };
}

export function viewForTelling(full: LectureView): LectureView {
  return tellingsOf(full).at(-1) ?? full;
}

export class LectureService {
  private readonly queue = new KeyedWriteQueue();
  private readonly cache = new Map<string, CacheEntry>();
  private readonly listeners = new Map<string, Set<LectureChangeListener>>();
  private readonly allListeners = new Set<LectureChangeListener>();

  constructor(private readonly persistence: LecturePersistence) {}

  async load(sessionKey: string, signal?: AbortSignal): Promise<LectureView | undefined> {
    this.assertKey(sessionKey);
    const [lectureSnap, jotSnap] = await Promise.all([
      this.persistence.loadLecture(sessionKey, signal),
      this.persistence.loadJots(sessionKey, signal),
    ]);
    if (!lectureSnap) {
      this.cache.delete(sessionKey);
      return undefined;
    }
    const entry: CacheEntry = {
      envelope: sortedEnvelope(lectureSnap.value),
      revision: lectureSnap.revision,
      jots: jotSnap?.value ?? { sessionId: sessionKey, jots: [] },
      jotRevision: jotSnap?.revision ?? 0,
    };
    this.cache.set(sessionKey, entry);
    return viewForTelling(entry.envelope);
  }

  async refresh(sessionKey: string, signal?: AbortSignal): Promise<LectureView | undefined> {
    const view = await this.load(sessionKey, signal);
    if (view) this.emit(sessionKey);
    return view;
  }

  has(sessionKey: string): boolean {
    return this.cache.has(sessionKey);
  }

  knownKeys(): string[] {
    return [...this.cache.keys()];
  }

  peek(sessionKey: string, tellingNo?: number): LectureView | undefined {
    const entry = this.cache.get(sessionKey);
    if (!entry) return undefined;
    const tellings = tellingsOf(entry.envelope);
    return tellings.at(tellingNo === undefined ? -1 : tellingNo - 1);
  }

  tellings(sessionKey: string): LectureView[] {
    const entry = this.cache.get(sessionKey);
    return entry ? tellingsOf(entry.envelope) : [];
  }

  fullEnvelope(sessionKey: string): LectureView {
    const entry = this.cache.get(sessionKey);
    if (!entry) throw new GrindError('not_found', 'this conversation has no lecture');
    return structuredClone(entry.envelope);
  }

  requireView(sessionKey: string): LectureView {
    const view = this.peek(sessionKey);
    if (!view) throw new GrindError('not_found', 'this conversation has no lecture');
    return view;
  }

  async getView(sessionKey: string, signal?: AbortSignal): Promise<LectureView> {
    const cached = this.peek(sessionKey);
    if (cached) return cached;
    const loaded = await this.load(sessionKey, signal);
    if (!loaded) throw new GrindError('not_found', 'this conversation has no lecture');
    return loaded;
  }

  jots(sessionKey: string): readonly Jot[] {
    return structuredClone(this.cache.get(sessionKey)?.jots.jots ?? []);
  }

  jotsRevision(sessionKey: string): number {
    return this.cache.get(sessionKey)?.jotRevision ?? 0;
  }

  revision(sessionKey: string): number {
    return this.cache.get(sessionKey)?.revision ?? 0;
  }

  subscribe(sessionKey: string, listener: LectureChangeListener): () => void {
    let set = this.listeners.get(sessionKey);
    if (!set) {
      set = new Set();
      this.listeners.set(sessionKey, set);
    }
    set.add(listener);
    return () => {
      set.delete(listener);
      if (set.size === 0) this.listeners.delete(sessionKey);
    };
  }

  subscribeAll(listener: LectureChangeListener): () => void {
    this.allListeners.add(listener);
    return () => this.allListeners.delete(listener);
  }

  start(input: {
    sessionId: string;
    topic: string;
    background?: string | undefined;
    locale: Locale;
    early?: boolean | undefined;
  }, signal?: AbortSignal): Promise<LectureView> {
    this.assertKey(input.sessionId);
    if (!input.topic.trim()) throw new GrindError('validation', 'Lecture topic is required');
    return this.queue.run(input.sessionId, async () => {
      await this.load(input.sessionId, signal);
      if (this.cache.has(input.sessionId)) throw new GrindError('conflict', 'this conversation already has a lecture');
      const lecture: Lecture = {
        v: 1,
        sessionId: input.sessionId,
        topic: input.topic.trim().slice(0, 300),
        locale: input.locale,
        rules: LESSON_RULES,
        createdAt: new Date().toISOString(),
        ...(input.background ? { background: input.background.slice(0, 500) } : {}),
        ...(input.early ? { early: true } : {}),
      };
      const envelope: LectureView = { lecture, segments: [] };
      const saved = await this.persistence.saveLecture(input.sessionId, envelope, null, signal);
      this.cache.set(input.sessionId, {
        envelope: saved.value,
        revision: saved.revision,
        jots: this.cache.get(input.sessionId)?.jots ?? { sessionId: input.sessionId, jots: [] },
        jotRevision: this.cache.get(input.sessionId)?.jotRevision ?? 0,
      });
      this.emit(input.sessionId);
      return this.requireView(input.sessionId);
    }, signal);
  }

  async ensureStarted(input: {
    sessionId: string;
    topic: string;
    background?: string | undefined;
    locale: Locale;
    early?: boolean | undefined;
  }, signal?: AbortSignal): Promise<LectureView> {
    const existing = await this.load(input.sessionId, signal);
    if (existing) return existing;
    try {
      return await this.start(input, signal);
    } catch (error) {
      if (error instanceof GrindError && error.code === 'conflict') return this.getView(input.sessionId, signal);
      throw error;
    }
  }

  opened(sessionKey: string, topic: string, signal?: AbortSignal): Promise<LectureView> {
    return this.patchLecture(sessionKey, { early: undefined, topic, requestedAt: undefined, createdAt: new Date().toISOString() }, signal);
  }

  setLocale(sessionKey: string, locale: Locale, signal?: AbortSignal): Promise<LectureView> {
    return this.patchLecture(sessionKey, { locale }, signal);
  }

  restoreLectureHeader(sessionKey: string, lecture: Lecture, signal?: AbortSignal): Promise<LectureView> {
    return this.patchLecture(sessionKey, { ...lecture }, signal);
  }

  setRate(sessionKey: string, rate: number, signal?: AbortSignal): Promise<LectureView> {
    assertRate(rate);
    return this.patchLecture(sessionKey, { rate: rate === 1 ? undefined : rate }, signal);
  }

  markWoken(sessionKey: string, seq: number, signal?: AbortSignal): Promise<LectureView> {
    return this.patchLecture(sessionKey, { wokenAfter: seq }, signal);
  }

  resume(sessionKey: string, signal?: AbortSignal): Promise<LectureView> {
    return this.mutate(sessionKey, (full) => ({
      lecture: resumeLesson(viewForTelling(full)),
      segments: full.segments,
    }), signal);
  }

  setCursor(sessionKey: string, cursor: Cursor, rate = 1, signal?: AbortSignal): Promise<LectureView> {
    assertRate(rate);
    return this.mutate(sessionKey, (full) => {
      const segment = full.segments.find((item) => item.id === cursor.segmentId);
      if (!segment || !Number.isInteger(cursor.step) || cursor.step < 0 || cursor.step >= segment.steps.length) {
        throw new GrindError('not_found', 'no such step');
      }
      if (segment.dropped) throw new GrindError('conflict', 'this part has been replaced');
      const end = heardEnd(segment, cursor);
      const heardTo = Math.max(full.lecture.heardTo ?? 0, segment.kind !== 'lesson' ? 0 : end ? segment.seq : segment.seq - 1);
      const segments = full.segments.map((item) =>
        item.id === segment.id && segment.kind === 'answer' && !segment.instant && !segment.heard && end ? { ...item, heard: true } : item,
      );
      const nextLecture: Lecture = {
        ...full.lecture,
        cursor,
        furthest: keepAhead(viewForTelling(full), segment, cursor),
        heardTo,
        rate: rate === 1 ? undefined : rate,
      };
      if (nextLecture.finishedAt === undefined && atEnd({ lecture: nextLecture, segments })) nextLecture.finishedAt = new Date().toISOString();
      return { lecture: nextLecture, segments };
    }, signal);
  }

  setAsked(
    sessionKey: string,
    asked: Circled | undefined,
    question?: string,
    point?: number,
    mends?: string,
    editOrSignal?: RaisedHand['edit'] | AbortSignal,
    signal?: AbortSignal,
  ): Promise<LectureView> {
    // Existing callers pass a cancellation signal in the sixth position.
    const edit = editOrSignal && 'type' in editOrSignal ? editOrSignal : undefined;
    if (editOrSignal && 'aborted' in editOrSignal) signal = editOrSignal;
    return this.mutate(sessionKey, (full) => {
      if (edit && (!ReviseSchema.safeParse(edit).success || !fitsBoard(viewForTelling(full), edit, question))) {
        throw new GrindError('conflict', 'The edited diagram no longer matches the visible board.');
      }
      const hands = handsOf(full.lecture);
      const handCount = (full.lecture.handCount ?? hands.length) + 1;
      const nextHand: RaisedHand = {
        id: `q${handCount}`,
        ...(full.lecture.cursor ? { cursor: { ...full.lecture.cursor } } : {}),
        ...(edit ? { edit: structuredClone(edit) } : {}),
        ...(question !== undefined ? { question: question.slice(0, 300) } : {}),
        ...(asked ? { asked } : {}),
        ...(point !== undefined ? { point } : {}),
        ...(mends !== undefined ? { mends } : {}),
      };
      return { lecture: { ...full.lecture, handCount, ...projectHands([...hands, nextHand]) }, segments: full.segments };
    }, signal);
  }

  setAnchor(sessionKey: string, segmentId: string, anchor: string, signal?: AbortSignal): Promise<LectureView> {
    return this.mutate(sessionKey, (full) => {
      const segment = full.segments.find((item) => item.id === segmentId);
      if (!segment) throw new GrindError('not_found', `no part "${segmentId}"`);
      if (segment.kind !== 'answer') throw new GrindError('validation', 'only answers have an anchor');
      const [hostId, rawStep] = anchor.split(':');
      const host = full.segments.find((item) => item.id === hostId);
      if (!host || host.seq >= segment.seq || !rawStep || !Number.isInteger(Number(rawStep)) || Number(rawStep) < 0 || Number(rawStep) >= host.steps.length) {
        throw new GrindError('validation', 'the anchor must be an earlier step');
      }
      return {
        lecture: full.lecture,
        segments: full.segments.map((item) => (item.id === segmentId && item.anchor === undefined ? { ...item, anchor } : item)),
      };
    }, signal);
  }

  setGuess(sessionKey: string, segmentId: string, target: string, guess: Guess, signal?: AbortSignal): Promise<LectureView> {
    return this.mutate(sessionKey, (full) => {
      const segment = full.segments.find((item) => item.id === segmentId);
      if (!segment) throw new GrindError('not_found', `no part "${segmentId}"`);
      const action = segment.steps.find(({ do: one }) => one && 'id' in one && one.id === target)?.do;
      if (inviteOf(action) === undefined || (guess !== null && !guessFits(action, guess))) {
        throw new GrindError('validation', 'nothing to guess there');
      }
      return {
        lecture: full.lecture,
        segments: full.segments.map((item) =>
          item.id === segmentId ? { ...item, guesses: target in (item.guesses ?? {}) ? item.guesses : { ...(item.guesses ?? {}), [target]: guess === null ? null : [...guess] } } : item,
        ),
      };
    }, signal);
  }

  async setReply(
    sessionKey: string,
    segmentId: string,
    reply: string | null,
    mends?: string,
    signal?: AbortSignal,
  ): Promise<{ view: LectureView; owed: boolean }> {
    let owedResult = false;
    await this.mutate(sessionKey, (full) => {
      const segment = full.segments.find((item) => item.id === segmentId);
      if (!segment) throw new GrindError('not_found', `no part "${segmentId}"`);
      if (segment.dropped) throw new GrindError('conflict', 'this question was replaced');
      if (segment.steps.at(-1)?.do?.type !== 'ask') throw new GrindError('validation', 'this part has no question');
      if (segment.reply !== undefined) throw new GrindError('conflict', 'this question is already answered');
      const repliedAfter = Math.max(0, ...full.segments.map((item) => item.seq));
      const instant = mends === undefined ? instantAnswer(segment, reply, repliedAfter + 1, full.lecture.locale) : undefined;
      const owed = reply !== null && !instant;
      const ask = segment.steps.at(-1)?.do;
      const hasFix = ask?.type === 'ask' && fixFor(ask, reply) !== undefined;
      owedResult = owed;
      const updated = full.segments.map((item) =>
        item.id === segmentId
          ? {
              ...item,
              reply,
              repliedAt: new Date().toISOString(),
              repliedAfter,
              ...(owed ? { owed: true, ...(mends !== undefined ? { repairFor: mends } : {}) } : {}),
              ...(hasFix && !instant ? { fixBypassed: true } : {}),
            }
          : item,
      );
      const segments = instant ? [...updated, instant] : updated;
      return {
        lecture: mends !== undefined && !full.lecture.raised ? { ...full.lecture, mends } : full.lecture,
        segments,
      };
    }, signal);
    return { view: this.requireView(sessionKey), owed: owedResult };
  }

  /** Persist a targeted follow-up on the original question inside the same keyed write queue. */
  async setFollowup(sessionKey: string, segmentId: string, move: AskFollowMove, signal?: AbortSignal): Promise<LectureView> {
    return this.mutate(sessionKey, (full) => {
      const segment = full.segments.find((item) => item.id === segmentId);
      if (!segment) throw new GrindError('not_found', `no part "${segmentId}"`);
      const result = advanceFollowup(segment, move, new Date().toISOString());
      if (!result.ok) throw new GrindError(result.code === 'validation' ? 'validation' : 'conflict', result.message);
      if (!result.changed) return full;
      return { lecture: full.lecture, segments: full.segments.map((item) => item.id === segmentId ? { ...item, followup: result.followup } : item) };
    }, signal);
  }

  sayPrepared(sessionKey: string, id: string, signal?: AbortSignal): Promise<LectureView> {
    return this.mutate(sessionKey, (full) => {
      const segment = full.segments.find((item) => item.id === id);
      const lastSeq = full.segments.at(-1)?.seq ?? 0;
      const instant = segment?.reply === undefined || !segment ? undefined : instantAnswer(segment, segment.reply, lastSeq + 1, full.lecture.locale);
      if (!segment || !instant) return full;
      const segments = [
        ...full.segments.map((item) => item.id === id ? { ...item, owed: undefined, repairFor: undefined, fixBypassed: undefined } : item),
        instant,
      ];
      const nextView: LectureView = { lecture: full.lecture, segments };
      const mends = !full.lecture.raised ? pending(viewForTelling(nextView)).written.find((item) => item.repairFor)?.repairFor : undefined;
      return { lecture: { ...full.lecture, mends }, segments };
    }, signal);
  }

  addSegment(
    sessionKey: string,
    input: AddSegmentInput,
    signal?: AbortSignal,
  ): Promise<{ segment: Segment; view: LectureView; discarded: string[] }> {
    let resultSegment: Segment | undefined;
    let discardedIds: string[] = [];
    return this.mutate(sessionKey, (full) => {
      const before = viewForTelling(full);
      if ((input.forLecture !== undefined && before.lecture.createdAt !== input.forLecture) || (input.emptyOnly && !untouchedBoard(before))) {
        throw new GrindError('conflict', 'rejected: the lecture changed before the segment was saved. Check the active lecture and pending requests.');
      }
      const expected = input.replan;
      const discarded = expected ? discardable(before) : [];
      if (expected && (expected.size !== discarded.length || discarded.some(({ id }) => !expected.has(id)))) {
        throw new GrindError('conflict', 'rejected: the pending parts changed while preparing this part. Nothing was replaced. Check the current board and replan only what has not been taught.');
      }
      const { replyTo, answered, remaining, otherRepair, owed, mends } = resolveAnswer(full, input);
      if (discarded.some((segment) => replyTo.includes(segment.id))) {
        throw new GrindError('conflict', 'rejected: cannot discard the question being answered');
      }
      const seq = (full.segments.at(-1)?.seq ?? 0) + 1;
      const { asked, question } = answered[0] ?? {};
      const discardedSet = new Set(discarded.map((item) => item.id));
      const continuation = replyTo.length === 1
        ? before.segments.find((part) => part.id === replyTo[0] && part.more && !part.dropped)
        : undefined;
      const frame = answered[0]?.cursor ?? (continuation && before.lecture.cursor?.segmentId === continuation.id
        ? before.lecture.cursor : continuation?.frame);
      // Completion belongs to the lesson that asked the final written question.
      const closes = input.kind === 'answer' && input.last && !input.more && owed?.kind === 'lesson'
        && !before.segments.some((part) => part.kind === 'lesson' && part.seq > owed.seq && !part.dropped && !discardedSet.has(part.id));
      let segments = full.segments.map((item) => {
        if (discardedSet.has(item.id)) return { ...item, dropped: true };
        if (item.id === owed?.id && (closes || input.missed?.length)) {
          return {
            ...item,
            ...(input.missed?.length ? { missed: [...new Set(input.missed)] } : {}),
            ...(closes ? { last: true, ...(input.sheet ? { sheet: input.sheet } : {}) } : {}),
          };
        }
        return item;
      });
      const covers = [...new Set([...(input.covers ?? []), ...answered.flatMap((hand) => hand.point ? [hand.point] : [])])];
      const segment: Segment = {
        v: 1,
        id: `s${seq}`,
        sessionId: sessionKey,
        seq,
        kind: input.kind,
        title: input.title,
        steps: [...input.steps],
        createdAt: new Date().toISOString(),
        ...(covers.length ? { covers } : {}),
        ...(input.redraw?.length ? { redraw: input.redraw } : {}),
        ...(frame ? { frame: { ...frame } } : {}),
        ...(input.lost?.length ? { lost: [...input.lost] } : {}),
        ...(input.correction && input.kind === 'answer' ? { correction: true } : {}),
        ...(input.more && input.kind === 'answer' ? { more: true } : {}),
        ...(input.last && input.kind === 'lesson' ? { last: true } : {}),
        ...(input.kind === 'lesson' && input.wonder?.length ? { wonder: [...new Set(input.wonder)] } : {}),
        ...(input.kind === 'lesson' && input.card ? { card: input.card } : {}),
        ...(input.last && input.kind === 'lesson' && input.sheet ? { sheet: input.sheet } : {}),
        ...(input.kind === 'answer' ? { replyTo: [...replyTo] } : {}),
        ...(input.anchor && input.kind === 'answer' ? { anchor: input.anchor } : {}),
        ...(answered.length > 1 ? { answeredHands: answered } : {}),
        ...(asked ? { circled: asked } : {}),
        ...(question !== undefined ? { question } : {}),
        ...(mends ? { mends } : {}),
      };
      segments = [...segments, segment].sort((a, b) => a.seq - b.seq);
      const lecture = { ...full.lecture, ...(answered.length || owed?.repairFor || mends ? projectHands(remaining, otherRepair) : {}) };
      if (closes && !lecture.finishedAt && atEnd({ lecture, segments })) lecture.finishedAt = segment.createdAt;
      resultSegment = segment;
      discardedIds = discarded.map((item) => item.id);
      return { lecture, segments };
    }, signal).then((view) => {
      if (!resultSegment) throw new GrindError('internal', 'Segment write did not produce a segment');
      return { segment: resultSegment, view, discarded: discardedIds };
    });
  }

  async again(sessionKey: string, want?: string, signal?: AbortSignal): Promise<Lecture> {
    const before = await this.requireFull(sessionKey, signal);
    const last = before.envelope.segments.at(-1)?.seq ?? 0;
    const next = await this.mutate(sessionKey, (full) => ({
      lecture: startedAgain(full.lecture, last, LESSON_RULES, want),
      segments: full.segments,
    }), signal);
    return next.lecture;
  }

  async renewRest(sessionKey: string, dated = true, signal?: AbortSignal): Promise<{ lecture: Lecture; unheard: readonly Segment[]; part: number }> {
    const before = await this.requireFull(sessionKey, signal);
    const current = viewForTelling(before.envelope);
    const half = halfwayOf(current);
    if (!half || half.upto.last) throw new GrindError('conflict', 'there is nothing left of this lesson to write again');
    const unheardIds = new Set(half.ahead.map((item) => item.id));
    const after = await this.mutate(sessionKey, (full) => ({
      lecture: {
        ...full.lecture,
        wokenAfter: half.upto.seq,
        ...(dated ? { rules: LESSON_RULES, renewed: half.upto.seq, kept: undefined } : {}),
      },
      segments: full.segments.map((item) => (unheardIds.has(item.id) ? { ...item, dropped: true } : item)),
    }), signal);
    return { lecture: after.lecture, unheard: half.ahead, part: half.part };
  }

  tell(sessionKey: string, lines: readonly ToldLine[], signal?: AbortSignal): Promise<LectureView> {
    if (!lines.length || lines.length > 12 || lines.some((line) => !line.text.trim() || line.text.trim().length > 400)) {
      throw new GrindError('validation', 'Retell requires 1 to 12 non-empty lines of at most 400 characters');
    }
    return this.mutate(sessionKey, (full) => {
      const current = viewForTelling(full);
      const retells = current.lecture.retells ?? [];
      const before = Math.max(0, ...(current.lecture.past ?? []).flatMap((item) => (item.retells ?? []).map((retell) => retell.no)));
      const last = retells.at(-1);
      const next: Retell = {
        no: last ? last.no + (last.back ? 1 : 0) : before + 1,
        lines: lines.map(({ text, circled, spoken }) => ({
          text: text.trim(),
          ...(circled && stepExists(full, circled.at) ? { circled } : {}),
          ...(spoken ? { spoken: true } : {}),
        })),
        toldAt: new Date().toISOString(),
      };
      const updated = [...(last && !last.back ? retells.slice(0, -1) : retells), next].slice(-KEEP_ROUNDS);
      return { lecture: { ...full.lecture, retells: updated }, segments: full.segments };
    }, signal);
  }

  heed(sessionKey: string, no: number, back: HeardBack, signal?: AbortSignal): Promise<LectureView> {
    return this.mutate(sessionKey, (full) => {
      const retells = full.lecture.retells ?? [];
      if (!retells.some((item) => item.no === no && !item.back)) {
        throw new GrindError('conflict', 'the learner is not explaining anything right now');
      }
      return {
        lecture: { ...full.lecture, retells: retells.map((item) => item.no === no ? { ...item, back } : item) },
        segments: full.segments,
      };
    }, signal);
  }

  async jot(sessionKey: string, change: JotChange, signal?: AbortSignal): Promise<readonly Jot[]> {
    this.assertKey(sessionKey);
    const parsed = JotChange.parse(change);
    return this.queue.run(sessionKey, async () => {
      let entry = this.cache.get(sessionKey);
      if (!entry) {
        await this.load(sessionKey, signal);
        entry = this.cache.get(sessionKey);
        if (!entry) throw new GrindError('not_found', 'this conversation has no lecture');
      }
      for (let attempt = 0; attempt < MAX_CONFLICT_RETRIES; attempt += 1) {
        const current = this.cache.get(sessionKey) ?? entry;
        const jots = withJots(current.jots.jots, parsed);
        if (jots.length > MOST_JOTS) throw new GrindError('validation', 'too many notes on this board');
        const book: JotBook = JotBookSchema.parse({ sessionId: sessionKey, jots });
        try {
          const saved = await this.persistence.saveJots(sessionKey, book, current.jotRevision === 0 ? null : current.jotRevision, signal);
          current.jots = saved.value;
          current.jotRevision = saved.revision;
          this.emit(sessionKey);
          return structuredClone(saved.value.jots);
        } catch (error) {
          if (!isRevisionConflict(error) || attempt === MAX_CONFLICT_RETRIES - 1) throw error;
          await this.reloadJots(sessionKey, signal);
        }
      }
      throw new GrindError('revision_conflict', 'Jot write failed after retrying');
    }, signal);
  }

  async flush(signal?: AbortSignal): Promise<void> {
    await this.queue.onIdle();
    if (signal?.aborted) throw new GrindError('cancelled', 'Operation cancelled');
  }

  private async patchLecture(sessionKey: string, patch: Partial<Lecture>, signal?: AbortSignal): Promise<LectureView> {
    return this.mutate(sessionKey, (full) => ({ lecture: { ...full.lecture, ...patch }, segments: full.segments }), signal);
  }

  private async mutate(
    sessionKey: string,
    transition: (full: LectureView) => LectureView,
    signal?: AbortSignal,
  ): Promise<LectureView> {
    this.assertKey(sessionKey);
    return this.queue.run(sessionKey, async () => {
      let entry = this.cache.get(sessionKey);
      if (!entry) {
        await this.load(sessionKey, signal);
        entry = this.cache.get(sessionKey);
      }
      if (!entry) throw new GrindError('not_found', 'this conversation has no lecture');
      for (let attempt = 0; attempt < MAX_CONFLICT_RETRIES; attempt += 1) {
        const current = this.cache.get(sessionKey) ?? entry;
        const next = sortedEnvelope(transition(structuredClone(current.envelope)));
        try {
          const saved = await this.persistence.saveLecture(sessionKey, next, current.revision, signal);
          current.envelope = sortedEnvelope(saved.value);
          current.revision = saved.revision;
          this.emit(sessionKey);
          return this.requireView(sessionKey);
        } catch (error) {
          if (!isRevisionConflict(error) || attempt === MAX_CONFLICT_RETRIES - 1) throw error;
          await this.reloadEnvelope(sessionKey, signal);
        }
      }
      throw new GrindError('revision_conflict', 'Lecture write failed after retrying');
    }, signal);
  }

  private async requireFull(sessionKey: string, signal?: AbortSignal): Promise<CacheEntry> {
    if (!this.cache.has(sessionKey)) await this.load(sessionKey, signal);
    const entry = this.cache.get(sessionKey);
    if (!entry) throw new GrindError('not_found', 'this conversation has no lecture');
    return entry;
  }

  private async reloadEnvelope(sessionKey: string, signal?: AbortSignal): Promise<void> {
    const snap = await this.persistence.loadLecture(sessionKey, signal);
    if (!snap) throw new GrindError('not_found', 'this conversation has no lecture');
    const entry = this.cache.get(sessionKey);
    if (entry) {
      entry.envelope = sortedEnvelope(snap.value);
      entry.revision = snap.revision;
    } else {
      const jots = await this.persistence.loadJots(sessionKey, signal);
      this.cache.set(sessionKey, {
        envelope: sortedEnvelope(snap.value),
        revision: snap.revision,
        jots: jots?.value ?? { sessionId: sessionKey, jots: [] },
        jotRevision: jots?.revision ?? 0,
      });
    }
  }

  private async reloadJots(sessionKey: string, signal?: AbortSignal): Promise<void> {
    const snap = await this.persistence.loadJots(sessionKey, signal);
    const entry = this.cache.get(sessionKey);
    if (!entry) return;
    entry.jots = snap?.value ?? { sessionId: sessionKey, jots: [] };
    entry.jotRevision = snap?.revision ?? 0;
  }

  private emit(sessionKey: string): void {
    const entry = this.cache.get(sessionKey);
    if (!entry) return;
    const change: LectureChange = {
      sessionKey,
      view: viewForTelling(entry.envelope),
      jots: structuredClone(entry.jots.jots),
      revision: entry.revision,
      jotRevision: entry.jotRevision,
    };
    for (const listener of [...(this.listeners.get(sessionKey) ?? [])]) listener(change);
    for (const listener of [...this.allListeners]) listener(change);
  }

  private assertKey(key: string): void {
    if (!SAFE_KEY.test(key)) throw new GrindError('validation', `Invalid lecture session key: ${key}`);
  }
}

function sortedEnvelope(view: LectureView): LectureView {
  return { lecture: view.lecture, segments: [...view.segments].sort((a, b) => a.seq - b.seq) };
}

function stepExists(view: LectureView, at: string): boolean {
  const [id, raw] = at.split(':');
  const segment = view.segments.find((item) => item.id === id && !item.dropped);
  return Boolean(segment && raw !== undefined && Number.isInteger(Number(raw)) && segment.steps[Number(raw)] !== undefined);
}

function assertRate(rate: number): void {
  if (!Number.isFinite(rate) || rate < 0.25 || rate > 4) throw new GrindError('validation', 'Playback rate must be between 0.25 and 4');
}

function isRevisionConflict(error: unknown): boolean {
  return error instanceof GrindError && error.code === 'revision_conflict';
}
