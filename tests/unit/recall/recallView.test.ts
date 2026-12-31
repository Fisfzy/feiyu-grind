import { WorkspaceLeaf as MockWorkspaceLeaf } from '@test/obsidian/mock';
import type { WorkspaceLeaf } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createCourseLearningRouteRenderers } from '@/views/course';
import { createI18n } from '@/views/shared/i18n';
import { GrindView } from '@/views/shell/GrindView';

import type { CourseHarness } from '../course/testUtils';
import { buildQuizReadyCourse, createCourseHarness } from '../course/testUtils';

let harness: CourseHarness | undefined;
let view: GrindView | undefined;

afterEach(async () => {
  view?.unload();
  view = undefined;
  await harness?.dispose();
  harness = undefined;
});

async function mountReview(h: CourseHarness): Promise<GrindView> {
  const v = new GrindView(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf, {
    app: h.app,
    controller: h.controller,
    events: h.events,
    i18n: createI18n('zh'),
    routes: createCourseLearningRouteRenderers(h.module.course),
  });
  v.load();
  v.navigate({ kind: 'review' });
  await v.whenIdle();
  await v.refresh();
  return v;
}

describe('Native RecallView via GrindView review route', () => {
  it('shows one due card at a time, hides answer and why until submitted, scores once and advances session', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildQuizReadyCourse(h);
    const q = (await h.module.store.getQuiz(courseId, 'l1', 1))!.value;
    const q1Right = q.questions[0]!.right;
    await h.controller.answerQuiz(courseId, 'l1', 1, [q1Right === 0 ? 1 : 0, q.questions[1]!.right]);
    h.clock.advanceDays(1);

    view = await mountReview(h);
    await vi.waitFor(() => expect(view!.containerEl.querySelector('.dsh-grind-review-card')).not.toBeNull(), { timeout: 5000 });

    const beforeText = view.containerEl.querySelector('.dsh-grind-review-card')!.textContent ?? '';
    expect(beforeText).not.toContain('正确答案');
    expect(beforeText).not.toContain('导数是瞬时变化率');
    expect(beforeText).not.toContain('幂法则');

    // Double click submit must score the card once only.
    const optionBtn = view.containerEl.querySelector<HTMLButtonElement>('[data-recall-option]')!;
    optionBtn.click();
    const submitBtn = view.containerEl.querySelector<HTMLButtonElement>('[data-action="submit-recall"]')!;
    submitBtn.click();
    submitBtn.click();

    await vi.waitFor(() => expect(view!.containerEl.querySelector('[data-result]')).not.toBeNull(), { timeout: 5000 });
    const resultEl = view.containerEl.querySelector<HTMLElement>('[data-result]')!;
    expect(resultEl.textContent).toContain('正确答案');
    expect(view.containerEl.querySelector('.dsh-grind-review-next')).toBeTruthy();

    const records = h.module.recall.cardsForCourse(courseId).filter((r) => r.id === (view!.containerEl.querySelector('[data-card-id]')?.getAttribute('data-card-id')));
    // Only the due card was answered and its record persisted once.
    expect(records).toHaveLength(1);

    view.containerEl.querySelector<HTMLButtonElement>('.dsh-grind-review-next')!.click();
    await vi.waitFor(() => {
      const root = view!.containerEl;
      expect(Boolean(root.querySelector('.dsh-grind-review-finish') || root.querySelector('.dsh-grind-review-card'))).toBe(true);
    }, { timeout: 5000 });

    // Restart module and reload review: answered card is no longer due.
    view.unload();
    view = undefined;
    harness = await h.restartModule();
    const afterRestart = await harness.module.recall.view();
    const answeredCardId = records[0]!.id;
    expect(afterRestart.cards.some((c) => c.id === answeredCardId)).toBe(false);
  });

  it('renders empty state cleanly when nothing is due', async () => {
    harness = await createCourseHarness();
    view = await mountReview(harness);
    await vi.waitFor(() => expect(view!.containerEl.querySelector('[data-recall-empty]')).not.toBeNull(), { timeout: 5000 });
    expect(view.containerEl.textContent).toContain('今天没有到期的回顾卡片');
  });
});
