import { progressOf, promised, stateSummary } from '../model/lecture/guide';
import { handFrame } from '../model/lecture/hand-frame';
import type { LectureView } from '../model/lecture/types';
import { demosFor } from '../protocols/demos';

export function continueText(view: LectureView): string {
  const zh = view.lecture.locale === 'zh';
  if (view.lecture.raised || progressOf(view).owed) return zh ? '请先回答刚才没答完的问题。' : 'Please answer the outstanding question first.';
  if (promised(view)) return zh ? '请从刚才停下的地方接着说，把答应的下半段讲完。' : 'Please continue the explanation you promised, from where you left off.';
  return zh ? '请接着准备下一段。' : 'Please prepare the next part.';
}

export function lectureContextText(source: LectureView): string {
  const view = handFrame(source);
  return stateSummary(view, undefined, false) + demosFor(view, undefined, undefined);
}
