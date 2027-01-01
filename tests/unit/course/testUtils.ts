import { createMockApp } from '@test/obsidian/app';
import type { App } from 'obsidian';

import { DefaultGrindController } from '@/app/GrindController';
import { GrindEventBus } from '@/app/GrindEvents';
import type { CourseId, RunId } from '@/contracts/ids';
import { asAcpSessionId, asRunId } from '@/contracts/ids';
import { createLogger } from '@/contracts/logger';
import type { CourseLearningModule, CourseServiceHooks } from '@/core/course';
import { createCourseLearningModule } from '@/core/course';
import type { CoursePromptBridge } from '@/core/course/prompt';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import { TeachingMCPDispatcher } from '@/mcp/TeachingMCPDispatcher';

export interface PromptRecord {
  readonly courseId: string;
  readonly text: string;
  readonly kind?: string;
  readonly runId?: RunId;
}

export interface CourseHarness {
  readonly app: App;
  readonly events: GrindEventBus;
  readonly module: CourseLearningModule;
  readonly registry: TeachingToolRegistry;
  readonly controller: DefaultGrindController;
  readonly promptCalls: PromptRecord[];
  readonly cancelCalls: string[];
  readonly clock: { current: Date; advanceDays(days: number): void };
  mcpFor(courseId: CourseId): TeachingMCPDispatcher;
  callTool(courseId: CourseId, name: string, args: unknown): Promise<{ isError: boolean; data: Record<string, unknown>; raw: unknown }>;
  listTools(courseId: CourseId): Promise<string[]>;
  restartModule(): Promise<CourseHarness>;
  dispose(): Promise<void>;
}

export async function createCourseHarness(
  options: {
    readonly app?: App;
    readonly hooks?: CourseServiceHooks;
    readonly root?: string;
    readonly onPrompt?: (courseId: string, text: string, harness: CourseHarness, signal?: AbortSignal) => Promise<void> | void;
  } = {},
): Promise<CourseHarness> {
  const app = options.app ?? createMockApp();
  const events = new GrindEventBus();
  const logger = createLogger(() => undefined, 'test');
  const promptCalls: PromptRecord[] = [];
  const cancelCalls: string[] = [];
  const clockState = { current: new Date('2026-12-31T10:00:00.000Z') };
  const clock = {
    get current() {
      return clockState.current;
    },
    set current(value: Date) {
      clockState.current = value;
    },
    advanceDays(days: number) {
      clockState.current = new Date(clockState.current.getTime() + days * 86_400_000);
    },
  };

  const harnessBox: { current?: CourseHarness } = {};
  const bridge = (async (courseId: CourseId, text: string, call?: { kind?: string; signal?: AbortSignal; runId?: RunId }) => {
    promptCalls.push({ courseId, text, ...(call?.runId ? { runId: call.runId } : {}), ...(call?.kind ? { kind: call.kind } : {}) });
    if (options.onPrompt && harnessBox.current) await options.onPrompt(courseId, text, harnessBox.current, call?.signal);
    return { prompted: true, acpSessionId: asAcpSessionId('acp-native-session-1') };
  }) as CoursePromptBridge & { cancel(courseId: CourseId): Promise<void> };
  bridge.cancel = async (courseId) => {
    cancelCalls.push(courseId);
  };

  const module = createCourseLearningModule(app, {
    ...options.hooks,
    ...(options.root !== undefined ? { root: options.root } : {}),
    events,
    logger,
    prompt: bridge,
    now: () => new Date(clockState.current.getTime()),
    random: () => 0.37,
  });
  await module.ready();
  const registry = new TeachingToolRegistry();
  module.registerTools(registry);
  const controller = new DefaultGrindController({
    events,
    logger: logger.child('controller'),
    getPorts: () => module.servicePorts,
  });
  controller.registerDomains({
    ...module.domainControllers,
    whiteboard: module.course.lectureDomain,
  });

  const dispatchers = new Map<string, TeachingMCPDispatcher>();
  const mcpFor = (courseId: CourseId): TeachingMCPDispatcher => {
    let mcp = dispatchers.get(courseId);
    if (!mcp) {
      mcp = new TeachingMCPDispatcher({ registry, courseId, runId: asRunId(`run-${courseId}`) });
      dispatchers.set(courseId, mcp);
    }
    return mcp;
  };

  const harness: CourseHarness = {
    app,
    events,
    module,
    registry,
    controller,
    promptCalls,
    cancelCalls,
    clock,
    mcpFor,
    async callTool(courseId, name, args) {
      const res = await mcpFor(courseId).handle({
        jsonrpc: '2.0',
        id: `${Date.now()}-${Math.random()}`,
        method: 'tools/call',
        params: { name, arguments: args },
      });
      const single = Array.isArray(res) ? res[0] : res;
      if (single && 'error' in single && single.error) {
        const rpcErr = single.error as { code: number; message: string };
        return { isError: true, data: { code: 'rpc_error', rpcCode: rpcErr.code, error: rpcErr.message }, raw: res };
      }
      const result = single && 'result' in single ? (single.result as { isError?: boolean; structuredContent?: Record<string, unknown>; content?: { type: string; text?: string }[] }) : undefined;
      const contentText = result?.content?.find((c) => c.type === 'text')?.text;
      const data: Record<string, unknown> = result?.structuredContent ?? (contentText ? (JSON.parse(contentText) as Record<string, unknown>) : {});
      return { isError: result?.isError === true, data, raw: res };
    },
    async listTools(courseId) {
      const res = await mcpFor(courseId).handle({ jsonrpc: '2.0', id: 'list-1', method: 'tools/list', params: {} });
      const single = Array.isArray(res) ? res[0] : res;
      const result = single && 'result' in single ? (single.result as { tools?: { name: string }[] }) : undefined;
      return (result?.tools ?? []).map((t) => t.name);
    },
    async restartModule() {
      for (const mcp of dispatchers.values()) mcp.dispose();
      dispatchers.clear();
      controller.dispose();
      module.dispose();
      return createCourseHarness({ app, ...(options.root !== undefined ? { root: options.root } : {}) });
    },
    async dispose() {
      for (const mcp of dispatchers.values()) mcp.dispose();
      dispatchers.clear();
      controller.dispose();
      module.dispose();
    },
  };
  harnessBox.current = harness;
  return harness;
}

