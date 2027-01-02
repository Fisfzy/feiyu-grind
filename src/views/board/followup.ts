import { judged } from '@/core/model/lecture/ask';
import type { AskAction, Segment } from '@/core/model/lecture/types';

// Compatibility with lessons and classrooms that predate targeted practice.
export interface AskFollow {
  readonly question: string;
  readonly options: readonly string[];
  readonly answer: string;
  readonly replies?: readonly string[] | undefined;
}

export interface AskFix {
  readonly for: string;
  readonly say: string;
  readonly follow: AskFollow;
}

export interface AskFollowAttempt {
  readonly for: string;
  readonly openedAt: string;
  readonly reply?: string | null | undefined;
  readonly repliedAt?: string | undefined;
}

export type AskFollowMove = { act: 'open' } | { act: 'answer'; reply: string } | { act: 'skip' };
export type BoardAsk = AskAction & { readonly fixes?: readonly AskFix[] | undefined };
export interface AskState {
  readonly fixBypassed?: boolean | undefined;
  readonly followup?: AskFollowAttempt | undefined;
}

// Do not block playback for a stale choice or an unusable exercise.
export function fixFor(ask: BoardAsk, reply: Segment['reply']): AskFix | undefined {
  if (judged(ask, reply) !== false || !Array.isArray(ask.fixes)) return undefined;
  const fixes: readonly AskFix[] = ask.fixes;
  return fixes.find(fix => {
    if (fix?.for !== reply || typeof fix.say !== 'string' || !fix.say.trim()) return false;
    const follow = fix.follow;
    return typeof follow?.question === 'string' && !!follow.question.trim()
      && Array.isArray(follow.options) && follow.options.length >= 2 && follow.options.length <= 4
      && follow.options.every(option => typeof option === 'string' && !!option.trim())
      && new Set(follow.options).size === follow.options.length && follow.options.includes(follow.answer)
      && Array.isArray(follow.replies) && follow.replies.length === follow.options.length + 1
      && follow.replies.every(line => typeof line === 'string' && !!line.trim());
  });
}

export function openFollowup(segment: Segment & AskState): boolean {
  const attempt = segment.followup;
  if (segment.dropped || segment.fixBypassed || !attempt || attempt.repliedAt !== undefined) return false;
  const ask = segment.steps.at(-1)?.do;
  return ask?.type === 'ask' && typeof attempt.for === 'string' && fixFor(ask, segment.reply)?.for === attempt.for;
}
