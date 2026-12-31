import { afterEach, describe, expect, it } from 'vitest';

import type { CourseHarness } from './testUtils';
import { basicsAnswersForShort, createCourseHarness, planTwoLessonRoute } from './testUtils';

let harness: CourseHarness | undefined;

afterEach(async () => {
  await harness?.dispose();
  harness = undefined;
});

describe('Tool MCP schemas, topic retries and pause-targeted quizzes', () => {
  it('projects all 11 tools to MCP schemas without courseId in model properties', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '投影检查', kind: 'review' });
    await harness.module.tutor.ensureGoalForCourse(courseId, '投影检查', 'zh');
    await harness.module.store.change(courseId, () => ({
      exam: {
        files: [{ id: 'b1234567890', name: '卷.pdf', kind: 'pdf', pages: 2 }],
        papers: [{ key: 'a', book: 'b1234567890', name: '卷', from: 1, to: 2, questions: [
          { id: 'a1', no: '1', at: [1, 0], start: '题一', cuts: [{ page: 1, x: 0, y: 0, w: 1, h: 0.1 }] },
          { id: 'a2', no: '2', at: [1, 4], start: '题二', cuts: [{ page: 1, x: 0, y: 0.2, w: 1, h: 0.1 }] },
          { id: 'a3', no: '3', at: [2, 0], start: '题三', cuts: [{ page: 2, x: 0, y: 0, w: 1, h: 0.1 }] },
        ] }],
      },
    }));
    const mcp = harness.mcpFor(courseId);
    const res = await mcp.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
    const single = Array.isArray(res) ? res[0]! : res!;
    const tools = (single as { result: { tools: { name: string; inputSchema: { type?: string; properties?: Record<string, unknown> } }[] } }).result.tools;
    const names = tools.map((t) => t.name);
    for (const expected of [
      'course_ask', 'course_gauge', 'course_plan', 'course_topics', 'course_quiz',
      'tutor_state', 'tutor_intake', 'tutor_map', 'tutor_ask', 'tutor_judge', 'tutor_blueprint',
    ]) {
      expect(names).toContain(expected);
    }
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.inputSchema.properties).not.toHaveProperty('courseId');
    }
  });

  it('course_topics rejects twice without writing, then on 3rd try saves best-match piles and leaves extras in left', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '真题分堆', kind: 'review' });
    await harness.module.store.change(courseId, () => ({
      exam: {
        files: [{ id: 'b1234567890', name: '卷.pdf', kind: 'pdf', pages: 2 }],
        papers: [{ key: 'a', book: 'b1234567890', name: '卷', from: 1, to: 2, questions: [
          { id: 'a1', no: '1', at: [1, 0], start: '题一', cuts: [{ page: 1, x: 0, y: 0, w: 1, h: 0.1 }] },
          { id: 'a2', no: '2', at: [1, 4], start: '题二', cuts: [{ page: 1, x: 0, y: 0.2, w: 1, h: 0.1 }] },
          { id: 'a3', no: '3', at: [2, 0], start: '题三', cuts: [{ page: 2, x: 0, y: 0, w: 1, h: 0.1 }] },
        ] }],
      },
    }));

    const badArgs = { topics: [{ name: '考点A', questions: ['a1'] }] }; // a2/a3 not sorted yet
    const r1 = await harness.callTool(courseId, 'course_topics', badArgs);
    const r2 = await harness.callTool(courseId, 'course_topics', badArgs);
    expect(r1.isError).toBe(true);
    expect(r2.isError).toBe(true);
    expect((await harness.module.store.need(courseId)).course.exam!.topics).toBeUndefined();

    const r3 = await harness.callTool(courseId, 'course_topics', badArgs);
    expect(r3.isError).toBe(false);
    expect(r3.data.left).toEqual(expect.arrayContaining(['a2', 'a3']));
    expect(r3.data.note).toEqual(expect.stringContaining('stay outside'));
    expect((await harness.module.store.need(courseId)).course.exam!.topics).toHaveLength(1);
  });

  it('pause-place quizzes validate place range, tag pause ids and clear checking state', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '停顿点检测', kind: 'short' });
    await harness.module.course.answerBasics(courseId, basicsAnswersForShort());
    await harness.callTool(courseId, 'course_ask', { questions: [{ question: '基础？', options: ['学过', '没学'] }] });
    const r = (await harness.module.store.need(courseId)).asking!;
    await harness.controller.answerIntake(courseId, r.id, ['学过']);
    await planTwoLessonRoute(harness, courseId);
    await harness.controller.confirmRoute(courseId);
    await harness.controller.openLesson(courseId, 'l1');

    await harness.module.store.setChecking(courseId, 'l1', ['pause-a', 'pause-b']);
    const badPlace = await harness.callTool(courseId, 'course_quiz', {
      lesson: 'l1',
      questions: [
        { question: '考第1处？', options: ['甲', '乙'], answer: '甲', why: '理由甲', place: 1 },
        { question: '超范围第5处？', options: ['丙', '丁'], answer: '丙', why: '理由乙', place: 5 },
      ],
    });
    expect(badPlace.isError).toBe(true);
    expect((await harness.module.store.getQuiz(courseId, 'l1', 1))?.value ?? null).toBeNull();

    const ok = await harness.callTool(courseId, 'course_quiz', {
      lesson: 'l1',
      questions: [
        { question: '考第1处？', options: ['甲', '乙'], answer: '甲', why: '理由甲', place: 1 },
        { question: '考第2处？', options: ['丙', '丁'], answer: '丁', why: '理由乙', place: 2 },
      ],
    });
    expect(ok.isError).toBe(false);
    const quiz = (await harness.module.store.getQuiz(courseId, 'l1', 1))!.value;
    expect(quiz.questions.map((q) => q.pause)).toEqual(['pause-a', 'pause-b']);
    expect((await harness.module.store.need(courseId)).course.checking).toBeUndefined();
  });

  it('resets renamed course title back to original when patch title is null', async () => {
    harness = await createCourseHarness();
    const { courseId } = await harness.controller.createCourse({ goal: '原始主题名', kind: 'short' });
    const admin = harness.controller.domain('course');
    await admin.updateOrganization(courseId, { title: '新名字' });
    expect((await harness.module.course.getPageModel(courseId))!.title).toBe('新名字');
    await admin.updateOrganization(courseId, { title: null });
    const model = (await harness.module.course.getPageModel(courseId))!;
    expect(model.title).toBe('原始主题名');
    expect(model.study.original).toBeUndefined();
  });
});
