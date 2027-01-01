import { afterEach, describe, expect, it } from 'vitest';

import type { CourseId } from '@/contracts/ids';
import type { CourseExam } from '@/core/model/book/exam';
import { QuizSchema } from '@/core/model/course/schema';

import type { CourseHarness } from './testUtils';
import { basicsAnswersForShort, buildIllustratedQuiz, buildOpenLesson, createCourseHarness, planTwoLessonRoute } from './testUtils';

let harness: CourseHarness | undefined;

afterEach(async () => {
  await harness?.dispose();
  harness = undefined;
});

async function makeCourse(kind: 'short' | 'long' | 'review' | 'paper' = 'short'): Promise<CourseId> {
  const h = harness!;
  const created = await h.controller.createCourse({ goal: '导数与应用', kind });
  return created.courseId;
}

async function reachPlanning(courseId: CourseId): Promise<void> {
  const h = harness!;
  await h.controller.answerIntake(courseId, 'basics', basicsAnswersForShort());
  const ask = await h.callTool(courseId, 'course_ask', {
    questions: [
      { question: '你接触过导数吗？', options: ['没接触过', '学过一点', '能熟练求导'] },
      { question: '最想先弄懂哪块？', options: ['几何意义', '计算法则'], multi: false },
    ],
  });
  expect(ask.isError).toBe(false);
  const asking = (await h.module.store.need(courseId)).asking!;
  const roundId = asking.id;
  await h.controller.answerIntake(
    courseId,
    roundId,
    asking.questions.map((q) => q.options[0]!),
  );
}

