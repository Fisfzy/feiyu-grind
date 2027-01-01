import { afterEach, describe, expect, it } from 'vitest';

import { dayDate } from '@/core/model/course/types';
import { GAPS, turnAfter } from '@/core/model/recall';

import type { CourseHarness } from '../course/testUtils';
import { buildQuizReadyCourse, createCourseHarness } from '../course/testUtils';

let harness: CourseHarness | undefined;

afterEach(async () => {
  await harness?.dispose();
  harness = undefined;
});

describe('Spaced repetition RecallService', () => {
  it('uses 1/3/7/14/30 day gaps and schedules wrong recall cards for the next day', () => {
    expect(GAPS).toEqual([1, 3, 7, 14, 30]);
    expect(turnAfter(0, false, '2026-12-31')).toEqual({ step: 0, right: false, due: '2027-01-01' });
    expect(turnAfter(0, true, '2026-12-31')).toEqual({ step: 1, right: true, due: '2027-01-03' });
    expect(turnAfter(4, true, '2026-12-31')).toEqual({ step: 5, right: true, due: null });
    expect(dayDate('2026-12-31', 1)).toBe('2026-12-31');
  });

  it('serves due cards without answers, advances intervals, prevents same-day double scoring and survives restart', async () => {
    harness = await createCourseHarness();
    const courseId = await buildQuizReadyCourse(harness);
    const quizSnap = (await harness.module.store.getQuiz(courseId, 'l1', 1))!;
    const q1Right = quizSnap.value.questions[0]!.right;
    const q2Right = quizSnap.value.questions[1]!.right;
    if (typeof q1Right !== 'number' || typeof q2Right !== 'number') throw new Error('Expected single-choice questions');
    const q1Wrong = q1Right === 0 ? 1 : 0;

    await harness.controller.answerQuiz(courseId, 'l1', 1, [q1Wrong, q2Right]);
    expect(await harness.module.recall.countDue()).toBe(0);
    harness.clock.advanceDays(1);

    const day1View = await harness.module.recall.view();
    expect(day1View.cards).toHaveLength(1);
    expect(day1View.cards[0]!.id).toContain(`${courseId}--l1--1-0`);
    expect(JSON.stringify(day1View)).not.toContain('why');
    expect(JSON.stringify(day1View)).not.toContain('"right"');

    const r1 = await harness.module.recall.answer(day1View.cards[0]!.id, q1Right);
    expect(r1?.correct).toBe(true);
    expect(r1?.why.length).toBeGreaterThan(0);
    expect(r1?.due).not.toBeNull();

    expect(await harness.module.recall.answer(day1View.cards[0]!.id, q1Right)).toBeUndefined();
    await expect(harness.controller.answerRecall(day1View.cards[0]!.id, q1Right)).rejects.toMatchObject({ code: 'conflict' });

    let dueDay = r1!.due!;
    let endedAtRound = -1;
    const intervals: number[] = [];
    for (let round = 0; round < 5 && dueDay; round += 1) {
      const dayPart = dueDay;
      harness.clock.current = new Date(`${dayPart}T10:00:00.000Z`);
      const view = await harness.module.recall.view();
      const card = view.cards.find((c) => c.id.includes('--1-0'));
      expect(card, `card due on ${dayPart}`).toBeDefined();
      const reply = await harness.module.recall.answer(card!.id, q1Right);
      expect(reply?.correct).toBe(true);
      if (!reply?.due) {
        endedAtRound = round;
        dueDay = '';
      } else {
        const daysDiff = Math.round((Date.parse(reply.due) - Date.parse(dayPart)) / 86_400_000);
        intervals.push(daysDiff);
        dueDay = reply.due;
      }
    }
    const firstGap = Math.round((Date.parse(r1!.due!) - Date.parse('2027-01-01')) / 86_400_000);
    expect(dueDay).toBe('');
    expect(endedAtRound).toBe(3);
    expect([firstGap, ...intervals]).toEqual([3, 7, 14, 30]);

    harness = await harness.restartModule();
    const restartedView = await harness.module.recall.view();
    expect(restartedView.cards.filter((c) => c.id.includes('--1-0'))).toHaveLength(0);
    expect(harness.module.recall.settled(courseId, 'l1', 1, 0)).toBe(true);
  });

  it('advances daily answer activity records and emits recall:updated on controller answers', async () => {
    harness = await createCourseHarness();
    const courseId = await buildQuizReadyCourse(harness);
    const q = (await harness.module.store.getQuiz(courseId, 'l1', 1))!.value;
    const key = q.questions[1]!.right;
    if (typeof key !== 'number') throw new Error('Expected a single-choice question');
    await harness.controller.answerQuiz(courseId, 'l1', 1, [q.questions[0]!.right === 0 ? 1 : 0, key]);
    harness.clock.advanceDays(1);

    const updates: string[] = [];
    harness.events.subscribe('recall:updated', (p) => updates.push(p.cardId ?? ''));
    const view = await harness.module.recall.view();
    expect(view.cards.length).toBeGreaterThanOrEqual(1);
    const target = view.cards[0]!;
    await harness.controller.answerRecall(target.id, 0);
    expect(updates).toContain(target.id);

    const day = harness.clock.current.toISOString().slice(0, 10);
    const activity = await harness.module.repos.activity.loadDay(day);
    expect(activity?.value.answers ?? 0).toBeGreaterThanOrEqual(1);
  });
});
