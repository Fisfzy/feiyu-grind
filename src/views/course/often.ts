import type { CourseId } from '@/contracts/ids';
import type { PointView } from '@/core/model/course/types';
import { createDiv, createSpan } from '@/views/shared/dom';

import type { CourseViewContext } from './context';

export interface MendButtonOptions {
  readonly parent: HTMLElement;
  readonly ctx: CourseViewContext;
  readonly courseId: CourseId;
  readonly lessonId: string;
  readonly point: number;
  readonly mark?: PointView | undefined;
  readonly locale?: 'zh' | 'en';
}

/** Add the inline high-frequency mistake hint and one-click makeup action. */
export function renderMendButton(options: MendButtonOptions): HTMLElement | undefined {
  const { parent, ctx, courseId, lessonId, point, mark } = options;
  const locale = options.locale ?? ctx.i18n.getLocale();
  const again = mark?.again?.count ?? mark?.recent ?? mark?.slips?.length ?? 0;
  const uncertain = mark?.uncertain?.length ?? 0;
  if (again <= 0 && uncertain <= 0) return undefined;
  const doc = parent.ownerDocument;
  const host = parent.appendChild(createDiv({
    className: 'dsh-grind-mend dt2-row',
    attrs: {
      'data-mend': '1',
      ...(again > 0 ? { 'data-again-count': String(again) } : {}),
      ...(uncertain > 0 ? { 'data-uncertain-count': String(uncertain) } : {}),
    },
  }, doc));
  if (again > 0) host.appendChild(createSpan({ text: locale === 'zh' ? `已错 ${again} 次` : `Missed ${again} times` }, doc));
  if (uncertain > 0) {
    if (again > 0) host.appendChild(createSpan({ text: ' · ' }, doc));
    host.appendChild(createSpan({ text: locale === 'zh' ? `说不准 ${uncertain} 次` : `Uncertain ${uncertain} times` }, doc));
  }
  const makeUp = async (): Promise<void> => {
    const service = ctx.service as typeof ctx.service & {
      makeUp?: (courseId: CourseId, lessonId: string, point: number, signal?: AbortSignal) => Promise<unknown>;
    };
    if (service.makeUp) await service.makeUp(courseId, lessonId, point, ctx.signal);
    else await ctx.service.makeupPoint(courseId, lessonId, point, undefined, ctx.signal);
    ctx.navigate({ kind: 'whiteboard', courseId, lessonId });
  };
  const button = ctx.controls.button(host, ctx.component, {
    className: 'dt2-btn dt2-btn-quiet',
    text: locale === 'zh' ? '补这一处' : 'Make up this point',
    onClick: () => { void makeUp(); },
  });
  button.el.dataset.action = 'make-up-point';
  button.el.dataset.point = String(point);
  return host;
}

