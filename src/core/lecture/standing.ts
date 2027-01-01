/** 板上哪些还算数：重排时能作废哪几段，学习者改过的图还对不对得上眼前这块板。 */
import { revise } from '../model/lecture/chalk/state';
import { actionsOf, elementsOf } from '../model/lecture/elements';
import { playedParts, progressOf } from '../model/lecture/guide';
import { keepThrough } from '../model/lecture/tellings';
import type { LectureView, RaisedHand, Segment } from '../model/lecture/types';

/** 回头重听不会使听完的段落变回待备课。旧课可能只记了结课时间。 */
export function discardable(view: LectureView): readonly Segment[] {
  if (view.lecture.finishedAt !== undefined) return [];
  let through = keepThrough(view);
  // A rewind must not let replanning discard a pending question's parent.
  for (const { cursor } of view.lecture.hands ?? []) {
    if (cursor) through = Math.max(through, progressOf({ ...view, lecture: { ...view.lecture, cursor } }).current?.seq ?? 0);
  }
  return progressOf(view).ahead.filter(({ seq }) => seq > through);
}

/** 他改的是眼前看得见的那张图，还没猜的图不算，改完也画得出来。 */
export function fitsBoard(view: LectureView, edit: NonNullable<RaisedHand['edit']>, question: string | undefined): boolean {
  const played = playedParts(view, progressOf(view).current);
  const original = visibleElements(played).get(edit.target);
  if (!view.lecture.cursor || !question || original?.type !== 'chalk') return false;
  return JSON.stringify(edit).length <= 12000 && revise(original, edit).ok;
}

/** Unplayed, crossed-out or still hidden drawings cannot supply answer targets. */
export function visibleElements(played: readonly Segment[]) {
  const board = elementsOf(played, true);
  for (const part of played) {
    for (const action of actionsOf([part])) {
      if (action.type === 'cross' && !action.snippet) board.delete(action.target);
      if ('guess' in action && action.guess && 'id' in action && !Object.hasOwn(part.guesses ?? {}, action.id)) {
        board.delete(action.id);
      }
    }
  }
  return board;
}
