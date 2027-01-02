import type { GuessAction } from '../core/model/lecture/guess';
import { inviteOf } from '../core/model/lecture/guess';
import type { Beat } from '../core/model/lecture/order';
import { orderBeats } from '../core/model/lecture/order';
import { linesOf } from '../core/model/lecture/said';
import { aloudOf } from '../core/model/lecture/said';
import { drawingMs, speechMs } from '../core/model/lecture/timing';
import type { Guess, Segment } from '../core/model/lecture/types';
import { type AskState, openFollowup } from '../views/board/followup';
import type { Breakpoint, Pace, Phase, PlaybackCursor, PlayerHooks, PlayerLine, PlayerView } from './playing';
import { anchorsFor, beatLines, breakpoint, BREATH_MS, comingUp, cueOf, cursorOf, GAP_MS, GATE_MS, goesOn, isYours, repliedTo, restoreAt, restPhaseOf, saidIn, spokenOf, stoppedAt } from './playing';
import type { Voice } from './voice';
import { silentVoice } from './voice';

export type { Pace, Phase, PlayerHooks, PlayerView } from './playing';

export class LecturePlayer {
  private segments: readonly Segment[] = [];
  private readonly anchors = new Map<string, string>();
  private order: Beat[] = [];
  private shown = 0;
  private active = -1;
  private phase: Phase = 'empty';
  private pace: Pace = 'flow';
  private rate = 1;
  private voice: Voice = silentVoice;
  private instant = false;
  private readonly hooks: PlayerHooks;
  private breaks: Breakpoint[] = [];
  private raised = false;
  private sent: ReadonlySet<string> | undefined;
  private followup: { id: string; pending: boolean; resume: boolean } | undefined;
  private offer = false;
  private held: string | undefined;
  private guesses = new Map<string, Guess>();
  private flowing = false;
  private only: string | undefined;
  private reading = false;
  private run: string | undefined;
  private since: string | undefined;
  private reached: PlaybackCursor | undefined;

  private sentences: PlayerLine[] = [];
  private sentence = 0;
  private sentenceMs = 0;
  private heard = 0;
  private from = 0;
  private spoke = false;
  private speechDone = true;
  private finished = true;
  private live = false;
  private drawing = false;
  private waited = 0;
  private rest = 0;
  private elapsed = Infinity;
  private duration = 0;
  private stopVoice: () => void = () => {};

  private view: PlayerView;
  private readonly listeners = new Set<() => void>();
  private readonly frames = new Set<() => void>();
  private disposed = false;

  constructor(hooks: PlayerHooks = {}, voice?: Voice) {
    this.hooks = hooks;
    if (voice) this.voice = voice;
    this.view = this.snapshot();
  }

  readonly subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  readonly getView = (): PlayerView => this.view;

  readonly onFrame = (fn: () => void): (() => void) => {
    this.frames.add(fn);
    return () => { this.frames.delete(fn); };
  };

  readonly parkedAt = (beat: number): { elapsed: number; duration: number } | undefined =>
    this.breaks.findLast((at) => at.key === this.order[beat]?.key)?.experiment;

  readonly elapsedOf = (beat: number): number =>
    this.parkedAt(beat)?.elapsed ?? (this.heldAt(beat) ? 0 : beat < this.active ? Infinity : beat > this.active ? (beat < this.shown ? Infinity : 0) : this.elapsed);

  readonly durationOf = (beat: number): number => this.parkedAt(beat)?.duration ?? (beat === this.active ? this.duration : 0);

  progressOfBeat(beat: number): number {
    if (this.instant) return 1;
    const elapsed = this.elapsedOf(beat);
    if (elapsed === Infinity || (beat < this.active && !this.heldAt(beat))) return 1;
    const duration = this.durationOf(beat) || drawingMs(this.order[beat]?.step ?? { say: "" }, speechMs(aloudOf(this.order[beat]?.step.say ?? ''), this.rate));
    if (duration <= 0) return 1;
    return Math.max(0, Math.min(1, elapsed / duration));
  }

  guessAt(beat: number): Guess | undefined {
    const { key = '', segment, step } = this.order[beat] ?? {};
    return this.guesses.has(key) ? this.guesses.get(key) : step?.do && 'id' in step.do ? segment?.guesses?.[step.do.id] : undefined;
  }

  heldAt(beat: number): boolean {
    return this.held !== undefined && this.order[beat]?.key === this.held;
  }

  setOffer(offer: boolean): void {
    this.offer = offer;
    if (!offer) this.decide(null);
  }

