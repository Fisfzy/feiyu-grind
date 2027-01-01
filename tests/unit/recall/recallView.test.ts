import { WorkspaceLeaf as MockWorkspaceLeaf } from '@test/obsidian/mock';
import type { WorkspaceLeaf } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createCourseLearningRouteRenderers } from '@/views/course';
import { createI18n } from '@/views/shared/i18n';
import { GrindView } from '@/views/shell/GrindView';

import type { CourseHarness } from '../course/testUtils';
import { buildIllustratedQuiz, buildQuizReadyCourse, createCourseHarness } from '../course/testUtils';

let harness: CourseHarness | undefined;
let view: GrindView | undefined;

afterEach(async () => {
  view?.unload();
  view = undefined;
  await harness?.dispose();
  harness = undefined;
});

async function mountReview(h: CourseHarness, cardId?: string): Promise<GrindView> {
  const v = new GrindView(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf, {
    app: h.app,
    controller: h.controller,
    events: h.events,
    i18n: createI18n('zh'),
    routes: createCourseLearningRouteRenderers(h.module.course),
  });
  v.load();
  v.navigate({ kind: 'review', ...(cardId ? { cardId } : {}) });
  await v.whenIdle();
  await v.refresh();
  return v;
}

describe('Native RecallView via GrindView review route', () => {
  it('reviews an incomplete selection the next day and reveals the figure calculations only after confirmation', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const id = await buildIllustratedQuiz(h);
    const [first, second] = (await h.module.store.getQuiz(id, 'l1', 1))!.value.questions;
    await h.module.course.answerQuiz(id, 'l1', 1, [[first!.options.indexOf('支持力')], second!.right]);
    h.clock.advanceDays(1);
    const { cards } = await h.module.recall.view();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ multi: true, figure: { type: 'chalk' } });
    expect(cards[0]).not.toHaveProperty('right');
    await expect(h.module.recall.answer(cards[0]!.id, 0)).rejects.toMatchObject({ code: 'validation' });
    view = await mountReview(h);
    const root = view.containerEl;
    const figure = () => root.querySelector('[data-question-figure="chalk"]')!;
    expect(figure().getAttribute('data-answered')).toBe('false');
    expect(figure().textContent).not.toContain('N ≈');
    const choices = [...root.querySelectorAll<HTMLButtonElement>('[data-recall-option]')];
    expect(choices).toHaveLength(3);
    expect(root.querySelector('.dt2-home.dt2-recall-page > .dt2-bar')).toBeTruthy();
    expect(root.querySelector('.dt2-course .dt2-cq .dt2-deck .dt2-quiz-card')).toBeTruthy();
    expect(root.querySelector('.dt2-recall-from .dt2-art')).toBeTruthy();
    expect(choices[0]!.querySelector('.dt2-choice-key')?.textContent).toBe('A');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(choices[0]!.getAttribute('aria-checked')).toBe('true');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    expect(choices[0]!.getAttribute('aria-checked')).toBe('false');
    for (const choice of choices) choice.click();
    choices.find(button => button.textContent?.includes('重力'))!.click();
    expect(root.querySelectorAll('[aria-checked="true"]')).toHaveLength(2);
    expect(h.module.recall.cardsForCourse(id)).toHaveLength(0);
    root.querySelector<HTMLButtonElement>('[data-action="submit-recall"]')!.click();
    await vi.waitFor(() => expect(root.querySelector('[data-result="true"]')).toBeTruthy());
    expect(figure().textContent).toContain('N ≈');
    expect(root.querySelectorAll('[data-recall-option].is-right')).toHaveLength(2);
    expect((await h.module.recall.view()).cards).toHaveLength(0);
    expect(root.querySelector('.dt2-verdict .dt2-face')).toBeTruthy();
    expect(root.querySelector('[data-action="submit-recall"]')).toBeNull();
    expect(root.querySelector('[data-action="recall-unsure"]')).toBeNull();
    expect(root.querySelectorAll('.dt2-choice-right:disabled')).toHaveLength(2);
    root.querySelector<HTMLButtonElement>('[data-action="recall-lesson"]')!.click();
    await vi.waitFor(() => expect(view!.navigator.current).toMatchObject({ kind: 'whiteboard', courseId: id, lessonId: 'l1' }));
  });

  it('shows one due card at a time, hides answer and why until submitted, scores once and advances session', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildQuizReadyCourse(h);
    const q = (await h.module.store.getQuiz(courseId, 'l1', 1))!.value;
    const q1Right = q.questions[0]!.right;
    const key = q.questions[1]!.right;
    if (typeof key !== 'number') throw new Error('Expected a single-choice question');
    await h.controller.answerQuiz(courseId, 'l1', 1, [q1Right === 0 ? 1 : 0, key]);
    h.clock.advanceDays(1);

    view = await mountReview(h);
    await vi.waitFor(() => expect(view!.containerEl.querySelector('.dsh-grind-review-card')).not.toBeNull(), { timeout: 5000 });

    const beforeText = view.containerEl.querySelector('.dsh-grind-review-card')!.textContent ?? '';
    expect(beforeText).not.toContain('正确答案');
    expect(beforeText).not.toContain('导数是瞬时变化率');
    expect(beforeText).not.toContain('幂法则');

    // Double click submit must score the card once only.
    const optionBtn = [...view.containerEl.querySelectorAll<HTMLButtonElement>('[data-recall-option]')].find(button => button.textContent?.includes('瞬时变化率'))!;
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
      expect(root.querySelector('.dt2-recall-done .dt2-tutor')).toBeTruthy();
      expect(root.querySelectorAll('.dt2-cq-row > i')).toHaveLength(1);
      expect(root.querySelectorAll('.dt2-week li')).toHaveLength(7);
      expect(root.querySelector('.dt2-week [data-count="1"]')).toBeTruthy();
    }, { timeout: 5000 });

    // Restart module and reload review: answered card is no longer due.
    view.unload();
    view = undefined;
    harness = await h.restartModule();
    const afterRestart = await harness.module.recall.view();
    const answeredCardId = records[0]!.id;
    expect(afterRestart.cards.some((c) => c.id === answeredCardId)).toBe(false);
  });

  it('starts at the requested card and retries each miss only once without changing the schedule', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const id = await buildQuizReadyCourse(h);
    await h.controller.answerQuiz(id, 'l1', 1, [null, null]);
    h.clock.advanceDays(1);
    const cards = (await h.module.recall.view()).cards;
    const requested = cards[1]!.id;
    const submit = vi.spyOn(h.controller, 'answerRecall');
    view = await mountReview(h, requested);
    const root = view.containerEl;
    const click = (action: string) => root.querySelector<HTMLButtonElement>('[data-action="' + action + '"]')!.click();
    for (const pass of [0, 1]) {
      for (const expected of [requested, cards[0]!.id]) {
        expect(root.querySelector<HTMLElement>('[data-card-id]')?.dataset.cardId).toBe(expected);
        expect(!!root.querySelector('[data-recall-practice]')).toBe(pass === 1);
        expect(root.querySelector('[data-result]')).toBeNull();
        click('recall-unsure');
        await vi.waitFor(() => expect(root.querySelector('[data-result="false"]')).toBeTruthy());
        click('next-recall-card');
      }
    }
    expect(submit).toHaveBeenCalledTimes(4);
    expect(submit).toHaveBeenCalledWith(requested, null, expect.anything());
    expect(root.querySelector('[data-review-summary="0/2"]')).toBeTruthy();
    expect(h.module.recall.cardsForCourse(id)).toHaveLength(2);
    expect((await h.module.repos.activity.loadDay(h.clock.current.toISOString().slice(0, 10)))?.value.answers).toBe(2);
  });

  it('limits the initial deck to ten and offers another round for remaining cards', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const id = await buildQuizReadyCourse(h);
    await h.controller.answerQuiz(id, 'l1', 1, [null, null]);
    h.clock.advanceDays(1);
    const model = await h.module.recall.view();
    const first = model.cards[0]!;
    const cards = Array.from({ length: 11 }, (_, index) => ({ ...first, id: 'card-' + index, fixed: true }));
    vi.spyOn(h.module.recall, 'view').mockResolvedValue({ ...model, cards });
    const submit = vi.spyOn(h.controller, 'answerRecall').mockImplementation(async cardId => ({ cardId, correct: true }));
    view = await mountReview(h);
    const root = view.containerEl;
    expect(root.querySelector('.dsh-grind-review-progress')?.textContent).toContain('1 / 10');
    for (let i = 0; i < 10; i++) {
      root.querySelector<HTMLButtonElement>('[data-action="recall-unsure"]')!.click();
      await vi.waitFor(() => expect(root.querySelector('[data-result]')).toBeTruthy());
      root.querySelector<HTMLButtonElement>('[data-action="next-recall-card"]')!.click();
    }
    expect(submit).toHaveBeenCalledTimes(10);
    expect(root.querySelector('[data-action="next-recall-round"]')?.textContent).toBe('再来一轮');
  });

  it('clears a failed load on retry and shows only the refreshed review state', async () => {
    harness = await createCourseHarness();
    const read = vi.spyOn(harness.module.recall, 'view').mockRejectedValue(new Error('Review unavailable'));
    view = await mountReview(harness);
    const canvas = view.containerEl.querySelector('.dt2-recall-page .dt2-course')!;
    await vi.waitFor(() => expect(canvas.querySelector('[role="alert"]')?.textContent).toContain('Review unavailable'));
    read.mockRestore();
    canvas.querySelector<HTMLButtonElement>('[data-action="reload-recall"]')!.click();
    await vi.waitFor(() => expect(canvas.querySelector('[data-recall-empty]')).toBeTruthy());
    expect(canvas.querySelector('[role="alert"], [role="status"]')).toBeNull();
  });

  it('renders empty state cleanly when nothing is due', async () => {
    harness = await createCourseHarness();
    view = await mountReview(harness);
    await vi.waitFor(() => expect(view!.containerEl.querySelector('[data-recall-empty]')).not.toBeNull(), { timeout: 5000 });
    expect(view.containerEl.textContent).toContain('今天没有到期的回顾卡片');
    expect(view.containerEl.querySelectorAll('.dt2-week li[data-count="0"]')).toHaveLength(7);
  });
});
