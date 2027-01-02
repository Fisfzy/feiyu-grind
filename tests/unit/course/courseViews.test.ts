import { WorkspaceLeaf as MockWorkspaceLeaf } from '@test/obsidian/mock';
import type { WorkspaceLeaf } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CourseId } from '@/contracts/ids';
import { createRunId } from '@/contracts/ids';
import { sprintBasics } from '@/core/course/intake';
import { createCourseLearningRouteRenderers, createCourseShellDataSource } from '@/views/course';
import { createI18n } from '@/views/shared/i18n';
import { GrindView } from '@/views/shell/GrindView';

import type { CourseHarness } from './testUtils';
import { basicsAnswersForShort, buildIllustratedQuiz, buildOpenLesson, buildQuizReadyCourse, createCourseHarness } from './testUtils';

let harness: CourseHarness | undefined;
let mountedViews: GrindView[] = [];

afterEach(async () => {
  for (const view of mountedViews) view.unload();
  mountedViews = [];
  await harness?.dispose();
  harness = undefined;
});

async function mountShell(h: CourseHarness, route?: Parameters<GrindView['navigate']>[0]): Promise<GrindView> {
  const view = new GrindView(new MockWorkspaceLeaf() as unknown as WorkspaceLeaf, {
    app: h.app,
    controller: h.controller,
    events: h.events,
    i18n: createI18n('zh'),
    routes: createCourseLearningRouteRenderers(h.module.course),
    data: createCourseShellDataSource(h.module.course),
    courseKinds: ['short', 'long', 'review', 'paper'],
  });
  mountedViews.push(view);
  view.load();
  if (route) view.navigate(route);
  await view.whenIdle();
  await view.refresh();
  return view;
}

function buttonByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll('button')].find((b) => (b.querySelector(':scope > .dt2-rich-text') ?? b).textContent === text);
}

function clickOption(root: HTMLElement, label: string): void {
  const btn = buttonByText(root.querySelector('.dsh-grind-intake') ?? root, label);
  expect(btn, `option button ${label}`).toBeDefined();
  btn!.click();
}

const QUIZ_QUESTIONS = [
  { question: '**瞬时导数** 描述 $x$ 的什么？', options: ['瞬时变化率XYZ', '平均面积 $A$'], answer: '瞬时变化率XYZ', why: '解析XYZ 导数是 **瞬时变化率** $v$' },
  { question: 'x^2 求导结果？', options: ['2x', '2'], answer: '2x', why: '幂法则解析XYZ' },
];