  decide(guess: Guess): void {
    if (this.disposed || this.followup) return;
    const { key, segment, step } = this.order[this.active] ?? {};
    if (this.phase !== 'guessing' || !key || !segment || !step?.do || !('id' in step.do)) return;
    this.guesses.set(key, guess);
    this.hooks.onGuess?.(segment.id, step.do.id, guess);
    this.begin(this.active, true);
    this.emit();
  }

  load(segments: readonly Segment[], cursor?: PlaybackCursor, raised = false, allowFollowup = true): void {
    if (this.disposed) return;
    this.raised = raised;
    const held = this.followup;
    const waiting = allowFollowup ? segments.find(openFollowup) : undefined;
    // A cursor notification may arrive before the open request is saved.
    if (waiting) {
      this.followup = { id: waiting.id, pending: false, resume: held?.id === waiting.id && held.resume };
    } else if (!held?.pending || !segments.some((s: Segment & AskState) =>
      s.id === held.id && !s.dropped && !s.fixBypassed && !s.followup)) {
      this.followup = undefined;
    }
    const first = this.segments.length === 0;
    const before = new Set(this.segments.map(({ id }) => id));
    this.segments = segments;
    const { key: activeKey, step: was, segment: old } = this.order[this.active] ?? {};
    const shownKeys = new Set(this.order.slice(0, this.shown).map(({ key }) => key));
    if (first && cursor) shownKeys.add(`${cursor.segmentId}:0`);
    for (const [id, anchor] of anchorsFor(segments, this.anchors, activeKey ?? (cursor && `${cursor.segmentId}:${cursor.step}`))) {
      this.anchors.set(id, anchor);
      this.hooks.onAnchor?.(id, anchor);
    }
    this.order = orderBeats(segments, this.anchors, shownKeys);
    if (first && cursor) {
      const restored = restoreAt(this.order, cursor, this.reading);
      this.shown = restored.shown;
      this.breaks = restored.breaks;
      this.phase = restored.phase;
      if (this.shown > 0) this.settle(this.shown - 1);
      if (this.phase === 'answered' && this.order[this.active]?.segment.more) this.asked();
    } else {
      this.active = this.order.findIndex(({ key }) => key === activeKey);
      this.shown = this.order.reduce((last, { key }, index) => shownKeys.has(key) ? index + 1 : last, 0);
    }
    if (this.phase === 'empty' && this.order.length > 0) this.phase = this.restPhase();
    else if (/^(asking|playing|paused)$/.test(this.phase) && was?.do?.type === 'ask' && old?.reply === undefined && this.answered()) {
      this.reportEnd();
      this.settle(this.active);
      this.sent = before;
      this.phase = this.restPhase();
      this.breathe();
    } else if (this.phase === 'part-end' || this.phase === 'done') this.phase = this.restPhase();
    if (!this.followup && /^(interrupted|paused|answered)$/.test(this.phase) && repliedTo(this.segments, this.sent, this.order[this.shown])) this.begin(this.shown);
    if (waiting) {
      // A restored exercise must be reachable even if its cursor write was interrupted.
      const index = this.order.findIndex(beat => beat.segment.id === waiting.id && beat.step.do?.type === 'ask');
      if (index >= this.shown) {
        this.shown = index + 1;
        this.settle(index);
        this.phase = this.restPhase();
      } else if (this.phase === 'playing') {
        this.hush();
        this.phase = 'paused';
      }
    }
    if (first && this.reading && this.phase === 'paused' && !this.yours()) this.next();
    if (held?.resume && !this.followup && this.phase === 'paused' && !this.reading) return this.play();
    this.emit();
  }

  get followupId(): string | undefined { return this.followup?.id; }

  holdFollowup(id: string): void {
    if (this.disposed || this.followup) return;
    this.followup = { id, pending: true, resume: this.phase === 'playing' };
    if (this.phase === 'playing') { this.hush(); this.phase = 'paused'; }
    this.emit();
  }

  /** Roll back a failed open. Saved attempts are released only by load. */
  releaseFollowup(id: string): void {
    if (this.followup?.id !== id || !this.followup.pending) return;
    const { resume } = this.followup;
    this.followup = undefined;
    if (resume && this.phase === 'paused' && !this.reading) this.play();
    else this.emit();
  }

  setVoice(voice: Voice): void {
    if (this.voice === voice || this.disposed) return;
    this.voice = voice;
    if (this.phase === 'playing' && !this.speechDone) this.say(this.sentence, this.at());
    this.emit();
  }

