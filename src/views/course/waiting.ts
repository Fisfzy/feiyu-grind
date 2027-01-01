import type { Component } from 'obsidian';

import type { CoursePageModel } from '@/core/course/CourseService';
import { createEl, createSpan } from '@/views/shared/dom';

// Keep only the current wait for each course when the learner switches pages.
const starts = new Map<string, { stage: string; since: number }>();

export function waitText(seconds: number, zh: boolean): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return zh ? '已经等了 ' + minutes + '分' + rest + '秒' : 'Waiting ' + minutes + 'm ' + rest + 's';
}

export function waitingTimer(host: HTMLElement, owner: Component, model: Pick<CoursePageModel, 'courseId' | 'phase' | 'locale' | 'kind' | 'lessons' | 'planRev'> & { roundsTold: readonly unknown[] }): () => void {
  const { courseId, phase, locale, kind } = model;
  const zh = locale === 'zh';
  const quizzes = model.lessons.reduce((sum, lesson) => sum + (lesson.quiz?.no ?? 0) + (lesson.check?.no ?? 0), 0);
  const stage = [phase, model.roundsTold.length, model.planRev, quizzes].join('|');
  const clock = host.appendChild(createSpan({ className: 'dt2-wb-waited', attrs: { role: 'timer' } }, host.ownerDocument));
  const hint = host.appendChild(createEl('p', { className: 'dt2-muted' }, host.ownerDocument));
  const usual = { short: 150, long: 400, review: 260, paper: 300 }[kind];
  const render = (): void => {
    if (host.dataset.state === 'error') {
      starts.delete(courseId);
      clock.textContent = '';
      hint.textContent = '';
      return;
    }
    const now = Date.now();
    const before = starts.get(courseId);
    const since = before?.stage === stage ? before.since : now;
    if (before?.stage !== stage) starts.set(courseId, { stage, since });
    const seconds = Math.max(0, Math.floor((now - since) / 1000));
    clock.textContent = seconds >= 5 ? waitText(seconds, zh) : '';
    hint.textContent = seconds > usual ? (zh ? '这次比平时久，还在做，不用重来。' : 'Longer than usual. No need to start over.')
      : phase === 'planning' ? (zh ? '排好了就在这里给你看，可以先去做别的。' : 'The plan will appear here. You can come back later.') : '';
  };
  render();
  const view = host.ownerDocument.defaultView ?? window;
  const timer = view.setInterval(render, 1000);
  owner.register(() => view.clearInterval(timer));
  return () => { starts.delete(courseId); render(); };
}

export function endWait(courseId: string): void {
  starts.delete(courseId);
}
