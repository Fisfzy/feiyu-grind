import type { GuessAction } from '../core/model/lecture/guess';
import type { Beat } from '../core/model/lecture/order';
import { pendingParts } from '../core/model/lecture/pending';
import type { Sentence } from '../core/model/lecture/said';
import { linesOf } from '../core/model/lecture/said';
import { leavesToYou } from '../core/model/lecture/task';
import { speechMs } from '../core/model/lecture/timing';
import type { Action, Cursor, Guess, Segment } from '../core/model/lecture/types';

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

export interface PlayerHooks {
  readonly offline?: boolean;
  readonly onCursor?: (cursor: Cursor, rate: number) => void;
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

export const saidIn = ({ segment }: Beat): string => segment.steps.map(({ say }) => say).join('\n');

export interface Breakpoint {
  readonly key: string;
  readonly sentence: number;
  readonly from: number;
  readonly finished: boolean;
  readonly phase: Phase;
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