  setInstant(instant: boolean): void { this.instant = instant; }
  setPace(pace: Pace): void { this.pace = pace; this.emit(); }

  setRate(rate: number): void {
    if (!Number.isFinite(rate) || rate < 0.25 || rate > 4) return;
    const from = this.at();
    this.rate = rate;
    if (this.phase === 'playing' && !this.speechDone) this.say(this.sentence, from);
    this.emit();
  }

  setReading(on: boolean): void {
    if (this.followup || this.reading === on) return;
    this.reading = on;
    this.flowing = false;
    if (on && (this.phase === 'playing' || this.phase === 'paused') && !this.yours()) { this.hush(); this.finish(true); }
    this.emit();
  }

  play(): void {
    if (this.disposed || this.followup) return;
    if (this.phase === 'answered' || this.phase === 'interrupted') return this.resume();
    if (this.phase === 'playing' || this.phase === 'asking' || this.phase === 'guessing' || this.phase === 'empty') return;
    if (this.finished) this.next();
    else { this.phase = 'playing'; this.say(this.sentence, this.at()); }
    this.emit();
  }

  pause(): void {
    if (this.disposed) return;
    if (this.onward()) { this.flowing = false; this.emit(); return; }
    if (this.phase !== 'playing') return;
    this.hush();
    this.phase = 'paused';
    this.emit();
  }

  nextStep(): void {
    if (this.disposed || this.followup || this.phase === 'empty') return;
    if (this.phase === 'interrupted' || this.phase === 'answered') return this.resume();
    // A fast Next while the question is being read must finish that step
    // before a concurrent reply can insert its explanation.
    if (this.order[this.active]?.step.do?.type === 'ask' && !this.answered()) return this.skip();
    if (this.phase === 'playing') this.pause();
    this.flowing = false;
    this.hush();
    if (this.shown >= this.order.length) this.finish(true);
    else { this.reportEnd(); this.begin(this.shown); }
    this.emit();
  }

  interrupt(): void {
    if (this.disposed || this.followup || this.active < 0 || this.phase === 'interrupted') return;
    this.hush();
    if (this.phase !== 'answered') {
      this.breaks.push({ ...breakpoint(this.order[this.active], this.sentence, this.at(), this.finished, this.phase, this.elapsed, this.duration), ...(this.since !== undefined ? { since: this.since } : {}) });
    }
    this.elapsed = Infinity;
    this.flowing = false;
    this.phase = 'interrupted';
    this.sent = undefined;
    this.emit();
  }

  asked(sent = true): void {
    this.sent = sent ? new Set(this.segments.map(({ id }) => id)) : undefined;
  }

  resume(): void {
    if (this.disposed || this.followup) return;
    const straight = this.phase === 'interrupted' && this.sent === undefined;
    this.sent = undefined;
    const at = this.breaks.pop();
    const index = at ? this.order.findIndex(({ key }) => key === at.key) : -1;
    if (!at || index < 0) { this.next(); this.emit(); return; }
    if (at.phase === 'guessing' || at.phase === 'restart') { this.begin(index, true); this.emit(); return; }
    this.settle(index);
    this.since = at.since;
    if (at.experiment) { this.elapsed = at.experiment.elapsed; this.duration = at.experiment.duration; }
    if (at.finished) {
      this.phase = this.restPhase();
      this.breathe();
    } else {
      this.finished = false;
      this.phase = 'playing';
      this.say(at.sentence, straight ? at.from : 0);
    }
    this.emit();
  }

  back(): void {
    if (this.disposed || this.followup || this.active < 0) return;
    const fresh = this.phase !== 'playing' || (this.sentence === 0 && this.sentenceMs < 1500);
    this.breaks = [];
    this.begin(fresh ? Math.max(0, this.active - 1) : this.active);
    this.emit();
  }

  restart(): void {
    if (this.disposed || this.followup || this.order.length === 0) return;
    this.breaks = [];
    this.begin(0);
    this.emit();
  }

  replayFrom(segmentId: string): void {
    if (this.disposed || this.followup) return;
    const index = this.order.findIndex(({ segment }) => segment.id === segmentId);
    if (index < 0 || index >= this.shown) return;
    this.breaks = [];
    this.only = this.order[index]!.part;
    this.begin(index);
    this.emit();
  }

  skip(): void {
    if (this.disposed || this.followup || (this.phase !== 'playing' && this.phase !== 'paused')) return;
    if (this.sentence === -1) { this.elapsed = this.duration; this.phase = 'playing'; this.say(0); this.emit(); return; }
    this.hush();
    this.finish(true);
    this.emit();
  }

