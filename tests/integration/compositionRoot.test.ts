import { createMockApp, createPluginManifest, loadPlugin, unloadPlugin } from '@test/obsidian/app';
import { WorkspaceLeaf as MockWorkspaceLeaf } from '@test/obsidian/mock';
import { TFile, type WorkspaceLeaf } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GrindPlugin } from '@/app/GrindPlugin';
import { createGrindRuntime } from '@/app/GrindRuntime';
import type { CourseId } from '@/contracts/ids';
import { createLogger } from '@/contracts/logger';
import type { CoursePromptBridge } from '@/core/course/prompt';
import type { LoopbackMCPRoute } from '@/mcp';
import { createI18n } from '@/views/shared/i18n';
import { GrindView } from '@/views/shell/GrindView';
import { GRIND_VIEW_TYPE } from '@/views/shell/routes';

import { httpPost } from '../unit/mcp/testUtils';

interface McpCallResult {
  readonly isError: boolean;
  readonly data: Record<string, unknown>;
}

async function callMcp(
  route: LoopbackMCPRoute,
  name: string,
  args: Record<string, unknown>,
  counter: { id: number },
): Promise<McpCallResult> {
  counter.id += 1;
  const response = await httpPost({
    url: route.url,
    headers: { 'Content-Type': 'application/json', ...route.headers },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: counter.id,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
    timeoutMs: 15_000,
  });
  const envelope = response.json as {
    result?: { isError?: boolean; structuredContent?: Record<string, unknown>; content?: { type: string; text?: string }[] };
    error?: { message: string };
  } | undefined;
  if (!envelope || envelope.error) throw new Error(`MCP error for ${name}: ${envelope?.error?.message ?? `status ${response.status}`}`);
  const result = envelope.result;
  const data =
    result?.structuredContent ??
    (() => {
      const text = result?.content?.find((block) => block.type === 'text')?.text ?? '{}';
      try {
        return JSON.parse(text) as Record<string, unknown>;
      } catch {
        return { text };
      }
    })();
  return { isError: result?.isError === true, data };
}

const BOOK_INITIAL_QUESTIONS = [
  { question: '惯性指的是什么？', options: ['保持原来运动状态的性质', '物体受到的推力'], multi: false },
];

const TEACH_ARGS = {
  kind: 'lesson',
  title: '惯性参考系',
  covers: [1],
  card: {
    want: '明白惯性定律说什么',
    stuck: '以为一直要推力',
    because: '合力为零不改变速度',
    words: [{ word: '惯性', en: 'inertia', plain: '保持原状态的性质' }],
    try: '想想冰面上的冰球',
  },
  steps: [
    { say: '先看小车在光滑桌面上滑行。', do: { type: 'write', id: 'w1', text: '速度不变时，物体不需要持续推力' } },
    { say: '这就是惯性定律的核心。', do: { type: 'derive', id: 'd1', lines: [{ tex: 'v = \\text{const}' }] } },
  ],
  wonder: ['如果外力不为零会怎样？'],
};

const QUIZ_QUESTIONS = [
  { question: '物体不受力时保持什么状态？', options: ['匀速直线运动或静止', '越来越快'], answer: '匀速直线运动或静止', why: '牛顿第一定律。' },
  { question: '惯性的量度与什么有关？', options: ['质量', '颜色'], answer: '质量', why: '质量是惯性大小的量度。' },
];

const counter = { id: 100 };

async function waitForCondition(check: () => boolean, label: string): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

