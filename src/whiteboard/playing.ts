import type { GuessAction } from '../core/model/lecture/guess';
import type { Beat } from '../core/model/lecture/order';
import { pendingParts } from '../core/model/lecture/pending';
import type { Sentence } from '../core/model/lecture/said';
import { linesOf } from '../core/model/lecture/said';
import { leavesToYou } from '../core/model/lecture/task';
import { speechMs } from '../core/model/lecture/timing';
import type { Action, Cursor, Guess, Segment } from '../core/model/lecture/types';
import { stepKey } from '../core/model/lecture/types';

// Older lesson files have no playing flag and represent a completed last step.
export type PlaybackCursor = Cursor & { playing?: boolean | undefined };
const answersHand = (s: Segment): boolean => !!(s.question || s.circled || s.replyTo?.some(id => id.startsWith('q')));
const heardEnd = (segment: Segment, cursor?: PlaybackCursor): boolean =>
  cursor?.segmentId === segment.id && cursor.step === segment.steps.length - 1 && !cursor.playing;

// A rewind changes the current board and question location. Reopening may instead
// resume the furthest lesson, unless a tutor answer still owns the breakpoint.
export function resumeCursor(segments: readonly Segment[], cursor?: PlaybackCursor, furthest?: PlaybackCursor): PlaybackCursor | undefined {
  if (!furthest) return cursor;
  const part = segments.find(s => s.id === cursor?.segmentId);
  if (part?.kind === 'answer') {
    if (!heardEnd(part, cursor) || part.more || answersHand(part)) return cursor;
    if (segments.some(s => s.more && part.replyTo?.includes(s.id))) return cursor;
    if (part.anchor === stepKey(furthest.segmentId, furthest.step)) return cursor;
  }
  return segments.some(s => s.id === furthest.segmentId && s.kind === 'lesson' && !s.dropped && s.steps[furthest.step])
    ? furthest : cursor;
}

export const GAP_MS = 450;
export const GATE_MS = 1500;
export const BREATH_MS = 2500;

export type Phase =
  | 'empty' | 'ready' | 'playing' | 'paused' | 'asking'
  | 'guessing' | 'interrupted' | 'answered' | 'part-end' | 'done';
export type Pace = 'flow' | 'step';

export interface PlayerView {
  readonly phase: Phase;
  readonly beats: readonly Beat[];
  readonly active: number;
  readonly caption: string;
  readonly speaking: boolean;
  readonly halted?: string | undefined;
  readonly comparingMark?: boolean | undefined;
  readonly hasNext: boolean;
  readonly answerNext: boolean;
  readonly awaiting: boolean;
  readonly onward: boolean;
  readonly yours: boolean;
  readonly pace: Pace;
  readonly rate: number;
  readonly silent: boolean;
  readonly reading: boolean;
  readonly since: string | undefined;
}

/** 只记到步，重开从被打断的那一步开头讲。沿锚点回溯，跳过已答完的追问和续答的前半段。 */
export function restoreAt(order: readonly Beat[], cursor: PlaybackCursor, reading: boolean): { shown: number; breaks: Breakpoint[]; phase: Phase } {
  const at = order.findIndex(({ key }) => key === stepKey(cursor.segmentId, cursor.step))
  const shown = at >= 0 && cursor.playing ? at : at + 1
  const breaks: Breakpoint[] = []
  let part = order[at]?.segment
  while (!reading && part?.kind === 'answer' && part.anchor) {
    const { anchor, frame, replyTo } = part
    const parent = order.find(b => b.key === anchor)
    if (!parent || parent.segment.seq >= part.seq) break
    const continuation = parent.segment.more && replyTo?.includes(parent.segment.id)
    if (!continuation && !answersHand(part)) break
    // 不等回答先往下听了，回答接在别处，不要再打断一次。
    if (!continuation && frame && stepKey(frame.segmentId, frame.step) !== anchor) break
    const finished = heardEnd(parent.segment, frame)
    if (!continuation && !(finished && parent.segment.kind === 'answer')) {
      const asking = parent.step.do?.type === 'ask' && parent.segment.reply === undefined
      breaks.push({ key: anchor, sentence: 0, from: 0, finished, phase: !finished ? 'restart' : asking ? 'asking' : 'paused', experiment: undefined })
    }
    part = parent.segment
  }
  const next = order[shown]
  const answered = !cursor.playing && next?.segment !== order[at]?.segment && !goesOn(next, breaks[0])
  return { shown, breaks: breaks.reverse(), phase: !breaks.length ? 'empty' : answered ? 'answered' : 'paused' }
}

/** 只在末步区分开始和结束。自己读一次摆完，直接报完成。 */
export function cursorOf({ segment, index }: Beat, finished: boolean): PlaybackCursor {
  const cursor: PlaybackCursor = { segmentId: segment.id, step: index }
  if (!finished && index === segment.steps.length - 1) cursor.playing = true
  return cursor
}

export interface PlayerHooks {
  readonly offline?: boolean;
  readonly onCursor?: (cursor: PlaybackCursor, rate: number) => void;
  readonly onAnchor?: (segmentId: string, anchor: string) => void;
  readonly onGuess?: (segmentId: string, target: string, guess: Guess) => void;
  readonly verdict?: (action: GuessAction, guess: Guess) => string;
  readonly onVoiceFail?: () => void;
}

export type PlayerLine = Sentence & { readonly comparingMark?: boolean };