  tick(dt: number): void {
    if (this.disposed || this.followup || dt <= 0) return;
    if (this.onward() && (this.rest += dt) >= BREATH_MS) { this.next(); this.emit(); }
    if (this.phase !== 'playing') return;
    this.sentenceMs += dt;
    if (!this.live) { this.waited += dt; if (this.waited > GATE_MS) this.live = true; }
    if (this.live && !this.drawing) {
      this.drawing = this.speechDone || !!this.order[this.active]?.step.beside || spokenOf(this.sentences, this.sentence, this.heard, this.sentenceMs, this.rate) >= cueOf(this.order[this.active]?.step.do, this.sentences);
    }
    if (this.drawing) this.elapsed += dt;
    if (this.sentence === -1 && this.elapsed >= this.duration) { this.say(0); this.emit(); return; }
    if (this.speechDone && this.elapsed >= this.duration) {
      this.rest += dt;
      if (this.rest >= GAP_MS) { this.finish(false); this.emit(); return; }
    }
    for (const fn of [...this.frames]) fn();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hush();
    this.listeners.clear();
    this.frames.clear();
  }

  private begin(index: number, keep = false): void {
    this.sent = undefined;
    const beat = this.order[index];
    if (!beat) { this.phase = this.restPhase(); return; }
    this.hush();
    if (beat.part !== this.only) this.only = undefined;
    this.flowing = false;
    this.active = index;
    this.run ??= beat.key;
    this.shown = keep ? Math.max(this.shown, index + 1) : index + 1;
    const invite = this.inviteAt(index);
    if (invite !== undefined) this.held = beat.key;
    else if (this.held === beat.key) this.held = undefined;
    const guess = this.guessAt(index);
    this.sentences = invite === undefined ? beatLines(beat, guess, this.hooks.verdict) : linesOf(invite, saidIn(beat));
    this.duration = this.instant || invite !== undefined ? 0 : drawingMs(beat.step, speechMs(aloudOf(beat.step.say), this.rate));
    this.elapsed = 0;
    this.drawing = false;
    this.finished = false;
    this.phase = invite === undefined ? 'playing' : 'guessing';
    if (invite === undefined) this.reached = cursorOf(beat, this.reading);
    this.say(guess && beat.step.do?.type === 'physics' && this.duration > 0 ? -1 : 0);
  }

  private inviteAt(index: number): string | undefined {
    return this.offer && this.guessAt(index) === undefined ? inviteOf(this.order[index]?.step.do) : undefined;
  }

  private settle(index: number): void {
    const beat = this.order[index];
    this.hush();
    this.active = index;
    this.sentences = beat ? beatLines(beat, this.guessAt(index), this.hooks.verdict) : [];
    this.sentence = Math.max(0, this.sentences.length - 1);
    this.duration = 0;
    this.elapsed = Infinity;
    this.drawing = true;
    this.finished = true;
    this.speechDone = true;
  }

  private at(): number {
    const text = this.sentences[this.sentence]?.aloud ?? '';
    return this.speechDone ? text.length : this.spoke ? Math.max(this.from, stoppedAt(text, this.heard, this.sentenceMs, this.rate)) : this.from;
  }

  private say(index: number, from = 0): void {
    this.hush();
    if (this.reading && this.phase === 'playing') { this.finish(true); return; }
    this.sentence = index;
    this.sentenceMs = this.heard = this.from = 0;
    this.spoke = false;
    this.rest = this.waited = 0;
    this.live = this.speechDone = false;
    if (index === -1) { this.live = this.drawing = true; return; }
    const text = this.sentences[index]?.aloud;
    if (text === undefined) { this.speechDone = true; this.live = true; return; }
    const next = (): void => {
      if (index + 1 < this.sentences.length) this.say(index + 1);
      else this.speechDone = this.live = true;
      this.emit();
    };
    if (from > 0 && !/[\p{L}\p{N}]/u.test(text.slice(from))) return next();
    const before = speechMs(text, this.rate) * (from / (text.length || 1));
    this.from = from;
    this.sentenceMs = before;
    this.stopVoice = this.voice.speak(text, {
      rate: this.rate,
      from,
      onStart: () => { if (!this.disposed) { this.live = true; this.spoke = true; this.sentenceMs = before; this.emit(); } },
      onProgress: (at) => { this.heard = Math.max(this.heard, at); },
      onEnd: next,
      onFail: () => {
        if (this.disposed) return;
        this.voice = silentVoice;
        this.hooks.onVoiceFail?.();
        this.say(index, this.at());
        this.emit();
      },
    });
    this.voice.prepare?.(this.coming(index));
  }

