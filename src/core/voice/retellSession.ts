import { joined } from '../model/lecture/cut';
import { countHeard, type Gap, gapsOf, type HeardRetell, lastHeard, openRetell, TELL_LENGTH, TELL_LINES } from '../model/lecture/retell';
import { aloudOf, linesOf, type Sentence } from '../model/lecture/said';
import type { Circled, LectureView, ToldLine } from '../model/lecture/types';
import type { EarKind, EarOffer, EarTrouble, Hearing } from './ear';

const ROOMY = 160;
const LOST_WAIT_MS = 2_500;

// A panel is recreated when the learner visits the quiz or returns home.
// Keep unfinished work in memory only, scoped to this telling and feedback round.
interface Unfinished {
  readonly lines: readonly TellLine[];
  readonly draft: Draft;
  readonly typing: boolean;
}
const unfinished = new Map<string, Unfinished>();
const draftSlot = (view: LectureView | undefined): string | undefined => view
  ? JSON.stringify([view.lecture.sessionId, view.lecture.createdAt, lastHeard(view.lecture)?.no ?? 0])
  : undefined;

export interface TellLine extends ToldLine {
  readonly visit?: number | undefined;
}

export interface Draft {
  readonly text: string;
  readonly spot?: Circled | undefined;
  readonly at?: number | undefined;
}

export type RetellStage = 'tell' | 'wait' | 'heard';

export interface RetellSessionState {
  readonly on: boolean;
  readonly stage: RetellStage;
  readonly busy: boolean;
  readonly typing: boolean;
  readonly lines: readonly TellLine[];
  readonly draft: Draft;
  readonly missed: boolean;
  readonly covered: boolean;
  readonly open: ReturnType<typeof openRetell>;
  readonly last: HeardRetell | undefined;
  readonly before: HeardRetell | undefined;
  readonly gaps: readonly Gap[];
  readonly picked: string | null;
  readonly hearing: { readonly id: string; readonly saying: string } | null;
  readonly lost: boolean;
  readonly declined: boolean;
  readonly rounds: number;
  readonly mic: 'off' | 'opening' | 'on' | 'stopping';
  readonly earKind: EarKind | null;
  readonly talkTrouble: EarTrouble | null;
  readonly talkLack: string | null;
  readonly pending: number;
  readonly notice: string | null;
}

export function saysAbout({ segments }: LectureView, at: string): Sentence[] {
  const [id, step, side] = at.split(':');
  const segment = segments.find((one) => one.id === id);
  const made = segment?.steps[Number(step)];
  if (!segment || !made) return [];
  const start = side === 'v' ? made.beside : made.do;
  const target = start && 'id' in start ? start.id : undefined;
  const more =
    target === undefined
      ? []
      : segment.steps.slice(Number(step) + 1).filter(({ do: action }) => action && 'target' in action && action.target === target);
  // Match whiteboard/playing.saidIn and beatLines so Speech can reuse each cached sentence.
  const around = segment.steps.map(({ say }) => say).join('\n');
  return [made, ...more].filter(({ say }) => say.trim()).slice(0, 4).flatMap(({ say }) => linesOf(say, around));
}

export interface FeynmanRetellOptions {
  readonly tell: (lines: readonly ToldLine[]) => Promise<unknown>;
  readonly getEars: () => Promise<EarOffer>;
  readonly speak: (text: string, onEnd: () => void, ahead?: string) => () => void;
  /** Queue replay sentences before the learner presses the hearing control. */
  readonly prefetch?: ((texts: readonly string[]) => void) | undefined;
  readonly initialView?: LectureView | undefined;
  readonly onChange?: (() => void) | undefined;
}

export class FeynmanRetellSession {
  #view: LectureView | undefined;
  #on = false;
  #telling = false;
  #lines: TellLine[] = [];
  #typing = false;
  #draft: Draft = { text: '' };
  #missed = false;
  #covered = true;
  #busy = false;
  #declined = false;
  #picked: string | null = null;
  #hearing: { id: string; saying: string } | null = null;
  #lost = false;
  #mic: RetellSessionState['mic'] = 'off';
  #earKind: EarKind | null = null;
  #talkTrouble: EarTrouble | null = null;
  #talkLack: string | null = null;
  #pending = 0;
  #notice: string | null = null;
  #running = false;
  #preferredWay: EarKind | undefined;