export function basicsAnswersForShort(extra: { background?: string } = {}): (string | null)[] {
  return [
    extra.background ?? '听说过，没细想过',
    '马上要用到',
    '半小时',
    '直接上手',
    '听老师讲',
  ];
}

export async function planTwoLessonRoute(harness: CourseHarness, courseId: CourseId): Promise<void> {
  await harness.callTool(courseId, 'course_plan', {
    note: '按基础安排两节课',
    lessons: [
      {
        kind: 'lesson',
        title: '导数定义',
        en: 'Derivative',
        goal: '能写出导数定义式',
        points: ['平均变化率（average rate）：区间上的比值', '极限（limit）：无限接近的数'],
        minutes: 15,
        day: 1,
      },
      {
        kind: 'lesson',
        title: '求导法则',
        en: 'Differentiation rules',
        goal: '能用法则求多项式导数',
        points: ['幂法则（power rule）：指数降一', '和法则（sum rule）：逐项求导'],
        minutes: 20,
        day: 2,
      },
    ],
  });
}

export async function buildOpenLesson(harness: CourseHarness): Promise<CourseId> {
  const { courseId } = await harness.controller.createCourse({ goal: '导数速通练习', kind: 'short' });
  await harness.controller.answerIntake(courseId, 'basics', basicsAnswersForShort());
  await harness.callTool(courseId, 'course_ask', { questions: [{ question: '基础如何？', options: ['零基础', '学过'], multi: false }] });
  const round = (await harness.module.store.need(courseId)).asking!;
  await harness.controller.answerIntake(courseId, round.id, [round.questions[0]!.options[1]!]);
  await planTwoLessonRoute(harness, courseId);
  await harness.controller.confirmRoute(courseId);
  await harness.controller.openLesson(courseId, 'l1');
  return courseId;
}

export async function buildQuizReadyCourse(harness: CourseHarness): Promise<CourseId> {
  const courseId = await buildOpenLesson(harness);
  const quiz = await harness.callTool(courseId, 'course_quiz', {
    lesson: 'l1',
    questions: [
      { question: '导数衡量什么？', options: ['瞬时变化率', '曲线下面积', '体积'], answer: '瞬时变化率', why: '导数是瞬时变化率' },
      { question: 'x^2 的导数？', options: ['2x', 'x'], answer: '2x', why: '幂法则' },
    ],
  });
  if (quiz.isError) throw new Error(`quiz failed: ${JSON.stringify(quiz.data)}`);
  return courseId;
}

export async function buildIllustratedQuiz(harness: CourseHarness): Promise<CourseId> {
  const courseId = await buildOpenLesson(harness);
  await harness.module.course.switchWork(courseId, true);
  const quiz = await harness.callTool(courseId, 'course_quiz', {
    lesson: 'l1',
    questions: [
      {
        question: '图中物块静止，哪些力来自斜面？',
        figure: {
          type: 'chalk', domain: 'incline',
          parts: [
            { kind: 'plane', id: 'p', angle: 30, static: 0.8, g: 10 },
            { kind: 'block', id: 'b', on: 'p', m: 2, state: 'rest' },
          ],
        },
        options: ['支持力', '重力', '静摩擦力'], answer: ['静摩擦力', '支持力'], why: '斜面提供法向和切向的接触力。',
      },
      { question: '重力方向是什么？', options: ['竖直向下', '水平向左'], answer: '竖直向下', why: '重力朝向地心。' },
    ],
    work: '根据表中数据计算物块的重力和斜面对它的支持力。',
    work_figure: { type: 'table', rows: [['质量', '倾角', '重力加速度'], ['2 kg', '30°', '10 m/s²']] },
  });
  if (quiz.isError) throw new Error(`quiz failed: ${JSON.stringify(quiz.data)}`);
  return courseId;
}