describe('Gate C composition root integration (local services over real loopback MCP HTTP; scripted bridge is not model acceptance)', () => {
  const mountedViews: GrindView[] = [];
  const plugins: GrindPlugin[] = [];

  afterEach(async () => {
    for (const view of mountedViews.splice(0)) view.unload();
    for (const plugin of plugins.splice(0)) {
      const runtime = plugin.runtime;
      unloadPlugin(plugin);
      await runtime?.dispose();
    }
    vi.restoreAllMocks();
  });

  it('wires ports, domains, tools, native routes, restart recovery and note writeback through GrindPlugin', async () => {
    const app = createMockApp();
    const noteFile = await app.vault.create('笔记/惯性定律.md', '# 惯性定律\n\n物体在不受外力时保持匀速直线运动或静止，这体现了惯性。');
    const scriptErrors: string[] = [];
    let lastFirstPrompt = '';

    const makeBridgePlugin = async () => {
      const box: { plugin?: GrindPlugin } = {};
      const promptBridge: CoursePromptBridge & { cancel(courseId: CourseId): Promise<void> } = Object.assign(
        (async (courseId: CourseId, text: string) => {
          try {
            const runtime = box.plugin!.runtime!;
            const route = runtime.getRoute(courseId);
            if (!route) throw new Error('loopback route missing');
            const run = async (name: string, args: Record<string, unknown>): Promise<boolean> => {
              const result = await callMcp(route, name, args, counter);
              if (result.isError || result.data.ok === false) {
                scriptErrors.push(`${name} failed: ${JSON.stringify(result.data).slice(0, 800)}`);
                return false;
              }
              return true;
            };

            if (text.includes('先出几道选择题')) {
              lastFirstPrompt = text;
              const grants = await runtime.shelf.access.grantsFor(courseId);
              if (grants.length === 0) {
                scriptErrors.push('no material grants for course');
              } else {
                await run('book_read', { book: grants[0]!.bookId, from: 1, to: 1 });
              }
              await run('course_ask', { questions: BOOK_INITIAL_QUESTIONS });
            } else if (text.includes('我都答完了，请按我的回答排课')) {
              await run('course_plan', {
                note: '两节核心课',
                lessons: [
                  {
                    kind: 'lesson',
                    title: '惯性定律',
                    en: 'Newton first law',
                    goal: '能说出惯性定律的内容和适用条件',
                    points: ['惯性（inertia）：保持运动状态的性质', '平衡力：合力为零时效果抵消'],
                    minutes: 8,
                    day: 1,
                  },
                  {
                    kind: 'lesson',
                    title: '惯性质量',
                    en: 'Inertial mass',
                    goal: '能用质量比较物体惯性大小',
                    points: ['惯性质量（inertial mass）：质量越大越难改变速度'],
                    minutes: 10,
                    day: 1,
                  },
                ],
              });
            } else if (text.includes('开始上第 1 节')) {
              const detail = await runtime.module.store.needDetail(courseId);
              await run('whiteboard_teach', { ...TEACH_ARGS, lesson: detail.course.open! });
            } else if (text.includes('的小测')) {
              const detail = await runtime.module.store.needDetail(courseId);
              await run('course_quiz', { lesson: detail.course.open!, questions: QUIZ_QUESTIONS });
            }
            return { prompted: true };
          } catch (error) {
            scriptErrors.push(`bridge exception: ${error instanceof Error ? error.message : String(error)}`);
            throw error;
          }
        }) as CoursePromptBridge & { cancel(courseId: CourseId): Promise<void> },
        { cancel: async () => undefined },
      );

      const plugin = new GrindPlugin(app, createPluginManifest(), {
        runtimeFactory: (host) =>
          createGrindRuntime({
            app: host.app,
            getSettings: () => host.settings,
            events: host.events,
            logger: createLogger(() => undefined, 'test-runtime'),
            promptBridge,
          }),
      });
      box.plugin = plugin;
      plugins.push(plugin);
      await loadPlugin(plugin);
      return plugin;
    };

    const plugin = await makeBridgePlugin();
    expect(plugin.runtime).toBeDefined();
    expect(plugin.runtime!.registry.size).toBe(15);
    expect(plugin.controller.domain('course')).toBeDefined();
    expect(plugin.controller.domain('whiteboard')).toBeDefined();
    expect(plugin.controller.domain('gauge')).toBeDefined();
    expect(plugin.controller.domain('model')).toBeDefined();

    vi.spyOn(app.workspace, 'getActiveFile').mockReturnValue(noteFile);
    expect(plugin.runtime!.shellData.getCurrentNoteSource?.()).toEqual({ type: 'vault-note', path: noteFile.path });

    const created = await plugin.controller.createCourse({
      goal: '理解惯性定律',
      kind: 'short',
      source: { type: 'vault-note', path: noteFile.path },
      locale: 'zh',
    });
    const courseId = created.courseId;

    let service = plugin.runtime!.module.course;
    let page = await service.getPageModel(courseId);
    expect(page).not.toBeNull();

    for (let guard = 0; guard < 6; guard += 1) {
      page = await service.getPageModel(courseId);
      if (page!.phase !== 'asking') break;
      const batch = page!.intakeBatch;
      if (!batch) break;
      const answers = batch.questions.map((q) => q.options.find((label) => label !== q.none) ?? q.options[0]!);
      if (batch.id === 'basics') {
        await service.answerBasics(courseId, answers, {}, undefined);
      } else {
        await plugin.controller.answerIntake(courseId, batch.id, answers);
      }
    }

    expect(scriptErrors).toEqual([]);
    expect(lastFirstPrompt).toContain('<study-material>');
    expect(lastFirstPrompt).toContain('保持匀速直线运动或静止');
    page = await service.getPageModel(courseId);
    expect(page!.phase).toBe('draft');
    expect(page!.lessons.length).toBeGreaterThanOrEqual(1);

    await plugin.controller.confirmRoute(courseId);
    const lessonId = page!.lessons.find((l) => l.kind !== 'test')!.id;
    await plugin.controller.openLesson(courseId, lessonId);
    expect(scriptErrors).toEqual([]);

    const boardSnap = await plugin.runtime!.repos.lectures.load(courseId, lessonId);
    expect(boardSnap?.value.segments.length).toBeGreaterThan(0);

    await plugin.controller.ask(courseId, '为什么不受力还能一直运动？');

    await service.requestQuiz(courseId, lessonId);
    page = await service.getPageModel(courseId);
    const quiz = page!.lessons.find((l) => l.id === lessonId)!.quiz!;
    expect(quiz).toBeDefined();
    expect(quiz.done).toBe(false);

    await plugin.controller.answerQuiz(courseId, lessonId, quiz.no, quiz.items.map(() => 0));
    const quizSnap = await plugin.runtime!.repos.quizzes.load(courseId, lessonId, quiz.no);
    expect(quizSnap?.value.answeredAt).toBeTruthy();
    expect(scriptErrors).toEqual([]);

    const view = new GrindView(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf, {
      app,
      controller: plugin.controller,
      events: plugin.events,
      i18n: createI18n('zh'),
      routes: plugin.runtime!.shellRoutes,
      data: plugin.runtime!.shellData,
      viewType: GRIND_VIEW_TYPE,
    });
    mountedViews.push(view);
    view.load();
    view.navigate({ kind: 'course', courseId });
    await view.whenIdle();
    await view.refresh();
    await waitForCondition(() => view.containerEl.querySelector('.dsh-grind-course-page') !== null, 'course page rendered');

    view.navigate({ kind: 'whiteboard', courseId, lessonId });
    await view.whenIdle();
    await view.refresh();
    await waitForCondition(() => view.containerEl.querySelector('.dsh-grind-wb') !== null, 'whiteboard root mounted');
    expect(view.containerEl.querySelector('.dsh-grind-wb-dock')).not.toBeNull();

    const runtime1 = plugin.runtime!;
    unloadPlugin(plugin);
    await runtime1.dispose();

    const restarted = await makeBridgePlugin();
    service = restarted.runtime!.module.course;
    const recoveredPage = await service.getPageModel(courseId);
    expect(recoveredPage).not.toBeNull();
    expect(recoveredPage!.confirmed).toBe(true);
    expect(recoveredPage!.lessons.find((l) => l.id === lessonId)?.quiz?.done).toBe(true);

    const recoveredBoard = await restarted.runtime!.repos.lectures.load(courseId, lessonId);
    expect(recoveredBoard?.value.segments.length).toBeGreaterThan(0);
    const recoveredGrants = await restarted.runtime!.shelf.access.grantsFor(courseId);
    expect(recoveredGrants.length).toBeGreaterThan(0);

    const exported = await restarted.controller.exportLessonNotes(courseId, lessonId);
    const exportedFile = restarted.app.vault.getAbstractFileByPath(exported.path);
    expect(exportedFile).not.toBeNull();
    if (!(exportedFile instanceof TFile)) throw new Error('Exported notes file missing in Vault');
    const markdown = await restarted.app.vault.read(exportedFile);
    expect(markdown).toContain('[[笔记/惯性定律|惯性定律]]');
    expect(markdown.length).toBeGreaterThan(50);
  }, 60_000);
});
