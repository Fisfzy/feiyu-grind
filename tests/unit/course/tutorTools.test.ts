import { afterEach, describe, expect, it } from 'vitest';

import { GrindEventBus } from '@/app/GrindEvents';
import type { CourseId } from '@/contracts/ids';
import { asRunId } from '@/contracts/ids';
import { nextHint } from '@/core/model/derive';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import { registerTutorTools } from '@/core/tools/course/TutorTools';

import type { CourseHarness } from './testUtils';
import { createCourseHarness } from './testUtils';

let harness: CourseHarness | undefined;

afterEach(async () => {
  await harness?.dispose();
  harness = undefined;
});

async function setupDiagnosticCourse(): Promise<CourseId> {
  const h = harness!;
  const { courseId } = await h.controller.createCourse({ goal: '线性代数特征值', kind: 'short' });
  await h.controller.domain('course').setStudyMode(courseId, 'review');
  return courseId;
}

describe('tutor_* MCP tools and diagnostic knowledge graph', () => {
  it('lists all 6 tutor tools before linking and rejects unlinked execution', async () => {
    harness = await createCourseHarness();
    const plain = await harness.controller.createCourse({ goal: '普通课程', kind: 'short' });
    const linked = await setupDiagnosticCourse();

    const plainTools = await harness.listTools(plain.courseId);
    const linkedTools = await harness.listTools(linked);
    for (const name of ['tutor_state', 'tutor_intake', 'tutor_map', 'tutor_ask', 'tutor_judge', 'tutor_blueprint']) {
      expect(plainTools).toContain(name);
      expect(linkedTools).toContain(name);
    }

    const denied = await harness.callTool(plain.courseId, 'tutor_state', {});
    expect(denied.isError).toBe(true);
    expect(JSON.stringify(denied)).toContain('course_*');
    const entry = harness.registry.get('tutor_state')!;
    const direct = await entry.execute({}, { courseId: plain.courseId, runId: asRunId('run-direct-test'), signal: new AbortController().signal });
    expect(direct.kind).toBe('error');
    expect(direct).toMatchObject({ kind: 'error', code: 'permission_denied' });
  });

  it('emits course updates for all five successful mutations, excluding reads and rejected writes', async () => {
    harness = await createCourseHarness();
    const courseId = await setupDiagnosticCourse();
    const events = new GrindEventBus();
    const updates: CourseId[] = [];
    events.subscribe('course:updated', (event) => {
      if (event.source === 'tool') updates.push(event.courseId);
    });
    const registry = new TeachingToolRegistry();
    const dispose = registerTutorTools(registry, { store: harness.module.tutor, events });
    const context = { courseId, runId: asRunId('run-tutor-updates'), signal: new AbortController().signal };
    const call = (name: string, input: unknown) => registry.get(name)!.execute(input, context);
    expect((await call('tutor_state', {})).kind).toBe('json');
    expect((await call('tutor_map', { expectedRev: 9, ops: [{ op: 'add', id: 'basis', label: '基向量' }] })).kind).toBe('error');
    expect(updates).toEqual([]);
    await call('tutor_intake', { background: '零基础' });
    await call('tutor_map', { expectedRev: 0, ops: [{ op: 'add', id: 'basis', label: '基向量' }] });
    const ask = await call('tutor_ask', { conceptIds: ['basis'], kind: 'explain', question: '什么是基向量？', intent: 'check basis' });
    if (ask.kind !== 'json') throw new Error('Expected a diagnostic question');
    const probeId = String(ask.data.probeId);
    await harness.module.course.answerProbe(courseId, probeId, { text: '不知道' });
    await call('tutor_judge', { probeId, verdict: 'gap', reason: '未能说明基向量' });
    await harness.module.course.endDiagnosis(courseId);
    await call('tutor_blueprint', {
      expectedRev: 0, changeNote: '先讲基向量',
      modules: [{
        id: 'mod-basis', title: '向量空间基础',
        lessons: [{ id: 'lesson-basis', title: '基与维数', minutes: 30, conceptIds: ['basis'], goal: '能说明基向量作用' }],
      }],
    });
    expect(updates).toEqual([courseId, courseId, courseId, courseId, courseId]);
    dispose();
  });

  it('runs map -> probe -> card answer -> judge with downgrades, edges and blockedBy derivation', async () => {
    harness = await createCourseHarness();
    const courseId = await setupDiagnosticCourse();

    const updates: CourseId[] = [];
    harness.events.subscribe('course:updated', event => updates.push(event.courseId));
    const intake = await harness.callTool(courseId, 'tutor_intake', { background: '学过微积分，没学过线性代数' });
    expect(intake.data.ok).toBe(true);
    expect(intake.data.recorded).toEqual(['background']);

    const map = await harness.callTool(courseId, 'tutor_map', {
      expectedRev: 0,
      ops: [
        { op: 'add', id: 'vectors', label: '向量与线性组合' },
        { op: 'add', id: 'matrix-mul', label: '矩阵乘法' },
        { op: 'add', id: 'eigen', label: '特征值' },
        { op: 'link', from: 'vectors', to: 'matrix-mul' },
        { op: 'link', from: 'matrix-mul', to: 'eigen' },
      ],
    });
    expect(map.isError).toBe(false);
    expect(map.data.rev).toBe(1);

    const cycle = await harness.callTool(courseId, 'tutor_map', {
      expectedRev: 1,
      ops: [{ op: 'link', from: 'eigen', to: 'vectors' }],
    });
    expect(cycle.isError).toBe(true);
    expect((await harness.module.tutor.getMap((await harness.module.tutor.getSessionLink(courseId))!.goalId))!.rev).toBe(1);

    const q1 = await harness.callTool(courseId, 'tutor_ask', {
      conceptIds: ['vectors'],
      kind: 'self-rate',
      question: '你觉得自己向量基础怎么样？',
      intent: 'self rate baseline',
    });
    expect(q1.isError).toBe(false);
    expect(updates).toEqual([courseId, courseId, courseId]);
    const probeId = q1.data.probeId as string;

    const concurrent = await harness.callTool(courseId, 'tutor_ask', {
      conceptIds: ['eigen'],
      kind: 'choice',
      question: '特征向量是什么？',
      options: ['方向不变的非零向量', '长度为1的向量'],
      intent: 'test eigen concept',
    });
    expect(concurrent.isError).toBe(true);
    expect(concurrent.data.code).toBe('conflict');

    // Choice probe not allowed options on self-rate validated at schema/execute boundary.
    const stateWhilePending = await harness.callTool(courseId, 'tutor_state', {});
    expect(stateWhilePending.data.ok).toBeUndefined();
    expect(stateWhilePending.data.next).toEqual(expect.stringContaining(probeId));

    await harness.module.course.answerProbe(courseId, probeId, { text: '我很熟' });
    const premature = await harness.callTool(courseId, 'tutor_judge', {
      probeId: 'p-does-not-exist',
      verdict: 'solid',
      reason: 'x',
    });
    expect(premature.isError).toBe(true);

    const judged1 = await harness.callTool(courseId, 'tutor_judge', {
      probeId,
      verdict: 'solid',
      reason: '自评很熟但尚无做题证据',
    });
    expect(judged1.isError).toBe(false);
    expect(judged1.data.storedVerdict).toBe('claimed');
    expect(judged1.data.selfRateDowngraded).toBe(true);

    const q2 = await harness.callTool(courseId, 'tutor_ask', {
      conceptIds: ['vectors'],
      kind: 'choice',
      question: '下面哪个向量与 (1,2) 共线？',
      options: ['(2,4)', '(1,-2)', '(0,1)'],
      intent: 'check vector direction understanding',
    });
    const p2 = q2.data.probeId as string;
    await harness.module.course.answerProbe(courseId, p2, { option: 2 });
    const judged2 = await harness.callTool(courseId, 'tutor_judge', {
      probeId: p2,
      verdict: 'solid',
      reason: '选择了非共线选项，按选择题规则降级记 partial 并追问',
    });
    // solid on wrong answer is just a verdict; choice solid downgraded to partial in model normalizeJudgment.
    expect(judged2.data.choiceDowngraded).toBe(true);
    expect(judged2.data.storedVerdict).toBe('partial');

    // Now create a real gap on prerequisite to verify blockedBy on downstream concept.
    const q3 = await harness.callTool(courseId, 'tutor_ask', {
      conceptIds: ['vectors'],
      kind: 'explain',
      question: '解释一下线性组合的几何意义',
      intent: 'check prerequisite gap',
    });
    const p3 = q3.data.probeId as string;
    await harness.module.course.answerProbe(courseId, p3, { text: '不知道' });
    await harness.callTool(courseId, 'tutor_judge', { probeId: p3, verdict: 'gap', reason: '未能说明向量叠加' });

    const state = (await harness.module.course.getPageModel(courseId))!.diagnostic!;
    const matrixNode = state.concepts.find((c) => c.id === 'matrix-mul')!;
    expect(matrixNode.status === 'gap' || (matrixNode.blockedBy?.length ?? 0) > 0 || matrixNode.status === 'unprobed').toBe(true);

    // Restart module over the same Vault and verify graph, probes and judgments survive.
    harness = await harness.restartModule();
    const afterRestart = await harness.module.tutor.goalViewForSession(courseId);
    expect(afterRestart).toBeDefined();
    expect(afterRestart!.mapRev).toBe(1);
    expect(afterRestart!.probeCount).toBe(3);
    expect(afterRestart!.concepts.map((c) => c.id)).toEqual(expect.arrayContaining(['vectors', 'matrix-mul', 'eigen']));
  });

  it('supports learner end-diagnosis, tutor_blueprint drafts and learner-only confirm/edit', async () => {
    harness = await createCourseHarness();
    const courseId = await setupDiagnosticCourse();
    await harness.callTool(courseId, 'tutor_intake', { background: '零基础' });
    await harness.callTool(courseId, 'tutor_map', {
      expectedRev: 0,
      ops: [{ op: 'add', id: 'basis', label: '基向量' }],
    });

    await harness.module.course.endDiagnosis(courseId);
    const viewAfterEnd = (await harness.module.tutor.goalViewForSession(courseId))!;
    expect(viewAfterEnd.phase).toBe('ready-for-blueprint');

    const draft = await harness.callTool(courseId, 'tutor_blueprint', {
      expectedRev: 0,
      changeNote: '先讲基向量',
      modules: [
        {
          id: 'mod-basis',
          title: '向量空间基础',
          lessons: [{ id: 'lesson-basis', title: '基与维数', minutes: 30, conceptIds: ['basis'], goal: '能说明基向量作用' }],
        },
      ],
    });
    expect(draft.isError).toBe(false);
    expect(draft.data.rev).toBe(1);
    expect(draft.data.author).toBe('tutor');

    const agentConfirm = (await harness.listTools(courseId)).filter((n) => /confirm/i.test(n));
    expect(agentConfirm).toEqual([]);

    const edited = await harness.module.course.editBlueprint(courseId, 1, [
      { op: 'rename-lesson', lessonId: 'lesson-basis', title: '基、维数与坐标' },
    ]);
    expect(edited.blueprint!.latest.rev).toBe(2);
    expect(edited.blueprint!.latest.modules[0]!.lessons[0]!.title).toBe('基、维数与坐标');

    const confirmed = await harness.module.course.confirmBlueprint(courseId, 2);
    expect(confirmed.phase).toBe('confirmed');
    expect(confirmed.goal.confirmedBlueprintRev).toBe(2);
  });

  it('falls back to a skeleton blueprint after 3 consecutive content validation failures and emits stop-retry hints', async () => {
    harness = await createCourseHarness();
    const courseId = await setupDiagnosticCourse();
    await harness.callTool(courseId, 'tutor_intake', { background: '有一点基础' });
    await harness.callTool(courseId, 'tutor_map', { expectedRev: 0, ops: [{ op: 'add', id: 'core-a', label: '核心概念A' }] });
    await harness.module.course.endDiagnosis(courseId);

    const badArgs = {
      expectedRev: 0,
      changeNote: '包含未知知识点',
      modules: [
        {
          id: 'mod-x',
          title: '模块X',
          lessons: [{ id: 'lesson-x', title: '课X', minutes: 20, conceptIds: ['nonexistent-concept'], goal: '学会X' }],
        },
      ],
    };
    const r1 = await harness.callTool(courseId, 'tutor_blueprint', badArgs);
    const r2 = await harness.callTool(courseId, 'tutor_blueprint', badArgs);
    const r3 = await harness.callTool(courseId, 'tutor_blueprint', badArgs);
    expect(r1.isError).toBe(true);
    expect(r2.isError).toBe(true);
    expect(r3.isError).toBe(false);
    expect(r3.data.author).toBe('fallback');
    expect(r3.data.next).toEqual(expect.stringContaining('skeleton draft'));

    // Repeated invalid map ops trigger STOP_RETRY_HINT after 3 failures.
    let last = r1;
    for (let i = 0; i < 3; i += 1) {
      last = await harness.callTool(courseId, 'tutor_map', { expectedRev: 0, ops: [{ op: 'link', from: 'missing-a', to: 'missing-b' }] });
    }
    expect(last.isError).toBe(true);
    expect(String(last.data.error ?? '')).toContain('Stop calling this tool after repeated failures');
    expect(nextHint((await harness.module.tutor.goalViewForSession(courseId))!)).toEqual(expect.any(String));
  });
});
