import { fixFor, followResult, openFollowup as coreOpenFollowup } from '@/core/model/lecture/ask';
import type {
  AskAction,
  AskFix,
  AskFollow,
  AskFollowAttempt,
  AskFollowMove,
  Segment,
} from '@/core/model/lecture/types';

export type { AskFix, AskFollow, AskFollowAttempt, AskFollowMove };
export type BoardAsk = AskAction;
export type AskState = Pick<Segment, 'fixBypassed' | 'followup'>;
export { fixFor, followResult };

export function openFollowup(segment: Segment): boolean {
  if (segment.dropped || segment.fixBypassed) return false;
  return coreOpenFollowup(segment) !== undefined;
}