  private coming(index: number): string[] {
    const beat = this.order[this.active];
    const flows = this.pace === 'flow' && this.only === undefined && this.breaks.length === 0 && (beat?.step.do?.type !== 'ask' || this.answered());
    const limit = this.voice.prefetchCount ?? 2;
    const ahead = this.order.slice(this.shown, this.shown + limit).map((then, at) => ({ beat: then, invite: this.inviteAt(this.shown + at) }));
    return comingUp(this.sentences.slice(index + 1), {
      waiting: this.phase === 'guessing' ? beat : undefined,
      beat,
      ahead,
      limit,
      flows,
    });
  }

  private hush(): void { this.stopVoice(); this.stopVoice = () => {}; }

  private reportEnd(): void {
    const beat = this.order[this.active];
    if (!this.finished && !this.reached && beat && beat.index === beat.segment.steps.length - 1 && !this.heldAt(this.active)) {
      this.hooks.onCursor?.(cursorOf(beat, true), this.rate);
    }
  }

  private finish(forced: boolean): void {
    this.reportEnd();
    const beat = this.order[this.active];
    const first = !this.finished;
    this.elapsed = Infinity;
    this.finished = true;
    this.speechDone = true;
    if (!beat) return;
    const next = this.order[this.shown];
    if (beat.step.do?.type === 'ask' && !this.answered()) this.phase = 'asking';
    else if (this.breaks.length > 0 && next?.segment.id !== beat.segment.id && !goesOn(next, this.breaks.at(-1))) {
      this.phase = 'answered';
      if (beat.segment.more) this.asked();
    } else if (next?.part !== beat.part) {
      this.phase = this.restPhase();
      this.breathe();
    } else if ((this.pace === 'step' && !forced) || (first && isYours(beat))) this.phase = 'paused';
    else this.next();
  }

  private breathe(): void { this.flowing = this.only === undefined && !isYours(this.order[this.active]); this.rest = 0; }

  private onward(): boolean {
    return !this.followup && this.flowing && !this.reading && this.phase === 'part-end' && this.pace === 'flow' && !this.awaits() && this.order[this.shown] !== undefined;
  }

  private next(): void {
    if (this.followup) return;
    const held = this.held === undefined ? -1 : this.order.findIndex(({ key }) => key === this.held);
    if (held >= 0 && held < this.active && this.order[this.shown]?.segment.kind !== 'answer') this.begin(held, true);
    else if (this.shown < this.order.length) this.begin(this.shown);
    else this.phase = this.restPhase();
  }

  private yours(): boolean { return this.finished && /^(?:paused|part-end)$/.test(this.phase) && isYours(this.order[this.active]); }
  private awaits(): boolean {
    const segment = this.order[this.active]?.segment;
    return this.sent !== undefined && !(segment?.reply === null && this.phase !== 'interrupted');
  }

  private answered(): boolean { return this.order[this.active]?.segment.reply !== undefined; }
  private restPhase(): Phase { return restPhaseOf(this.order, this.active, this.shown, this.segments, this.hooks.offline, this.raised); }

  private snapshot(): PlayerView {
    const next = this.order[this.shown];
    const caption = this.active < 0 ? '' : (this.sentences[this.sentence]?.text ?? '');
    return {
      phase: this.phase,
      yours: this.yours(),
      beats: this.order.slice(0, this.shown),
      active: this.active,
      caption,
      ...(this.breaks[0] !== undefined ? { halted: this.breaks[0].key } : {}),
      speaking: (this.phase === 'playing' || this.phase === 'guessing') && this.spoke && !this.speechDone,
      ...(this.sentences[this.sentence]?.comparingMark !== undefined ? { comparingMark: this.sentences[this.sentence]!.comparingMark } : {}),
      hasNext: next !== undefined,
      answerNext: next?.segment.kind === 'answer' && next.index === 0,
      awaiting: this.awaits(),
      onward: this.onward(),
      pace: this.pace,
      rate: this.rate,
      silent: this.voice.silent,
      reading: this.reading,
      since: this.since,
    };
  }

  private emit(): void {
    if (this.disposed) return;
    if (this.run) { this.since = this.run; this.run = undefined; }
    if (this.reached) { const at = this.reached; this.reached = undefined; this.hooks.onCursor?.(at, this.rate); }
    this.view = this.snapshot();
    for (const fn of [...this.listeners]) fn();
    for (const fn of [...this.frames]) fn();
  }
}

export type { GuessAction };