describe('Native course views via GrindView shell', () => {
  it('switches from six review questions to the five sprint questions and submits through the controller', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const { courseId } = await h.controller.createCourse({ goal: '高等数学', kind: 'review' });
    const answer = vi.spyOn(h.controller, 'answerIntake');
    const { containerEl: root } = await mountShell(h, { kind: 'course', courseId });
    const questions = sprintBasics('zh');
    await vi.waitFor(() => expect(root.querySelectorAll('.dsh-grind-intake .dt2-grill-dots > i')).toHaveLength(6));
    expect(root.querySelector('.dsh-grind-intake-ahead')?.textContent).toContain('你点头才开讲');
    clickOption(root, '速通复习');
    root.querySelector<HTMLButtonElement>('[data-action="previous"]')!.click();
    expect(buttonByText(root, '速通复习')?.getAttribute('aria-pressed')).toBe('true');
    clickOption(root, '速通复习');
    expect(root.querySelectorAll('.dsh-grind-intake .dt2-grill-dots > i')).toHaveLength(5);
    const answers = ['速通复习', '明天', questions[2]!.options[0]!, '学过，大部分忘光了', '及格就行'];
    for (const [i, value] of answers.entries()) {
      if (!i) continue;
      expect(root.querySelector('.dsh-grind-intake-question')?.textContent).toContain(questions[i]!.question);
      clickOption(root, value);
    }
    await vi.waitFor(() => expect(root.querySelector('[data-action="nudge-gauge"]')).toBeTruthy());
    expect(answer).toHaveBeenCalledWith(courseId, 'basics', answers, expect.anything());
    expect((await h.module.store.need(courseId)).course.basics?.map(entry => entry.answer)).toEqual(answers);
  });

  it('restores prior intake choices and custom text, keeping none exclusive', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const { courseId } = await h.controller.createCourse({ goal: '算法', kind: 'short' });
    await h.controller.answerIntake(courseId, 'basics', basicsAnswersForShort());
    const asked = await h.callTool(courseId, 'course_ask', { questions: [
      { question: '哪些内容你能讲清？', multi: true, options: ['数组', '链表', '都还不行'] },
      { question: '想先学哪一种？', multi: false, options: ['排序', '搜索'] },
    ] });
    expect(asked.isError).toBe(false);
    const { containerEl: root } = await mountShell(h, { kind: 'course', courseId });
    const selected = () => [...root.querySelectorAll('.dsh-grind-intake-option[aria-pressed="true"]')].map(el => el.getAttribute('data-option-index'));
    const own = () => root.querySelector<HTMLInputElement>('[data-intake-own-input]')!;
    await vi.waitFor(() => expect(own()).toBeTruthy());
    clickOption(root, '数组');
    clickOption(root, '都还不行');
    expect(selected()).toEqual(['2']);
    clickOption(root, '链表');
    expect(selected()).toEqual(['1']);
    own().value = '也学过树';
    own().dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLButtonElement>('[data-action="picked"]')!.click();
    root.querySelector<HTMLButtonElement>('[data-action="previous"]')!.click();
    expect(own().value).toBe('也学过树');
    expect(selected()).toEqual(['1']);
  });

  it('keeps a failed route supplement editable and shows the error at the bottom', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildOpenLesson(h);
    vi.spyOn(h.module.course, 'supplementRoute').mockResolvedValue({ prompted: false, revision: 1 });
    const view = await mountShell(h, { kind: 'course', courseId });
    const root = view.containerEl;
    const input = () => root.querySelector<HTMLInputElement>('[data-supplement-input]')!;
    await vi.waitFor(() => expect(input()).toBeTruthy());
    input().value = '再加一道练习';
    input().dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLButtonElement>('[data-action="supplement-route"]')!.click();
    await vi.waitFor(() => expect(root.querySelector('.dt2-route > .dt2-route-trouble')?.textContent).toContain('写好的内容还在'));
    await view.refresh();
    expect(input().value).toBe('再加一道练习');
  });

  it('swaps lessons while keeping the days ordered and persists the new order after confirmation', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildOpenLesson(h);
    const { containerEl: root } = await mountShell(h, { kind: 'course', courseId });
    const click = (action: string, lesson = '') => {
      root.querySelector<HTMLButtonElement>((lesson ? '[data-lesson-id="' + lesson + '"] ' : '') + '[data-action="' + action + '"]')!.click();
    };
    const order = () => [...root.querySelectorAll<HTMLElement>('.dsh-grind-route-edit-row')].map(row =>
      [row.dataset.lessonId, row.querySelector<HTMLInputElement>('[data-field="day"]')!.value]);
    await vi.waitFor(() => expect(root.querySelector('[data-action="start-edit-route"]')).toBeTruthy());
    click('start-edit-route');
    click('move-down', 'l1');
    expect(order()).toEqual([['l2', '1'], ['l1', '2']]);
    click('move-up', 'l1');
    expect(order()).toEqual([['l1', '1'], ['l2', '2']]);
    click('move-up', 'l2');
    click('save-route');
    await vi.waitFor(async () => expect((await h.module.store.need(courseId)).lessons.map(item => item.id)).toEqual(['l2', 'l1']));
  });

  it('offers retry and skip while waiting for the first tutor round and shows bridge failures', async () => {
    let offline = false;
    harness = await createCourseHarness({ onPrompt: () => { if (offline) throw new Error('Tutor offline'); } });
    const h = harness;
    const { courseId } = await h.controller.createCourse({ goal: '导数', kind: 'short' });
    await h.controller.answerIntake(courseId, 'basics', basicsAnswersForShort());
    const { containerEl: root } = await mountShell(h, { kind: 'course', courseId });
    const retry = () => root.querySelector<HTMLButtonElement>('[data-action="nudge-asking"]')!;
    await vi.waitFor(() => expect(retry()).toBeTruthy());
    offline = true;
    retry().click();
    await vi.waitFor(() => expect(root.querySelector('[data-state="error"]')?.textContent).toContain('Tutor offline'));
    offline = false;
    retry().click();
    await vi.waitFor(() => expect(root.querySelector('[data-tutor-waiting]')?.getAttribute('data-state')).toBe('waiting'));
    root.querySelector<HTMLButtonElement>('[data-action="skip-intake"]')!.click();
    await vi.waitFor(() => expect(root.querySelector('[data-action="nudge-plan"]')).toBeTruthy());
  });

  it('keeps the next test on the course tab even after a zero score', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildQuizReadyCourse(h);
    await h.module.store.change(courseId, ({ course }) => ({
      plan: { ...course.plan!, lessons: course.plan!.lessons.map(lesson => lesson.id === 'l2' ? { ...lesson, kind: 'test' } : lesson) },
    }));
    await h.controller.answerQuiz(courseId, 'l1', 1, [null, null]);
    const view = await mountShell(h, { kind: 'course', courseId, lessonId: 'l1' });
    const root = view.containerEl;
    await vi.waitFor(() => expect(root.querySelector('[data-quiz-summary="0/2"]')).toBeTruthy());
    expect(root.querySelector('[data-action="quiz-try-one"]')).toBeTruthy();
    root.querySelector<HTMLButtonElement>('[data-action="quiz-next-lesson"]')!.click();
    await vi.waitFor(() => expect(root.querySelector('.dsh-grind-quiz[data-lesson-id="l2"]')).toBeTruthy());
    expect(view.navigator.current.kind).toBe('course');
    expect(h.promptCalls.at(-1)?.kind).toBe('quiz');
    expect(await h.module.store.loadBoard(courseId, 'l2')).toBeUndefined();
  });

  it('lets the learner return to an unfinished lesson quiz after requesting a check on a mistake', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildIllustratedQuiz(h);
    await h.module.course.answerQuiz(courseId, 'l1', 1, [[0]]);
    await h.module.course.requestCheck(courseId, 'l1');
    const check = await h.callTool(courseId, 'course_quiz', {
      lesson: 'l1',
      questions: [
        { question: '哪个力垂直接触面？', options: ['支持力', '摩擦力'], answer: '支持力', why: '沿法线方向。', place: 1 },
        { question: '哪个力沿接触面？', options: ['支持力', '摩擦力'], answer: '摩擦力', why: '沿切线方向。', place: 1 },
      ],
    });
    expect(check.isError).toBe(false);
    const view = await mountShell(h, { kind: 'course', courseId });
    const quiz = () => view.containerEl.querySelector('.dsh-grind-quiz');
    const swap = () => quiz()!.querySelector<HTMLButtonElement>('[data-action="switch-quiz"]')!.click();
    await vi.waitFor(() => expect(quiz()?.getAttribute('data-quiz-no')).toBe('2'));
    swap();
    expect(quiz()?.getAttribute('data-quiz-no')).toBe('1');
    expect(quiz()?.textContent).toContain('重力方向是什么？');
    swap();
    expect(quiz()?.textContent).toContain('哪个力垂直接触面？');
  });

  it('skips without scoring, revisits an answer and explains a missed multi-select before homework', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildIllustratedQuiz(h);
    const view = await mountShell(h, { kind: 'course', courseId });
    const root = view.containerEl;
    const action = (name: string) => root.querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
    const card = () => root.querySelector<HTMLElement>('.dsh-grind-quiz-card')!;
    await vi.waitFor(() => expect(card()?.querySelector('[data-question-figure="chalk"]')).toBeTruthy(), { timeout: 5000 });
    expect(card().querySelector('.dt2-still[data-question-figure="chalk"]')).toBeNull();
    expect(card().querySelector('.dt2-still .dt2-still')).toBeNull();
    expect(card().querySelectorAll('.dt2-grill-dots > i')).toHaveLength(2);
    expect(card().querySelector('.dt2-choice-key')?.textContent).toBe('A');
    expect(card().textContent).not.toContain('N ≈');
    expect(root.querySelector('[data-work]')).toBeNull();
    card().querySelector<HTMLButtonElement>('[role="checkbox"]')!.click();
    action('quiz-skip').click();
    await vi.waitFor(() => expect(card().textContent).toContain('重力方向是什么？'));
    expect((await h.module.store.getQuiz(courseId, 'l1', 1))!.value.answers).toEqual([]);
    expect(card().querySelector('.is-selected')).toBeNull();
    buttonByText(card(), '竖直向下')!.click();
    action('submit-quiz').click();
    await vi.waitFor(() => expect(card().querySelector('[data-verdict="right"]')).toBeTruthy());
    expect(card().querySelector('.dt2-verdict > .dt2-face + div + [data-action="quiz-next"]')).toBeTruthy();
    action('quiz-next').click();
    expect(action('quiz-skip')).toBeNull();
    action('quiz-prev').click();
    expect(card().querySelector('[data-verdict="right"]')).toBeTruthy();
    expect(action('submit-quiz')).toBeNull();
    expect(card().querySelector('.dt2-quiz-steps [data-action="quiz-forward"]')).toBeTruthy();
    action('quiz-forward').click();
    const one = buttonByText(card(), '支持力')!;
    one.click();
    expect(one.getAttribute('aria-checked')).toBe('true');
    action('submit-quiz').click();
    await vi.waitFor(() => expect(card().textContent).toContain('没选全'));
    expect(card().querySelectorAll('.is-right')).toHaveLength(2);
    expect(card().querySelectorAll('.dt2-quiz-options [role="checkbox"][data-mark="right"]')).toHaveLength(2);
    expect(card().textContent).toContain('N ≈');
    expect(root.querySelector('[data-quiz-summary="1/2"]')).toBeTruthy();
    expect(root.querySelectorAll('.dt2-cq-result > header .dt2-cq-row i')).toHaveLength(2);
    action('explain-quiz-item').click();
    await vi.waitFor(() => expect(h.promptCalls.at(-1)?.text).toContain('直接在对话里讲解'));
    expect(h.promptCalls.at(-1)?.text).toContain('我选了「支持力」');
    expect(h.promptCalls.at(-1)?.text).toContain('静摩擦力');
    expect(h.promptCalls.at(-1)?.text).toContain('incline');
    const drawer = root.querySelector<HTMLElement>('[data-panel="tutor-chat"]')!;
    expect(drawer.hidden).toBe(false);
    const runId = createRunId();
    h.events.emit('session:update', { courseId, runId, update: { sessionUpdate: 'tool_call', toolCallId: 'tool1', title: '检查斜面受力' } });
    expect(drawer.textContent).toContain('检查斜面受力');
    for (const text of ['法向力', '垂直于斜面。']) {
      h.events.emit('session:update', { courseId, runId, update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } } });
    }
    expect(drawer.textContent).toContain('法向力垂直于斜面。');
    const input = drawer.querySelector<HTMLInputElement>('[data-tutor-input]')!;
    input.value = '那摩擦力呢？';
    input.dispatchEvent(new Event('input'));
    action('tutor-send').click();
    await vi.waitFor(() => expect(h.promptCalls.at(-1)?.text).toBe('那摩擦力呢？'));

    expect(root.querySelector('[data-work] [data-question-figure="table"]')?.textContent).toContain('2 kg');
    expect(action('work-submit').disabled).toBe(true);
    action('work-stuck').click();
    await vi.waitFor(() => expect(root.querySelector('[data-work="handed"]')).toBeTruthy());
    expect(root.querySelector('.dt2-work [data-dt2-wb-act="symbols"]')).toBeNull();
    expect((await h.callTool(courseId, 'course_work', { lesson: 'l1', verdict: 'right', say: '完成' })).isError).toBe(true);
    expect((await h.callTool(courseId, 'course_work', { lesson: 'l1', verdict: 'stuck', line: 0, say: '先看质量。' })).isError).toBe(false);
    await vi.waitFor(() => expect(root.querySelector('[data-work-review="stuck"]')?.textContent).toContain('卡在第一步'));
    expect(root.querySelector('.dt2-work-said > .dt2-face + div')?.textContent).toContain('先看质量。');
    expect(root.querySelector('[data-work] [data-answered="false"]')).toBeTruthy();
    expect(root.querySelector('[data-work-input]')).toBeNull();
    action('work-edit').click();
    await vi.waitFor(() => expect(root.querySelector('[data-work-input]')).toBeTruthy());
  });

  it('switches between route, lesson and notes and loads markdown only when opening notes', async () => {
    harness = await createCourseHarness();
    const id = await buildOpenLesson(harness);
    const notes = vi.spyOn(harness.module.course, 'getCheatSheetMarkdown');
    const view = await mountShell(harness, { kind: 'course', courseId: id });
    const root = view.containerEl;
    const tab = (name: string) => root.querySelector<HTMLButtonElement>(`.dt2-bar [data-dt2-mode="${name}"]`)!;
    await vi.waitFor(() => expect(root.querySelector('.dt2-course .dt2-route .dt2-unit-0 .dt2-stop')).toBeTruthy());
    expect(root.querySelector('.dsh-grind-phase-badge')?.textContent).toBe('学习中');
    expect(root.querySelector('.dsh-grind-kind-badge')?.textContent).toBe('快速入门');
    expect(root.querySelector<HTMLDetailsElement>('.dt2-bar details')?.open).toBe(false);
    expect(root.querySelector('.dt2-quiz')).toBeNull();
    expect(notes).not.toHaveBeenCalled();
    tab('lesson').click();
    expect(root.querySelector('.dt2-quiz')).toBeTruthy();
    expect(root.querySelector('.dt2-route')).toBeNull();
    tab('notes').click();
    await vi.waitFor(() => expect(root.querySelector('.dt2-notes-sheet')).toBeTruthy());
    expect(notes).toHaveBeenCalledTimes(1);
    await view.refresh();
    tab('notes').click();
    expect(root.querySelector('.dt2-notes')).toBeNull();
    expect(tab('lesson').getAttribute('aria-pressed')).toBe('true');
    tab('route').click();
    expect(root.querySelector('.dt2-route')).toBeTruthy();
    expect(notes).toHaveBeenCalledTimes(1);
  });

  it('keeps answers hidden during corrections and shows only one copy of the written steps', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildIllustratedQuiz(h);
    await h.module.course.answerQuiz(courseId, 'l1', 1, [[0], 0]);
    await h.module.course.submitWork(courseId, 'l1', ['$G = mg$', '2 × 10 = 12']);
    const view = await mountShell(h, { kind: 'course', courseId });
    const root = view.containerEl;
    const action = (name: string) => root.querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
    await vi.waitFor(() => expect(root.querySelector('[data-work="handed"] .dt2-work-said .dt2-face')).toBeTruthy());
    expect(root.querySelector('.dt2-written .dt2-math')).toBeTruthy();
    expect(root.querySelector('.dt2-work .dt2-still .dt2-still')).toBeNull();
    expect((await h.callTool(courseId, 'course_work', {
      lesson: 'l1', verdict: 'wrong', line: 2, say: '请检查 **乘法** $2 \\times 10$。', cause: '乘法出错',
    })).isError).toBe(false);
    await vi.waitFor(() => expect(root.querySelector('[data-work="wrong"] .dt2-work-said .dt2-math')).toBeTruthy());
    expect(root.querySelector('.dt2-work [data-question-figure]')?.getAttribute('data-answered')).toBe('false');
    expect(root.querySelector('[data-work-input]')).toBeNull();
    action('work-edit').click();
    await vi.waitFor(() => expect(root.querySelector('[data-work-input]')).toBeTruthy());
    expect(root.querySelector('.dt2-written')).toBeNull();
    const input = root.querySelector<HTMLTextAreaElement>('[data-work-input]')!;
    expect(input.value).toContain('2 × 10 = 12');
    input.value = 'G = 20 N';
    input.dispatchEvent(new Event('input'));
    action('work-submit').click();
    await vi.waitFor(() => expect(root.querySelector('[data-work="handed"]')).toBeTruthy());
    expect((await h.callTool(courseId, 'course_work', { lesson: 'l1', verdict: 'right', say: '计算正确。' })).isError).toBe(false);
    await vi.waitFor(() => expect(root.querySelector('.dt2-work [data-question-figure]')?.getAttribute('data-answered')).toBe('true'));
    expect(action('work-edit')).toBeNull();
  });

  it('inserts symbols into homework, preserves the draft and releases the pad on refresh and unload', async () => {
    harness = await createCourseHarness();
    const courseId = await buildIllustratedQuiz(harness);
    await harness.module.course.answerQuiz(courseId, 'l1', 1, [[0], 0]);
    const view = await mountShell(harness, { kind: 'course', courseId });
    const root = view.containerEl;
    const textarea = () => root.querySelector<HTMLTextAreaElement>('[data-work-input="l1"]')!;
    const toggle = () => root.querySelector<HTMLButtonElement>('.dt2-work-tools [data-dt2-wb-act="symbols"]')!;
    await vi.waitFor(() => expect(textarea()).toBeTruthy());
    expect(toggle().textContent).toBe('√x');
    expect(toggle().getAttribute('aria-label')).toBe('数学符号');
    if (toggle().getAttribute('aria-expanded') !== 'true') toggle().click();
    root.querySelector<HTMLButtonElement>('.dt2-work-tools [data-dt2-symbols="common"]')!.click();
    const key = root.querySelector<HTMLButtonElement>('.dt2-work-tools [data-dt2-symbol="√▮"]')!;
    const oldInput = textarea();
    const firstTools = toggle().parentElement!;
    oldInput.value = 'x = 4';
    oldInput.setSelectionRange(4, 5);
    key.click();
    expect(oldInput.value).toBe('x = √(4)');
    expect(root.querySelector<HTMLButtonElement>('[data-action="work-submit"]')?.disabled).toBe(false);
    await view.refresh();
    expect(firstTools.childElementCount).toBe(0);
    expect(textarea()).not.toBe(oldInput);
    expect(textarea().value).toBe('x = √(4)');
    expect(root.querySelectorAll('.dt2-work-tools .dt2-sym')).toHaveLength(1);
    key.click();
    expect(oldInput.value).toBe('x = √(4)');

    const input = textarea();
    const tools = toggle().parentElement!;
    const oldToggle = toggle();
    const symbol = tools.querySelector<HTMLButtonElement>('.dt2-sym-key')!;
    view.unload();
    expect(tools.childElementCount).toBe(0);
    oldToggle.click();
    symbol.click();
    expect(input.value).toBe('x = √(4)');
    expect(oldToggle.getAttribute('aria-expanded')).toBe('true');
    input.value = 'sqrt';
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    input.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
    expect(input.value).toBe('sqrt');
    localStorage.removeItem('feiyu-grind:symbols');
  });

  it('runs the complete home -> basics -> tutor intake -> route edit -> confirm -> quiz flow with simulated agent MCP calls', async () => {
    harness = await createCourseHarness({
      onPrompt: async (courseId, text, h) => {
        if (text.includes('先出几道选择题')) {
          await h.callTool(courseId as CourseId, 'course_ask', {
            questions: [{ question: '以前接触过导数吗？', multi: false, options: ['完全没接触过', '学过一些', '很熟'] }],
          });
        } else if (text.includes('我都答完了，请按我的回答排课')) {
          await h.callTool(courseId as CourseId, 'course_plan', {
            note: '两节核心课',
            lessons: [
              { kind: 'lesson', title: '导数概念', en: 'Derivative concept', goal: '能说出导数的意义', points: ['变化率（rate of change）：量的增减快慢', '切线（tangent）：某点的瞬时方向'], minutes: 10, day: 1 },
              { kind: 'lesson', title: '求导计算', en: 'Derivative calculation', goal: '能算出简单函数导数', points: ['幂法则（power rule）：次数降一'], minutes: 15, day: 2 },
            ],
          });
        } else if (text.includes('的小测')) {
          const open = (await h.module.store.need(courseId as CourseId)).course.open!;
          const current = await h.module.store.getQuiz(courseId as CourseId, open, 1);
          if (!current) {
            await h.callTool(courseId as CourseId, 'course_quiz', { lesson: open, questions: QUIZ_QUESTIONS });
          }
        }
      },
    });
    const h = harness;
    const view = await mountShell(h);

    // Home form: all 4 course kinds selectable, enter goal and start.
    const goalArea = view.containerEl.querySelector('.dsh-grind-goal-form textarea') as HTMLTextAreaElement;
    expect(goalArea).toBeTruthy();
    goalArea.value = '我想搞懂导数';
    goalArea.dispatchEvent(new Event('input'));
    const startBtn = buttonByText(view.containerEl, '开始学习')!;
    startBtn.click();
    await vi.waitFor(() => expect(view.navigator.current.kind).toBe('course'));
    await view.whenIdle();
    await view.refresh();

    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-intake')).not.toBeNull());
    expect(view.containerEl.textContent).toContain('你现在的基础是？');

    // Answer 5 basics questions via native buttons.
    clickOption(view.containerEl, '听说过，没细想过');
    clickOption(view.containerEl, '马上要用到');
    buttonByText(view.containerEl.querySelector('.dsh-grind-intake')!, '选好了')!.click();
    clickOption(view.containerEl, '半小时');
    clickOption(view.containerEl, '简单上手');
    clickOption(view.containerEl, '听老师讲');

    // Tutor round question appears and gets answered -> course_plan via agent bridge -> draft.
    await vi.waitFor(() => expect(view.containerEl.textContent).toContain('以前接触过导数吗？'));
    clickOption(view.containerEl, '学过一些');
    await vi.waitFor(() => expect(view.containerEl.querySelector('[data-action="confirm-route"]')).not.toBeNull());

    // Draft only: not confirmed yet, and user can edit route through native inputs.
    expect(view.containerEl.querySelector('[data-action="open-lesson"], [data-action="show-quiz"]')).toBeNull();
    expect((await h.module.store.need(view.navigator.current.kind === 'course' ? view.navigator.current.courseId : ('' as CourseId))).phase).toBe('draft');
    const courseId = (view.navigator.current as { kind: 'course'; courseId: CourseId }).courseId;
    view.containerEl.querySelector<HTMLButtonElement>('[data-action="start-edit-route"]')!.click();
    await view.refresh();
    expect(view.containerEl.querySelectorAll('[data-lesson-id="l1"] label > input.dt2-input[type="number"]')).toHaveLength(2);
    const titleInput = view.containerEl.querySelector<HTMLInputElement>('[data-lesson-id="l1"] input[data-field="title"]')!;
    expect(titleInput).toBeTruthy();
    titleInput.value = '导数直观入门';
    titleInput.dispatchEvent(new Event('input'));
    view.containerEl.querySelector<HTMLButtonElement>('[data-action="add-lesson"]')!.click();
    view.containerEl.querySelector<HTMLButtonElement>('[data-action="save-route"]')!.click();

    await vi.waitFor(async () => {
      const v = await h.module.store.need(courseId);
      expect(v.lessons.length).toBe(3);
      expect(v.lessons.some((l) => l.title === '导数直观入门')).toBe(true);
      expect(view.containerEl.querySelector('[data-action="save-route"]')).toBeNull();
    }, { timeout: 5000 });
    expect((await h.module.store.need(courseId)).course.confirmedAt).toBeUndefined();

    view.containerEl.querySelector<HTMLButtonElement>('[data-action="confirm-route"]')!.click();
    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-route[data-phase="learning"]')).not.toBeNull());

    // Request quiz on l1 via native button -> simulated agent writes course_quiz -> protected quiz card rendered.
    const l1Row = view.containerEl.querySelector<HTMLElement>('[data-lesson-id="l1"]')!;
    l1Row.querySelector<HTMLButtonElement>('[data-action="show-quiz"]')!.click();
    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-quiz-card')).not.toBeNull());
    await view.refresh();

    const quizRoot = view.containerEl.querySelector('.dsh-grind-quiz') as HTMLElement;
    expect(quizRoot).toBeTruthy();
    expect(quizRoot.textContent).not.toContain('解析XYZ');
    expect(quizRoot.textContent).not.toContain('正确答案');
    expect(quizRoot.querySelector('.is-right')).toBeNull();

    // Double-click submit only records the single answer once.
    const option0 = quizRoot.querySelector<HTMLButtonElement>('[data-quiz-option="0"]')!;
    expect(quizRoot.querySelector('.dt2-grill-q b')?.textContent).toBe('瞬时导数');
    expect(quizRoot.querySelector('.dt2-grill-q .dt2-math')).toBeTruthy();
    expect(quizRoot.querySelector('.dt2-choice .dt2-math')).toBeTruthy();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'B' }));
    expect(quizRoot.querySelector('[data-quiz-option="1"]')?.getAttribute('aria-pressed')).toBe('true');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    expect(option0.getAttribute('aria-pressed')).toBe('true');
    const submit = quizRoot.querySelector<HTMLButtonElement>('[data-action="submit-quiz"]')!;
    submit.click();
    submit.click();
    await vi.waitFor(async () => expect((await h.module.store.getQuiz(courseId, 'l1', 1))?.value.answers.length).toBe(1), { timeout: 5000 });
    await view.refresh();
    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-quiz')?.textContent).toContain('正确答案'));
    expect((await h.module.store.getQuiz(courseId, 'l1', 1))!.value.answers).toHaveLength(1);
    expect(view.containerEl.querySelector('.dsh-grind-quiz')!.textContent).toContain('解析XYZ');
    expect(view.containerEl.querySelector('.dt2-verdict .dt2-math')).toBeTruthy();
    expect(view.containerEl.querySelector('.dt2-verdict b')?.textContent).toBe('瞬时变化率');
  });

  it('renders gauge blocks without answer leaks, moves heaps and settles memory check', async () => {
    harness = await createCourseHarness({
      onPrompt: async (courseId, text, h) => {
        if (text.includes('先每一块出一道题')) {
          await h.callTool(courseId as CourseId, 'course_gauge', {
            blocks: [
              { name: '极限', question: '先算哪步？', options: ['代入', '展开泰勒十项'], answer: '代入', why: '极限先直接代入WHY' },
              { name: '导数', question: '先求什么？', options: ['导函数', '积分'], answer: '导函数', why: '先求导再看符号WHY' },
            ],
          });
        }
      },
    });
    const h = harness;
    const { courseId } = await h.controller.createCourse({ goal: '期末复习高数', kind: 'review' });
    const view = await mountShell(h, { kind: 'course', courseId });

    await vi.waitFor(() => expect(view.containerEl.textContent).toContain('这次怎么复习？'));
    clickOption(view.containerEl, '普通复习');
    clickOption(view.containerEl, '这周内');
    clickOption(view.containerEl, '学过，大部分忘光了');
    clickOption(view.containerEl, '稳稳八十分');
    clickOption(view.containerEl, '直接上手');
    clickOption(view.containerEl, '听老师讲');

    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-gauge-card')).not.toBeNull());
    expect(view.containerEl.querySelector('.dsh-grind-gauge')!.textContent).not.toContain('WHY');
    const b1Right = (await h.module.store.need(courseId)).course.gauge!.blocks[0]!.right;
    view.containerEl.querySelector<HTMLButtonElement>(`.dsh-grind-gauge-card [data-choice-index="${b1Right}"]`)!.click();
    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-gauge-card')?.getAttribute('data-block-id')).toBe('b2'));
    view.containerEl.querySelector<HTMLButtonElement>('[data-action="gauge-previous"]')!.click();
    expect(view.containerEl.querySelector('.dsh-grind-gauge-card')?.getAttribute('data-block-id')).toBe('b1');
    view.containerEl.querySelector<HTMLButtonElement>(`[data-choice-index="${b1Right}"]`)!.click();
    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-gauge-card')?.getAttribute('data-block-id')).toBe('b2'));
    view.containerEl.querySelector<HTMLButtonElement>('[data-choice="cannot"]')!.click();

    await vi.waitFor(async () => {
      const m = await h.module.course.getPageModel(courseId);
      const settle = view.containerEl.querySelector<HTMLButtonElement>('[data-action="settle-gauge"]');
      expect(Boolean(m?.gauge?.canSettle && settle && !settle.disabled)).toBe(true);
    }, { timeout: 5000 });
    expect(view.containerEl.querySelectorAll('.dt2-gauge-heaps > section')).toHaveLength(3);
    view.containerEl.querySelector<HTMLButtonElement>('.dt2-strip[data-block-id="b2"] .dt2-strip-open')!.click();
    expect(view.containerEl.querySelector('.dt2-strip[data-block-id="b2"] .dt2-strip-body')?.textContent).toContain('WHY');
    view.containerEl.querySelector<HTMLButtonElement>('.dsh-grind-gauge-result-row[data-block-id="b2"] [data-action="move-gauge"][data-to="rusty"]')!.click();
    await vi.waitFor(async () => expect((await h.module.course.getPageModel(courseId))?.gauge?.placed.find((p) => p.blockId === 'b2')?.heap).toBe('rusty'), { timeout: 5000 });

    view.containerEl.querySelector<HTMLButtonElement>('[data-action="settle-gauge"]')!.click();
    await vi.waitFor(async () => expect((await h.module.store.need(courseId)).course.gauge?.settledAt).toBeDefined());
    expect((await h.module.course.getPageModel(courseId))?.gauge?.revealed?.[0]?.why).toContain('WHY');
  });

  it('renames beside the route title, preserves the original topic and settles Escape before blur', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const courseId = await buildOpenLesson(h);
    const { containerEl: root } = await mountShell(h, { kind: 'course', courseId });
    const heading = () => root.querySelector('.dt2-route-title > h1')?.textContent;
    const edit = () => {
      root.querySelector<HTMLButtonElement>('.dt2-route-title > [data-dt2-action="rename-course"]')!.click();
      return root.querySelector<HTMLInputElement>('.dt2-route-title > input')!;
    };
    await vi.waitFor(() => expect(heading()).toBe('导数速通练习'));
    const cancel = edit();
    expect(cancel.value).toBe('导数速通练习');
    cancel.value = '取消';
    cancel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    cancel.dispatchEvent(new FocusEvent('blur'));
    expect(heading()).toBe('导数速通练习');
    expect((await h.module.repos.study.load(courseId))?.value.title).toBeUndefined();
    const save = edit();
    save.value = '  新课名  ';
    save.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(heading()).toBe('新课名');
    expect(root.querySelector('.dsh-grind-course-title')?.textContent).toBe('新课名');
    await vi.waitFor(async () => expect((await h.module.repos.study.load(courseId))?.value.title).toBe('新课名'));
    expect((await h.module.repos.courses.load(courseId))!.value.topic).toBe('导数速通练习');
    const reset = edit();
    reset.value = ' ';
    reset.dispatchEvent(new FocusEvent('blur'));
    await vi.waitFor(async () => expect((await h.module.repos.study.load(courseId))?.value.title).toBeUndefined());
    expect(heading()).toBe('导数速通练习');
  });

  it('supports rename, archive, soft delete and restore from native course admin bar, plus concept map and probe cards', async () => {
    harness = await createCourseHarness();
    const h = harness;
    const { courseId } = await h.controller.createCourse({ goal: '概率论', kind: 'long' });
    const view = await mountShell(h, { kind: 'course', courseId });

    await vi.waitFor(() => expect(view.containerEl.querySelector('[data-rename-input]')).not.toBeNull());
    const input = view.containerEl.querySelector<HTMLInputElement>('[data-rename-input]')!;
    input.value = '概率统计精讲';
    input.dispatchEvent(new Event('input'));
    view.containerEl.querySelector<HTMLButtonElement>('[data-action="rename-course"]')!.click();
    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-course-title')?.textContent).toBe('概率统计精讲'));
    expect((await h.module.repos.courses.load(courseId))!.value.topic).toBe('概率论');

    view.containerEl.querySelector<HTMLButtonElement>('[data-action="archive-course"]')!.click();
    await vi.waitFor(async () => expect((await h.module.repos.study.load(courseId))?.value.away).toBe(true), { timeout: 5000 });
    view.containerEl.querySelector<HTMLButtonElement>('[data-action="trash-course"]')!.click();
    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-trash-banner')).not.toBeNull());
    view.containerEl.querySelector<HTMLButtonElement>('[data-action="restore-course"]')!.click();
    await vi.waitFor(async () => expect((await h.module.repos.study.load(courseId))?.value.deletedAt).toBeUndefined(), { timeout: 5000 });

    // Legacy diagnostic knowledge graph and probe card.
    await h.module.course.startDiagnostic(courseId);
    await h.callTool(courseId, 'tutor_map', {
      expectedRev: 0,
      ops: [
        { op: 'add', id: 'prob-sample', label: '样本空间' },
        { op: 'add', id: 'cond-prob', label: '条件概率' },
        { op: 'link', from: 'prob-sample', to: 'cond-prob' },
      ],
    });
    await view.refresh();
    await vi.waitFor(() => expect(view.containerEl.querySelectorAll('[data-concept-id]')).toHaveLength(2));
    expect(view.containerEl.querySelector('[data-concept-edge="prob-sample->cond-prob"]')).toBeTruthy();

    await h.callTool(courseId, 'tutor_ask', {
      conceptIds: ['cond-prob'],
      kind: 'choice',
      question: '掷骰子已知是偶数，求是4的概率用哪个公式？',
      options: ['条件概率公式', '全概率公式', '贝叶斯公式'],
      intent: 'diagnose conditional probability formula',
    });
    await view.refresh();
    await vi.waitFor(() => expect(view.containerEl.querySelector('.dsh-grind-probe-card')).not.toBeNull());
    view.containerEl.querySelector<HTMLButtonElement>('[data-probe-option="0"]')!.click();
    await vi.waitFor(() => expect(h.promptCalls.some((p) => p.text.includes('题目卡片上回答了问题'))).toBe(true));
  });
});