  #hearingHandle: Hearing | null = null;
  #lastHandle: Hearing | null = null;
  #visit = 0;
  #spots = new Map<number, Circled>();
  #quietStop: (() => void) | undefined;
  #replay = 0;
  #prefetched = new Map<string, number>();
  #lostTimer: number | undefined;
  #seenHeardNo: number | undefined;
  #micGen = 0;
  #listeners = new Set<() => void>();
  #disposed = false;

  constructor(private readonly options: FeynmanRetellOptions) {
    this.#view = options.initialView;
    if (options.initialView) {
      this.#seenHeardNo = lastHeard(options.initialView.lecture)?.no;
    }
  }

  get state(): RetellSessionState {
    const lecture = this.#view?.lecture;
    const open = lecture ? openRetell(lecture) : undefined;
    const last = lecture ? lastHeard(lecture) : undefined;
    const before = lecture && last ? lastHeard(lecture, last.no) : undefined;
    const gaps = last ? gapsOf(last) : [];
    const stage: RetellStage = this.#telling ? 'tell' : open ? 'wait' : last ? 'heard' : 'tell';
    return {
      on: this.#on,
      stage,
      busy: this.#busy,
      typing: this.#typing,
      lines: [...this.#lines],
      draft: this.#draft,
      missed: this.#missed,
      covered: this.#on && stage === 'tell' && this.#covered,
      open,
      last,
      before,
      gaps,
      picked: this.#picked,
      hearing: this.#hearing ? { ...this.#hearing } : null,
      lost: this.#lost,
      declined: this.#declined,
      rounds: last?.no ?? 0,
      mic: this.#mic,
      earKind: this.#earKind,
      talkTrouble: this.#talkTrouble,
      talkLack: this.#talkLack,
      pending: this.#pending,
      notice: this.#notice,
    };
  }

  get summary(): { readonly right: number; readonly left: number; readonly unreviewed: number } {
    const s = this.state;
    if (!s.last) return { right: 0, left: 0, unreviewed: 0 };
    const facts = countHeard(s.last);
    return { right: facts.right, left: facts.left, unreviewed: facts.unreviewed?.length ?? 0 };
  }

  updateView(view: LectureView): void {
    if (this.#disposed) return;
    if (draftSlot(this.#view) !== draftSlot(view)) {
      this.#remember();
      this.#hush();
      this.#telling = false;
      this.#lines = [];
      this.#draft = { text: '' };
    }
    this.#view = view;
    this.#checkLostTimer();
    this.#maybeSpeakFeedback();
    this.#emit();
  }

  setRunning(running: boolean): void {
    if (this.#running === running) return;
    this.#running = running;
    this.#checkLostTimer();
    this.#emit();
  }

  setPreferredWay(way: EarKind | undefined): void {
    this.#preferredWay = way;
  }

  start(): void {
    if (this.#disposed) return;
    this.#declined = false;
    if (!this.#resume()) this.#begin([]);
  }

  show(): void {
    this.#on = true;
    if (this.state.gaps[0]) this.pick(this.state.gaps[0]);
    this.#emit();
  }

  close(): void {
    this.#hush();
    void this.#stopTalk();
    this.#on = false;
    if (this.state.stage !== 'tell') this.#telling = false;
    this.#emit();
  }

  decline(): void {
    this.#declined = true;
    this.#emit();
  }

  again(): void {
    if (this.#resume()) return;
    const last = this.state.last;
    const spoken = last?.lines.some(({ spoken }) => spoken);
    this.#begin(spoken ? [] : (last?.lines ?? []));
  }

  reuse(): void {
    const last = this.state.last;
    if (last) {
      this.#lines = [...last.lines];
      this.#typing = true;
      this.#on = true;
      this.#telling = true;
      this.#emit();
    }
  }

  type(on: boolean): void {
    if (on) {
      void this.#stopTalk();
      this.#typing = true;
      this.#draft = { ...this.#draft, text: this.#draft.text };
    } else {
      if (this.#draft.text.trim()) this.#lines = this.#settled();
      this.#typing = false;
      this.#draft = { text: '', ...(this.#draft.spot ? { spot: this.#draft.spot } : {}) };
    }
    this.#emit();
  }

  point(circled: Circled | null): void {
    this.#missed = circled === null;
    if (circled) {
      this.#draft = { ...this.#draft, spot: circled };
      this.#aim(circled);
    } else {
      this.#aim(undefined);
    }
    this.#emit();
  }

  unpoint(): void {
    const { spot: _spot, ...rest } = this.#draft;
    this.#draft = rest;
    this.#aim(undefined);
    this.#emit();
  }

  write(text: string): void {
    this.#draft = { ...this.#draft, text: text.slice(0, TELL_LENGTH) };
    this.#emit();
  }

  add(): void {
    this.#lines = this.#settled();
    this.#draft = { text: '', ...(this.#draft.spot ? { spot: this.#draft.spot } : {}) };
    this.#missed = false;
    this.#emit();
  }

  change(at: number): void {
    const kept = this.#settled();
    const line = kept[at];
    if (!line || this.#draft.at === at) return;
    this.#stopTalkSync();
    this.#typing = true;
    this.#lines = kept;
    this.#draft = { text: line.text, at, ...(line.circled ? { spot: line.circled } : {}) };
    this.#emit();
  }

  drop(at: number): void {
    this.#lines = this.#lines.filter((_, i) => i !== at);
    if (this.#draft.at === at) this.#draft = { text: '' };
    else if (this.#draft.at !== undefined && this.#draft.at > at) this.#draft = { ...this.#draft, at: this.#draft.at - 1 };
    this.#emit();
  }

  peek(): void {
    this.#covered = !this.#covered;
    this.#emit();
  }

  async startMic(kind?: EarKind): Promise<void> {
    if (this.#disposed || this.#mic === 'opening' || this.#mic === 'on') return;
    if (this.#typing) {
      if (this.#draft.text.trim()) this.#lines = this.#settled();
      this.#typing = false;
      this.#draft = { text: '', ...(this.#draft.spot ? { spot: this.#draft.spot } : {}) };
    }
    const gen = ++this.#micGen;
    this.#mic = 'opening';
    this.#talkTrouble = null;
    this.#talkLack = null;
    this.#notice = null;
    this.#emit();
    let offer: EarOffer;
    try {
      offer = await this.options.getEars();
    } catch {
      this.#mic = 'off';
      this.#talkLack = 'unknown';
      this.#typing = true;
      this.#emit();
      return;
    }
    if (this.#disposed || this.#mic !== 'opening' || gen !== this.#micGen) return;
    const wanted = kind ?? this.#preferredWay ?? offer.ears[0]?.kind;
    const ear = offer.ears.find((one) => one.kind === wanted) ?? offer.ears[0];
    if (!ear) {
      this.#mic = 'off';
      this.#talkLack = offer.lack ?? 'unknown';
      this.#typing = true;
      this.#emit();
      return;
    }
    try {
      const handle = await ear.open(this.#visit, {
        onLevel: () => undefined,
        onText: (text, tag) => this.#onSpeechText(text, tag),
        onPending: (count) => {
          this.#pending = count;
          this.#emit();
        },
        onTrouble: (trouble) => {
          this.#talkTrouble = trouble;
          this.#emit();
        },
      });
      if (this.#disposed || this.#mic !== 'opening' || gen !== this.#micGen) {
        handle.drop();
        return;
      }
      this.#hearingHandle = handle;
      this.#lastHandle = handle;
      this.#earKind = ear.kind;
      this.#mic = 'on';
    } catch (error) {
      const trouble = (error as { trouble?: EarTrouble }).trouble ?? 'failed';
      this.#mic = 'off';
      this.#talkTrouble = trouble;
      this.#talkLack = null;
      this.#typing = true;
    }
    this.#emit();
  }

  async pauseMic(): Promise<void> {
    if (this.#mic === 'off') return;
    const gen = ++this.#micGen;
    this.#mic = 'stopping';
    this.#emit();
    await this.#stopTalk();
    if (this.#micGen === gen) this.#mic = 'off';
    this.#emit();
  }

  async switchWay(kind: EarKind): Promise<void> {
    this.#preferredWay = kind;
    await this.#stopTalk();
    this.#mic = 'off';
    await this.startMic(kind);
  }

  retryTranscription(): void {
    (this.#hearingHandle ?? this.#lastHandle)?.retry();
  }

  async finish(): Promise<boolean> {
    if (this.#busy || this.#disposed) return false;
    this.#busy = true;
    this.#notice = null;
    this.#emit();
    await this.#stopTalk();
    this.#mic = 'off';
    if (this.#talkTrouble !== null && this.#pending > 0) {
      this.#busy = false;
      this.#notice = 'pending-unresolved';
      this.#emit();
      return false;
    }
    const all = this.#settled();
    if (all.length === 0) {
      this.#busy = false;
      this.#notice = 'empty';
      this.#emit();
      return false;
    }
    const ok = await this.#send(all);
    if (ok) this.#mic = 'off';
    return ok;
  }

  async skipPendingAndSubmit(): Promise<boolean> {
    this.#hearingHandle?.drop();
    this.#lastHandle?.drop();
    this.#hearingHandle = null;
    this.#lastHandle = null;
    this.#pending = 0;
    this.#talkTrouble = null;
    return this.finish();
  }

  retrySubmit(): void {
    const open = this.state.open;
    if (open) void this.#send(open.lines);
  }

  pick(gap: Gap): void {
    this.#picked = gap.id;
    this.#emit();
  }

  prefetchGap(gap: Gap): void {
    if (this.#disposed || !this.options.prefetch || !this.#view || !gap.shown) return;
    if (this.#prefetched.get(gap.id) === this.#replay) return;
    this.#prefetched.set(gap.id, this.#replay);
    this.options.prefetch(saysAbout(this.#view, gap.shown.at).map(({ aloud }) => aloud));
  }

  hear(gap: Gap): void {
    if (this.#hearing?.id === gap.id) {
      this.#hush();
      this.#emit();
      return;
    }
    this.#hush();
    this.pick(gap);
    const says = this.#view && gap.shown ? saysAbout(this.#view, gap.shown.at) : [];
    const replay = this.#replay;
    const next = (i: number): void => {
      if (this.#disposed || this.#replay !== replay) return;
      const saying = says[i];
      if (!saying) {
        this.#hush();
        this.#emit();
        return;
      }
      this.#hearing = { id: gap.id, saying: saying.text };
      this.#emit();
      // Let the selected adapter queue the next sentence as soon as playback starts.
      this.#quietStop = this.options.speak(saying.aloud, () => next(i + 1), says[i + 1]?.aloud);
      this.prefetchGap(gap);
    };
    next(0);
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#remember();
    this.#disposed = true;
    if (this.#lostTimer !== undefined) window.clearTimeout(this.#lostTimer);
    this.#lostTimer = undefined;
    this.#hush();
    this.#hearingHandle?.drop();
    this.#lastHandle?.drop();
    this.#hearingHandle = null;
    this.#lastHandle = null;
    this.#mic = 'off';
    this.#listeners.clear();
  }

  #remember(): void {
    const slot = draftSlot(this.#view);
    if (!slot || !this.#telling) return;
    unfinished.delete(slot);
    if (this.#lines.length || this.#draft.text.trim()) {
      unfinished.set(slot, { lines: this.#lines, draft: this.#draft, typing: this.#typing });
      if (unfinished.size > 32) unfinished.delete(unfinished.keys().next().value!);
    }
  }

  #resume(): boolean {
    if (this.#telling) {
      this.#on = true;
      this.#emit();
      return true;
    }
    const slot = draftSlot(this.#view);
    if (!slot) return false;
    const half = unfinished.get(slot);
    if (!half) return false;
    unfinished.delete(slot);
    this.#begin(half.lines, half);
    return true;
  }

  #begin(from: readonly TellLine[], half?: Unfinished): void {
    this.#hush();
    this.#hearingHandle?.drop();
    this.#lastHandle?.drop();
    this.#lastHandle = null;
    this.#mic = 'off';
    this.#visit += 1;
    this.#typing = half?.typing ?? (from.length > 0);
    this.#lines = from.map(({ text, circled, spoken }) => ({
      text,
      ...(circled ? { circled } : {}),
      ...(spoken ? { spoken } : {}),
    }));
    this.#draft = half?.draft ?? { text: '' };
    if (half && half.draft.at === undefined) this.#aim(half.draft.spot);
    this.#missed = false;
    this.#covered = true;
    this.#picked = null;
    this.#telling = true;
    this.#on = true;
    this.#talkTrouble = null;
    this.#talkLack = null;
    this.#notice = null;
    this.#emit();
  }

  async #send(lines: readonly TellLine[]): Promise<boolean> {
    const said: ToldLine[] = lines
      .slice(0, TELL_LINES)
      .map(({ text, circled, spoken }): ToldLine => ({ text: text.trim().slice(0, TELL_LENGTH), ...(circled ? { circled } : {}), ...(spoken ? { spoken: true } : {}) }))
      .filter(({ text }) => text.length > 0);
    if (!said.length) {
      this.#busy = false;
      this.#emit();
      return false;
    }
    try {
      const slot = draftSlot(this.#view);
      await this.options.tell(said);
      if (slot) unfinished.delete(slot);
      if (this.#disposed) return false;
      this.#telling = false;
      this.#draft = { text: '' };
      this.#picked = null;
      this.#busy = false;
      this.#emit();
      return true;
    } catch (error) {
      this.#busy = false;
      this.#notice = error instanceof Error ? error.message.slice(0, 120) : 'send-failed';
      this.#emit();
      return false;
    }
  }

  #settled(): TellLine[] {
    const text = this.#draft.text.trim();
    if (!text) return [...this.#lines].slice(0, TELL_LINES);
    const all = [...this.#lines];
    const next: TellLine = { text, ...(this.#draft.spot ? { circled: this.#draft.spot } : {}) };
    if (this.#draft.at === undefined) return [...all, next].slice(0, TELL_LINES);
    return all.map((line, i) =>
      i === this.#draft.at ? { ...next, ...(line.spoken ? { spoken: true } : {}) } : line,
    );
  }

  #onSpeechText(text: string, tag: number): void {
    if (!text.trim() || this.#disposed) return;
    const all = [...this.#lines];
    const end = all.at(-1);
    const circled = this.#spots.get(tag);
    const packed = all.length >= TELL_LINES;
    if (end && ((end.visit === tag && end.text.length + text.length <= ROOMY) || packed)) {
      all[all.length - 1] = { ...end, text: joined(end.text, text).slice(0, TELL_LENGTH) };
      this.#lines = all;
    } else {
      this.#lines = [...all, { text: text.slice(0, TELL_LENGTH), spoken: true, visit: tag, ...(circled ? { circled } : {}) }].slice(0, TELL_LINES);
    }
    this.#emit();
  }

  #aim(circled: Circled | undefined): void {
    this.#visit += 1;
    if (circled) this.#spots.set(this.#visit, circled);
    this.#hearingHandle?.mark(this.#visit);
  }

  #stopTalkSync(): void {
    void this.#hearingHandle?.stop();
  }

  async #stopTalk(): Promise<void> {
    const handle = this.#hearingHandle;
    this.#hearingHandle = null;
    if (!handle) return;
    await handle.stop();
    this.#pending = this.#talkTrouble !== null ? this.#pending : 0;
  }

  #hush(): void {
    this.#replay += 1;
    this.#quietStop?.();
    this.#quietStop = undefined;
    this.#hearing = null;
  }

  #checkLostTimer(): void {
    const s = this.state;
    const waiting = this.#on && s.stage === 'wait';
    if (this.#lostTimer !== undefined) {
      window.clearTimeout(this.#lostTimer);
      this.#lostTimer = undefined;
    }
    if (!waiting || this.#running || this.#disposed) {
      if (!waiting) this.#lost = false;
      return;
    }
    this.#lostTimer = window.setTimeout(() => {
      this.#lostTimer = undefined;
      if (this.#disposed || this.#running) return;
      this.#lost = true;
      this.#emit();
    }, LOST_WAIT_MS);
  }

  #maybeSpeakFeedback(): void {
    const s = this.state;
    const heardNo = this.#on && s.stage === 'heard' ? s.last?.no : undefined;
    if (heardNo === undefined || !s.last || this.#seenHeardNo === heardNo) return;
    this.#seenHeardNo = heardNo;
    this.#hush();
    if (s.gaps[0]) this.#picked = s.gaps[0].id;
    this.#quietStop = this.options.speak(aloudOf(s.last.back.say), () => undefined);
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #emit(): void {
    if (this.#disposed) return;
    this.options.onChange?.();
    for (const listener of this.#listeners) listener();
  }
}