export function beatLines(beat: Beat, guess: Guess | undefined, verdict: PlayerHooks['verdict']): PlayerLine[] {
  const response = guess ? verdict?.(beat.step.do as GuessAction, guess) ?? '' : '';
  const comparison = linesOf(response).map((line) => ({ ...line, comparingMark: beat.step.do?.type === 'physics' }));
  return [...comparison, ...linesOf(beat.step.say, saidIn(beat))];
}

export const saidIn = ({ segment }: Pick<Beat, 'segment'>): string => segment.steps.map(({ say }) => say).join('\n');

export interface Breakpoint {
  readonly key: string;
  readonly sentence: number;
  readonly from: number;
  readonly finished: boolean;
  readonly phase: Phase | 'restart';
  readonly experiment: { elapsed: number; duration: number } | undefined;
  readonly since?: string | undefined;
}

export const anchorsFor = (segments: readonly Segment[], known: ReadonlyMap<string, string>, at: string | undefined): (readonly [string, string])[] =>
  at === undefined ? [] : segments.flatMap(({ id, kind, anchor }) => kind === 'answer' && anchor === undefined && !known.has(id) ? [[id, at] as const] : []);

export function comingUp(
  rest: readonly Sentence[],
  options: {
    readonly waiting: Beat | undefined;
    readonly beat: Beat | undefined;
    readonly ahead: readonly { readonly beat: Beat; readonly invite: string | undefined }[];
    readonly flows: boolean;
    readonly limit?: number | undefined;
  },
): string[] {
  const { waiting, beat, ahead, flows, limit = 2 } = options;
  const out: Sentence[] = [...rest];
  let before = beat;
  for (const { beat: then, invite } of waiting?.step.do?.type === 'physics' ? [] : waiting ? [{ beat: waiting, invite: undefined }] : ahead) {
    if (out.length >= limit || (then.part !== before?.part && !flows)) break;
    out.push(...linesOf(invite ?? then.step.say, saidIn(then)));
    if (invite !== undefined || (then.step.do?.type === 'ask' && then.segment.reply === undefined)) break;
    before = then;
  }
  return out.slice(0, limit).map(({ aloud }) => aloud);
}

export function breakpoint(beat: Beat | undefined, sentence: number, from: number, finished: boolean, phase: Phase, elapsed: number, duration: number): Breakpoint {
  const action = beat?.step.do;
  const experiment = action?.type === 'physics' || action?.type === 'tune' ? { elapsed, duration } : undefined;
  return { key: beat?.key ?? '', sentence, from, finished, phase, experiment };
}

const aloudLength = (lines: readonly Sentence[]): number => lines.reduce((sum, { aloud }) => sum + aloud.length, 0);

export function spokenOf(lines: readonly Sentence[], at: number, heard: number, ms: number, rate: number): number {
  const text = lines[at]?.aloud ?? '';
  return aloudLength(lines.slice(0, at)) + (heard > 0 ? heard : text.length * Math.min(1, ms / speechMs(text, rate)));
}

export function stoppedAt(text: string, heard: number, ms: number, rate: number): number {
  let at = heard > 0 ? heard : Math.max(0, Math.floor(text.length * Math.min(1, ms / speechMs(text, rate))) - 2);
  while (at > 0 && /[A-Za-z0-9.]/.test(text[at] ?? '') && /[A-Za-z0-9.]/.test(text[at - 1]!)) at -= 1;
  return at;
}

export const repliedTo = (segments: readonly Segment[], sent: ReadonlySet<string> | undefined, next: Beat | undefined): boolean =>
  segments.some(({ id, kind }) => kind === 'answer' && sent?.has(id) === false) && next?.segment.kind === 'answer';

export const goesOn = (next: Beat | undefined, stopped: Breakpoint | undefined): boolean =>
  next?.segment.kind === 'answer' && (next.index === 0 || !stopped?.key.startsWith(`${next.segment.id}:`));

export const isYours = (beat: Beat | undefined): boolean => beat !== undefined && leavesToYou(beat.segment, beat.index);

export function restPhaseOf(order: readonly Beat[], active: number, shown: number, segments: readonly Segment[], offline = false, raised = false): Phase {
  const beat = order[active];
  if (!beat) return order.length > 0 ? 'ready' : 'empty';
  if (beat.step.do?.type === 'ask' && beat.segment.reply === undefined) return 'asking';
  const next = order[shown];
  if (next) return next.part === beat.part ? 'paused' : 'part-end';
  if (!offline) {
    const { written, promises } = pendingParts(segments);
    if (raised || written.length || promises.length) return 'part-end';
  }
  return segments.some((s) => s.kind === 'lesson' && s.last && !s.dropped) ? 'done' : 'part-end';
}

export function cueOf(action: Action | undefined, lines: readonly Sentence[]): number {
  if (!action || !('snippet' in action) || action.snippet === undefined) return 0;
  const wanted = bare(action.snippet);
  let before = 0;
  for (const { text, aloud } of lines) {
    for (const line of [aloud, text]) {
      const at = bare(line).indexOf(wanted);
      if (at >= 0) return Math.max(0, before + Math.floor((at / bare(line).length) * aloud.length) - 2);
    }
    before += aloud.length;
  }
  return Math.floor(before * 0.25);
}

const bare = (text: string): string => text.replace(/[$\s]/g, '').toLowerCase();
