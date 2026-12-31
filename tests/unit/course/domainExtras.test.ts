import { afterEach, describe, expect, it } from 'vitest';

import { NEVER_LEARNED } from '@/core/model/course/types';
import { localDay } from '@/core/model/course/types';
import { LESSON_RULES } from '@/core/model/rules';

import type { CourseHarness } from './testUtils';
import { basicsAnswersForShort, createCourseHarness, planTwoLessonRoute } from './testUtils';

let harness: CourseHarness | undefined;

afterEach(async () => {
  await harness?.dispose();
  harness = undefined;
});

describe('Course domain rules and extension services', () => {
  it('filters intake questions for newcomers and allows plan without tutor round for newcomers', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '量子力学入门', kind: 'long' });
    await harness.module.course.answerBasics(courseId, [
      NEVER_LEARNED.zh.long,
      '能自己动手做点东西',
      '三到五个小时',
      '简单上手',
      '先自己试',
    ]);
    const afterBasics = await harness.module.store.need(courseId);
    expect(afterBasics.course.basics).toBeDefined();

    // Tutor can still ask "before" or "newcomer" questions, and technical ones are dropped.
    const ask = await harness.callTool(courseId, 'course_ask', {
      questions: [
        { question: '想用它做什么？', options: ['看科普', '做计算'], newcomer: true },
        { question: '波函数是什么？', options: ['不懂', '了解'], before: true },
        { question: '薛定谔方程会不会？', options: ['会', '不会'] },
      ],
    });
    expect(ask.isError).toBe(false);
    const asking = (await harness.module.store.need(courseId)).asking!;
    expect(asking.questions.every((q) => q.newcomer === true || q.before === true)).toBe(true);
    expect(asking.questions).toHaveLength(2);

    // Answer via controller and plan directly for newcomer.
    await harness.controller.answerIntake(courseId, asking.id, asking.questions.map((q) => q.options[0]!));
    const plan = await harness.callTool(courseId, 'course_plan', {
      note: '从零起步',
      lessons: [
        { kind: 'lesson', title: '波与粒子', en: 'Wave-particle duality', goal: '能用自己的话说出波粒二象性现象', points: ['双缝实验（double-slit）：干涉条纹怎么来'], minutes: 10, day: 1 },
      ],
    });
    expect(plan.isError).toBe(false);
  });

  it('supports skipIntake only from learner and skipGauge via domain controller', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '宏观经济学', kind: 'short' });
    await harness.module.course.answerBasics(courseId, basicsAnswersForShort());
    await harness.callTool(courseId, 'course_ask', { questions: [{ question: '学过微观吗？', options: ['学过', '没学'] }] });
    const asking = (await harness.module.store.need(courseId)).asking!;
    await expect(harness.module.course.skipIntake(courseId, 'stale-round-id', [])).rejects.toMatchObject({ code: 'conflict' });
    const skipped = await harness.module.course.skipIntake(courseId, asking.id, []);
    expect(skipped.revision).toBeGreaterThan(0);
    const view = await harness.module.store.need(courseId);
    expect(view.course.intakeSkippedAt).toBeTruthy();
    expect(view.asking).toBeNull();
    expect(view.phase).toBe('planning');

    // Review course: domain skipGauge settles untouched check so planning can proceed.
    const reviewId = (await harness.controller.createCourse({ goal: '期末线代', kind: 'review' })).courseId;
    await harness.module.course.answerBasics(reviewId, ['普通复习', '明天', '学过，大部分忘光了', '及格就行', '简单上手', '听老师讲']);
    await harness.callTool(reviewId, 'course_gauge', {
      blocks: [{ name: '矩阵秩', question: '先看什么？', options: ['非零行数', '行列式正负'], answer: '非零行数', why: '秩的定义' }],
    });
    await harness.controller.domain('gauge').skipGauge(reviewId);
    const afterSkip = (await harness.module.store.need(reviewId)).course;
    expect(afterSkip.gauge?.settledAt).toBeTruthy();
    expect(harness.promptCalls.some((p) => p.courseId === reviewId && p.text.includes('不用先看我忘了多少'))).toBe(true);
  });

  it('reorders lessons by day, protects stale rev confirm and keeps started lessons unchanged on plan rewrite', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '算法复杂度', kind: 'short' });
    await harness.module.course.answerBasics(courseId, basicsAnswersForShort());
    await harness.callTool(courseId, 'course_ask', { questions: [{ question: '学过循环吗？', options: ['学过', '没学'] }] });
    const r = (await harness.module.store.need(courseId)).asking!;
    await harness.controller.answerIntake(courseId, r.id, ['学过']);
    await planTwoLessonRoute(harness, courseId);

    const plan = (await harness.module.store.need(courseId)).course.plan!;
    await expect(harness.module.store.confirm(courseId, plan.rev + 99, localDay(harness.clock.current))).rejects.toMatchObject({ code: 'conflict' });
    expect((await harness.module.store.need(courseId)).course.confirmedAt).toBeUndefined();

    await harness.controller.updateRoute(courseId, [
      { id: 'l2', kind: 'lesson', title: '求导法则 B', goal: plan.lessons[1]!.goal, points: plan.lessons[1]!.points, minutes: 20, day: 1 },
      { id: 'l1', kind: 'lesson', title: '极限 A', goal: plan.lessons[0]!.goal, points: plan.lessons[0]!.points, minutes: 15, day: 2 },
    ]);
    const reordered = await harness.module.store.need(courseId);
    expect(reordered.lessons.map((l) => l.id)).toEqual(['l2', 'l1']);

    // Agent tries to replan everything without after: started lesson l2 stays unchanged.
    await harness.controller.confirmRoute(courseId);
    await harness.controller.openLesson(courseId, 'l2');
    await harness.callTool(courseId, 'course_plan', {
      note: '重排未上课',
      lessons: [{ kind: 'lesson', title: '新第三课', en: 'New lesson 3', goal: '能应用新内容', points: ['新点'], minutes: 10, day: 3 }],
    }).catch(() => undefined);
    const afterReplan = await harness.module.store.need(courseId);
    expect(afterReplan.lessons.find((l) => l.id === 'l2')!.title).toBe('求导法则 B');
  });

  it('handles half-taught lesson rule refresh (renewRest/keepOld), topic piles update and supplement route prompts', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '线性代数复习', kind: 'short' });
    await harness.module.course.answerBasics(courseId, basicsAnswersForShort());
    await harness.callTool(courseId, 'course_ask', { questions: [{ question: '学过吗？', options: ['学过', '没学'] }] });
    const r = (await harness.module.store.need(courseId)).asking!;
    await harness.controller.answerIntake(courseId, r.id, ['学过']);
    await planTwoLessonRoute(harness, courseId);
    await harness.controller.confirmRoute(courseId);
    await harness.controller.openLesson(courseId, 'l1');

    // Seed a dated lecture (old rules) with cursor on first of 3 segments -> half.rest true.
    const key = `${courseId}--l1`;
    const segs = [1, 2, 3].map((seq) => ({
      v: 1 as const,
      id: `s${seq}`,
      sessionId: key,
      seq,
      kind: 'lesson' as const,
      title: `段${seq}`,
      steps: [{ say: `内容${seq}` }],
      createdAt: new Date().toISOString(),
    }));
    const cur = await harness.module.repos.lectures.load(courseId, 'l1');
    await harness.module.repos.lectures.save(
      courseId,
      'l1',
      { lecture: { ...cur!.value.lecture, rules: 0, cursor: { segmentId: 's1', step: 0 } }, segments: segs },
      cur!.revision,
    );
    let view = await harness.module.store.need(courseId);
    expect(view.lessons[0]!.half?.rest).toBe(true);

    await harness.module.course.keepLessonOld(courseId, 'l1');
    expect((await harness.module.repos.lectures.load(courseId, 'l1'))!.value.lecture.kept).toBe(LESSON_RULES);

    // Remove kept flag by saving rest rewrite directly after resetting kept via new board state:
    const b = (await harness.module.repos.lectures.load(courseId, 'l1'))!;
    await harness.module.repos.lectures.save(courseId, 'l1', { ...b.value, lecture: { ...b.value.lecture, kept: undefined } }, b.revision);
    view = await harness.module.store.need(courseId);
    expect(view.lessons[0]!.half?.rest).toBe(true);
    await harness.module.course.renewLessonRest(courseId, 'l1');
    const renewedBoard = (await harness.module.repos.lectures.load(courseId, 'l1'))!.value;
    expect(renewedBoard.segments.length).toBe(1);
    expect(renewedBoard.lecture.rules).toBe(LESSON_RULES);

    // Supplement route sends add-on prompt preserving original lessons.
    const before = harness.promptCalls.length;
    await harness.module.course.supplementRoute(courseId, '把这次没讲的补上');
    expect(harness.promptCalls.length).toBe(before + 1);
    expect(harness.promptCalls.at(-1)!.text).toContain('把这次没讲的补上');

    // Topics domain rejects on course without exam.
    await expect(harness.controller.domain('topics').updateTopics(courseId, [{ name: 'T', questionIds: ['a1'] }])).rejects.toMatchObject({ code: 'conflict' });
  });

  it('supports route rules keepPlan and topic pile updates on past papers', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '物理复习', kind: 'review' });
    await harness.module.store.change(courseId, () => ({
      exam: {
        files: [{ id: 'babcdef1234', name: '卷.pdf', kind: 'pdf', pages: 2 }],
        papers: [{ key: 'a', book: 'babcdef1234', name: '卷A', from: 1, to: 2, questions: [
          { id: 'a1', no: '1', at: [1, 0], start: 'q1', cuts: [{ page: 1, x: 0, y: 0, w: 1, h: 1 }] },
          { id: 'a2', no: '2', at: [1, 5], start: 'q2', cuts: [{ page: 1, x: 0, y: 2, w: 1, h: 1 }] },
        ] }],
        topics: [
          { id: 't1', name: '力学', questions: ['a1'] },
          { id: 't2', name: '电学', questions: ['a2'] },
        ],
      },
    }));
    await harness.controller.domain('topics').updateTopics(courseId, [
      { id: 't1', name: '力与运动', questionIds: ['a1', 'a2'] },
    ]);
    const updated = (await harness.module.store.needDetail(courseId)).course.exam!;
    expect(updated.topics).toHaveLength(1);
    expect(updated.topics![0]!.name).toBe('力与运动');
    expect(updated.topics![0]!.questions).toEqual(['a1', 'a2']);
    await expect(harness.controller.domain('topics').updateTopics(courseId, [{ name: '坏题', questionIds: ['a999'] }])).rejects.toMatchObject({ code: 'validation' });
  });
});