describe('course_* MCP tools', () => {
  it('rejects drawings that give away a key or cannot render before persisting a quiz or homework', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const id = await buildOpenLesson(h);
    expect(await h.listTools(id)).toContain('course_work');
    const disabled = await h.callTool(id, 'course_work', { lesson: 'l1', verdict: 'right', say: '很好。' });
    expect(disabled.isError).toBe(true);
    expect(disabled.data.error).toContain('Homework is disabled');
    await h.module.course.switchWork(id, true);
    expect(await h.listTools(id)).toContain('course_work');
    const multi = { question: '哪些是偶数？', options: ['二', '三', '四'], answer: ['二', '四'], why: '能被二整除。' };
    const single = { question: '哪个是奇数？', options: ['五', '六'], answer: '五', why: '不能被二整除。' };
    const leak = { type: 'table', rows: [['项目', '数值'], ['结果', '四']] };
    const badQuiz = await h.callTool(id, 'course_quiz', { lesson: 'l1', questions: [{ ...multi, figure: leak }, single] });
    expect(badQuiz.isError).toBe(true);
    expect(badQuiz.data.error).toContain('prints the answer');
    const badWork = await h.callTool(id, 'course_quiz', {
      lesson: 'l1', questions: [multi, single], work: '求和。', work_figure: { type: 'ask' },
    });
    expect(badWork.isError).toBe(true);
    expect(badWork.data.error).toContain('work_figure');
    expect((await h.module.store.needDetail(id)).quizzes).toEqual([]);
    expect((await h.module.store.need(id)).course.works).toBeUndefined();
  });

  it('keeps submitted steps for retry, validates reviews and uses the first error to begin the next lesson', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const id = await buildIllustratedQuiz(h);
    const { course, store } = h.module;
    const review = {
      lesson: 'l1', verdict: 'wrong', line: 2, say: '请再看第二步的乘法。', cause: '乘法出错',
      before: { title: '乘法', why: '先复习乘法。' },
    };
    expect((await h.callTool(id, 'course_work', review)).isError).toBe(true);
    await expect(course.submitWork(id, 'l1', [])).rejects.toMatchObject({ code: 'validation' });
    await course.skipWork(id, 'l1');
    expect((await store.need(id)).lessons[0]!.work?.skippedAt).toBeDefined();
    await course.submitWork(id, 'l1', ['  G = mg ', '2 × 10 = 12']);
    expect(await course.getHint(id)).toContain('course_work');
    expect(h.promptCalls.at(-1)?.text).toContain('1) "G = mg"');
    expect(h.promptCalls.at(-1)?.text).toContain('does not hold');
    await expect(course.submitWork(id, 'l1', ['20'])).rejects.toMatchObject({ code: 'conflict' });
    await course.retryWork(id, 'l1');
    expect(h.promptCalls.at(-1)?.text).toContain('2) "2 × 10 = 12"');
    expect((await h.callTool(id, 'course_work', { ...review, line: 3 })).isError).toBe(true);
    h.clock.advanceDays(1);
    expect((await h.callTool(id, 'course_work', review)).isError).toBe(false);
    expect((await h.callTool(id, 'course_work', review)).isError).toBe(true);
    const lessons = (await store.need(id)).lessons;
    expect(lessons[0]!.work!.turns).toHaveLength(1);
    expect(lessons[0]!.work!.turns[0]!.review?.at).toBe(h.clock.current.toISOString());
    expect(lessons[0]!.work!.skippedAt).toBeUndefined();
    expect(lessons[1]!.begins).toMatchObject({ lesson: 'l1', line: 2 });
    await course.bridgeWork(id, 'l1', false);
    await h.controller.openLesson(id, 'l2');
    expect(h.promptCalls.at(-1)?.text).toContain('Begin l2 with the homework of l1');
    expect(h.promptCalls.at(-1)?.text).toContain('乘法出错');
    await course.submitWork(id, 'l1', ['G = 20 N', 'N = 10√3 N']);
    expect((await h.callTool(id, 'course_work', { lesson: 'l1', verdict: 'right', say: '分解力的方向正确。' })).isError).toBe(false);
    harness = await h.restartModule();
    const restored = (await harness.module.store.need(id)).lessons;
    expect(restored[0]!.work?.turns.map(turn => turn.review?.verdict)).toEqual(['wrong', 'right']);
    expect(restored[1]!.begins).toBeUndefined();
  });

  it('lists course tools with state-based visibility and never exposes a confirm tool', async () => {
    harness = await createCourseHarness();
    const shortId = await makeCourse('short');
    const reviewId = await makeCourse('review');
    const shortTools = await harness.listTools(shortId);
    const reviewTools = await harness.listTools(reviewId);
    expect(shortTools).toContain('course_ask');
    expect(shortTools).toContain('course_plan');
    expect(shortTools).toContain('course_quiz');
    expect(shortTools).not.toContain('course_gauge');
    expect(reviewTools).toContain('course_gauge');
    expect(shortTools).not.toContain('course_topics');
    for (const name of [...shortTools, ...reviewTools]) {
      expect(name).not.toMatch(/confirm/i);
    }
  });

  it('course_ask persists valid questions, enforces multi defaults and way-out option, and rejects invalid input without partial writes', async () => {
    harness = await createCourseHarness();
    const courseId = await makeCourse();
    const before = await harness.module.repos.courses.load(courseId);

    const tooMany = await harness.callTool(courseId, 'course_ask', {
      questions: Array.from({ length: 6 }, (_, i) => ({ question: `q${i}`, options: ['a', 'b'] })),
    });
    expect(tooMany.isError).toBe(true);
    expect(tooMany.data.code).toBe('validation');

    const dupOptions = await harness.callTool(courseId, 'course_ask', {
      questions: [{ question: '重复选项', options: ['x', 'x'] }],
    });
    expect(dupOptions.isError).toBe(true);
    expect((await harness.module.repos.courses.load(courseId))!.revision).toBe(before!.revision);

    const ok = await harness.callTool(courseId, 'course_ask', {
      questions: [
        { question: '学过哪些？', options: ['没学', '学过一点', '很熟'] },
        { question: '二选一？', options: ['甲', '乙'] },
      ],
    });
    expect(ok.isError).toBe(false);
    expect(ok.data.ok).toBe(true);
    expect(ok.data.next).toEqual(expect.any(String));

    const view = await harness.module.store.need(courseId);
    expect(view.asking).not.toBeNull();
    const qs = view.asking!.questions;
    expect(qs[0]!.multi).toBe(true);
    expect(qs[1]!.multi).toBe(false);
    expect(qs[0]!.none).toBe('这些都还没学过');
    expect(qs[0]!.options.at(-1)).toBe('这些都还没学过');

    const again = await harness.callTool(courseId, 'course_ask', { questions: [{ question: '第二批？', options: ['a', 'b'] }] });
    expect(again.isError).toBe(true);
    expect(again.data.code).toBe('conflict');
  });

  it('rejects foreign courseId arguments and keeps courses isolated', async () => {
    harness = await createCourseHarness();
    const a = await makeCourse();
    const b = await makeCourse();
    const beforeB = await harness.module.repos.courses.load(b);
    const res = await harness.callTool(a, 'course_ask', {
      courseId: b,
      questions: [{ question: '越权？', options: ['a', 'b'] }],
    });
    expect(res.isError).toBe(true);
    expect(res.data.code).toBe('permission_denied');
    expect((await harness.module.repos.courses.load(b))!.revision).toBe(beforeB!.revision);
  });

  it('course_plan saves only a draft after intake, supports editing protection and after/instead_of additions', async () => {
    harness = await createCourseHarness();
    const courseId = await makeCourse();
    const earlyPlan = await harness.callTool(courseId, 'course_plan', {
      note: '提前排课',
      lessons: [{ kind: 'lesson', title: '极限', goal: '能算极限', points: ['定义'], minutes: 10, day: 1 }],
    });
    expect(earlyPlan.isError).toBe(true);

    await reachPlanning(courseId);
    const draft = await harness.callTool(courseId, 'course_plan', {
      note: '初稿',
      lessons: [
        { kind: 'lesson', title: '极限', en: 'Limits', goal: '能算出基本极限值', points: ['数列极限'], minutes: 15, day: 1 },
        { kind: 'lesson', title: '连续', en: 'Continuity', goal: '能判断函数连续点', points: ['连续定义'], minutes: 15, day: 2 },
      ],
    });
    expect(draft.isError).toBe(false);
    expect(draft.data.rev).toBe(1);
    const afterDraft = await harness.module.store.need(courseId);
    expect(afterDraft.phase).toBe('draft');
    expect(afterDraft.course.confirmedAt).toBeUndefined();

    await harness.controller.confirmRoute(courseId);
    await harness.controller.openLesson(courseId, 'l1');
    // Simulate tutor teaching segments by saving board with cursor so l1 counts started/taught.
    const board = await harness.module.store.loadBoard(courseId, 'l1');
    await harness.module.store.saveBoard(courseId, 'l1', { ...board!, lecture: { ...board!.lecture, cursor: { segmentId: 's1', step: 0 } }, segments: [{ v: 1, id: 's1', sessionId: `${courseId}--l1`, seq: 1, kind: 'lesson', title: '极限', steps: [{ say: '讲' }], createdAt: new Date().toISOString() }] }, (await harness.module.repos.lectures.load(courseId, 'l1'))!.revision);

    const added = await harness.callTool(courseId, 'course_plan', {
      note: '补充极限练习',
      after: 'l1',
      lessons: [{ kind: 'lesson', title: '极限习题', en: 'Limit practice', goal: '能独立求极限', points: ['洛必达', '夹逼'], minutes: 15, day: 1 }],
    });
    expect(added.isError).toBe(false);
    expect(added.data.added).toEqual(expect.arrayContaining([expect.objectContaining({ title: '极限习题' })]));
    const afterAdd = await harness.module.store.need(courseId);
    expect(afterAdd.lessons.some((l) => l.title === '极限' && l.started)).toBe(true);
    expect(afterAdd.course.plan!.rev).toBeGreaterThan(1);
  });

  it('course_quiz shuffles options, records answers without leaking right/why before submit, and enforces guards', async () => {
    harness = await createCourseHarness();
    const courseId = await makeCourse();
    await reachPlanning(courseId);
    await planTwoLessonRoute(harness, courseId);
    await harness.controller.confirmRoute(courseId);
    await harness.controller.openLesson(courseId, 'l1');

    const badAnswer = await harness.callTool(courseId, 'course_quiz', {
      lesson: 'l1',
      questions: [
        { question: '导数是什么？', options: ['变化率', '面积', '体积'], answer: '不存在项', why: '导数衡量瞬时变化率' },
        { question: '1+1=?', options: ['1', '2', '3'], answer: '2', why: '算术' },
      ],
    });
    expect(badAnswer.isError).toBe(true);

    const tooManyQ = await harness.callTool(courseId, 'course_quiz', {
      lesson: 'l1',
      questions: Array.from({ length: 13 }, (_, i) => ({ question: `q${i}`, options: ['a', 'b'], answer: 'a', why: 'w' })),
    });
    expect(tooManyQ.isError).toBe(true);

    const ok = await harness.callTool(courseId, 'course_quiz', {
      lesson: 'l1',
      questions: [
        { question: '导数衡量什么？', options: ['瞬时变化率', '曲线下面积', '图形体积'], answer: '瞬时变化率', why: '导数的定义就是瞬时变化率XYZ', point: 1 },
        { question: '幂函数 x^2 的导数是？', options: ['2x', 'x^2', 'x'], answer: '2x', why: '幂法则降次XYZ' },
      ],
    });
    expect(ok.isError).toBe(false);
    expect(ok.data.questionCount).toBe(2);
    expect(JSON.stringify(ok.data)).not.toContain('瞬时变化率XYZ');

    const storedSnap = await harness.module.store.getQuiz(courseId, 'l1', 1);
    const quiz = QuizSchema.parse(storedSnap!.value);
    const key = quiz.questions[0]!.right;
    if (typeof key !== 'number') throw new Error('Expected a single-choice question');
    expect(quiz.questions[0]!.options[key]).toBe('瞬时变化率');

    // View model for unanswered quiz must not carry right or why.
    let detail = (await harness.module.store.detail(courseId))!;
    const lesson = detail.view.lessons.find((l) => l.id === 'l1')!;
    expect(lesson.quiz).toBeDefined();
    expect(JSON.stringify(lesson.quiz)).not.toContain('瞬时变化率XYZ');
    expect(JSON.stringify(lesson.quiz)).not.toContain('why');
    expect(JSON.stringify(lesson.quiz)).not.toContain('right');

    // While unfinished, a second quiz is rejected.
    const duplicate = await harness.callTool(courseId, 'course_quiz', {
      lesson: 'l1',
      questions: [
        { question: '再来一题A', options: ['对', '错'], answer: '对', why: '解析A' },
        { question: '再来一题B', options: ['对', '错'], answer: '错', why: '解析B' },
      ],
    });
    expect(duplicate.isError).toBe(true);

    await harness.controller.answerQuiz(courseId, 'l1', 1, [key, null]);
    detail = (await harness.module.store.detail(courseId))!;
    const answeredLesson = detail.view.lessons.find((l) => l.id === 'l1')!;
    expect(answeredLesson.quiz!.done).toBe(true);
    expect(answeredLesson.quiz!.correct).toBe(1);
    expect(answeredLesson.quiz!.items[0]!.why).toContain('瞬时变化率XYZ');

    // Completed quiz can be reloaded without any new prompt.
    const promptsBefore = harness.promptCalls.length;
    await harness.module.course.getPageModel(courseId);
    expect(harness.promptCalls.length).toBe(promptsBefore);
  });

  it('course_gauge runs memory check with hidden answers until settled and moves blocks', async () => {
    harness = await createCourseHarness();
    const courseId = await makeCourse('review');
    const basics = await harness.module.course.answerBasics(courseId, [
      '普通复习',
      '这周内',
      '学过，大部分忘光了',
      '稳稳八十分',
      '直接上手',
      '听老师讲',
    ]);
    expect(basics.revision).toBeGreaterThan(0);
    const phaseAfterBasics = (await harness.module.store.need(courseId)).phase;
    expect(phaseAfterBasics).toBe('gauging');

    const askDuringGauge = await harness.callTool(courseId, 'course_ask', { questions: [{ question: '摸底？', options: ['a', 'b'] }] });
    expect(askDuringGauge.isError).toBe(true);

    const gauge = await harness.callTool(courseId, 'course_gauge', {
      blocks: [
        { name: '极限计算', question: '求 x->0 时 sinx/x 的极限先做什么？', options: ['直接代入得 1', '分子分母同除以 x 凑重要极限', '先洛必达三次'], answer: '直接代入得 1', why: '连续性可以直接代入WHY0', marks: 40 },
        { name: '导数应用', question: '判断单调性第一步做什么？', options: ['求导并找驻点', '直接画图', '算函数定义域长度'], answer: '求导并找驻点', why: '单调性看导数符号WHY1', marks: 60 },
      ],
    });
    expect(gauge.isError).toBe(false);
    expect(gauge.data.blocks).toEqual([
      { id: 'b1', name: '极限计算' },
      { id: 'b2', name: '导数应用' },
    ]);

    const beforePage = (await harness.module.course.getPageModel(courseId))!;
    expect(JSON.stringify(beforePage.gauge)).not.toContain('WHY0');
    expect(beforePage.gauge!.answersShown).toBe(false);

    const b1 = (await harness.module.store.need(courseId)).course.gauge!.blocks[0]!;
    await harness.controller.domain('gauge').answerGauge(courseId, [
      { blockId: 'b1', choice: b1.right },
      { blockId: 'b2', choice: null },
    ]);
    const midPage = (await harness.module.course.getPageModel(courseId))!;
    expect(midPage.gauge!.canSettle).toBe(true);
    const heaps = new Map(midPage.gauge!.placed.map((p) => [p.blockId, p.heap]));
    expect(heaps.get('b1')).toBe('kept');
    expect(heaps.get('b2')).toBe('lost');

    await harness.controller.domain('gauge').moveGaugeBlock(courseId, 'b2', 'rusty');
    const moved = (await harness.module.course.getPageModel(courseId))!;
    expect(moved.gauge!.placed.find((p) => p.blockId === 'b2')!.heap).toBe('rusty');

    await harness.module.course.settleGauge(courseId);
    const settled = (await harness.module.course.getPageModel(courseId))!;
    expect(settled.gauge!.answersShown).toBe(true);
    expect(settled.gauge!.revealed).toHaveLength(2);
    expect(JSON.stringify(settled.gauge)).toContain('WHY0');
  });

  it('sprint review basics produce sprint placement with later blocks and manual in/later moves', async () => {
    harness = await createCourseHarness();
    const courseId = await makeCourse('review');
    await harness.controller.answerIntake(courseId, 'basics', [
      '速通复习',
      '这周内',
      '大约 1 小时',
      '学过，大部分忘光了',
      '及格就行',
    ]);
    const gauge = await harness.callTool(courseId, 'course_gauge', {
      blocks: Array.from({ length: 8 }, (_, i) => ({
        name: `考点${i + 1}`,
        question: `考点${i + 1}第一步？`,
        options: ['正确第一步', '错误第一步A', '错误第一步B'],
        answer: '正确第一步',
        why: `为什么${i + 1}`,
        marks: 12,
      })),
    });
    expect(gauge.isError).toBe(false);
    const b1 = (await harness.module.store.need(courseId)).course.gauge!.blocks[0]!;
    await harness.controller.domain('gauge').answerGauge(courseId, [{ blockId: b1.id, choice: b1.right }]);
    // Answer the rest as cannot recall except one so placement has distinct heaps.
    const rest = (await harness.module.store.need(courseId)).course.gauge!.blocks.slice(1).map((b) => ({ blockId: b.id, choice: null as number | null }));
    await harness.controller.domain('gauge').answerGauge(courseId, rest);

    const sprintPage = (await harness.module.course.getPageModel(courseId))!;
    expect(sprintPage.gauge!.placed.some((p) => p.later)).toBe(true);
    const laterBlock = sprintPage.gauge!.placed.find((p) => p.later)!;
    await harness.controller.domain('gauge').moveGaugeBlock(courseId, laterBlock.blockId, 'in');
    const afterIn = (await harness.module.course.getPageModel(courseId))!;
    expect(afterIn.gauge!.placed.find((p) => p.blockId === laterBlock.blockId)!.later).toBe(false);
  });

  it('course_topics appears only with past papers, counts topic frequencies and keeps strict retry rule', async () => {
    harness = await createCourseHarness();
    const courseId = await makeCourse('review');
    const exam: CourseExam = {
      files: [{ id: 'b1234567890', name: '期末卷.pdf', kind: 'pdf', pages: 4 }],
      papers: [
        {
          key: 'a',
          book: 'b1234567890',
          name: '2025 期末',
          from: 1,
          to: 4,
          questions: [
            { id: 'a1', no: '1', at: [1, 0], start: '求极限 lim', cuts: [{ page: 1, x: 0, y: 0, w: 1, h: 0.1 }] },
            { id: 'a2', no: '2', at: [1, 5], start: '求导数 f', cuts: [{ page: 1, x: 0, y: 0.2, w: 1, h: 0.1 }] },
            { id: 'a3', no: '3', at: [2, 0], start: '证明不等式', cuts: [{ page: 2, x: 0, y: 0, w: 1, h: 0.1 }] },
            { id: 'a4', no: '4', at: [2, 5], start: '极限综合题', cuts: [{ page: 2, x: 0, y: 0.2, w: 1, h: 0.1 }] },
          ],
        },
      ],
    };
    // Patch course with exam via repository so visibility cache updates through store.change.
    await harness.module.store.change(courseId, () => ({ exam }), 'local');
    expect(await harness.listTools(courseId)).toContain('course_topics');

    const bad = await harness.callTool(courseId, 'course_topics', { topics: [{ name: '极限', questions: ['a99'] }] });
    expect(bad.isError).toBe(true);

    const ok = await harness.callTool(courseId, 'course_topics', {
      topics: [
        { name: '极限', questions: ['a1', 'a4'] },
        { name: '导数', questions: ['a2'] },
      ],
      aside: ['a3'],
    });
    expect(ok.isError).toBe(false);
    const topics = ok.data.topics as { id: string; name: string; times: number; papers: number }[];
    expect(topics).toHaveLength(2);
    expect(topics.find((t) => t.name === '极限')!.times).toBe(2);
    const course = await harness.module.store.need(courseId);
    expect(course.course.exam!.topics).toHaveLength(2);
  });
});
