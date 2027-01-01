import { describe, expect, it } from 'vitest';

import type { CourseId, RunId } from '@/contracts/ids';
import type { TeachingToolExecutionResult } from '@/contracts/tools';
import { executeTeachingTool, executeToolToMcp } from '@/contracts/tools';
import { LectureClassroom } from '@/core/lecture/classroom';
import { InMemoryLecturePersistence } from '@/core/lecture/persistence';
import type { PictureLibrary } from '@/core/lecture/pictures';
import { PictureError } from '@/core/lecture/pictures';
import { LectureService } from '@/core/lecture/service';
import type { TeachArgs } from '@/core/model/lecture/schema';
import { TeachingToolRegistry } from '@/core/tools/base/TeachingToolRegistry';
import { registerLectureTools } from '@/core/tools/lecture';
import { createListenTool } from '@/core/tools/lecture/listen';
import { createPictureTool } from '@/core/tools/lecture/pictures';
import { checkTex, createTeachTool } from '@/core/tools/lecture/teach';

const COURSE = 'courseT' as CourseId;

function expectJson(result: TeachingToolExecutionResult): Extract<TeachingToolExecutionResult, { kind: 'json' }> {
  expect(result.kind).toBe('json');
  if (result.kind !== 'json') throw new Error(`Expected json result, got ${result.kind}`);
  return result;
}

function expectError(result: TeachingToolExecutionResult): Extract<TeachingToolExecutionResult, { kind: 'error' }> {
  expect(result.kind).toBe('error');
  if (result.kind !== 'error') throw new Error(`Expected error result, got ${result.kind}`);
  return result;
}

const ctx = () => ({ courseId: COURSE, runId: 'run-1' as RunId, signal: new AbortController().signal });

async function setup(options: { pedagogy?: boolean; pictures?: PictureLibrary; random?: () => number } = {}) {
  const service = new LectureService(new InMemoryLecturePersistence());
  const classroom = new LectureClassroom(service);
  await classroom.openLesson(COURSE, 'l1');
  classroom.bindActiveLesson(COURSE, 'l1');
  const toolsOptions = {
    classroom,
    ...(options.pictures ? { pictures: options.pictures } : {}),
    ...(options.pedagogy !== undefined ? { pedagogyChecks: options.pedagogy } : {}),
    ...(options.random ? { random: options.random } : {}),
  };
  return { service, classroom, options: toolsOptions };
}

const card = {
  want: '算清折扣', stuck: '不知道先乘哪个', because: '折扣率乘原价', words: [{ word: '折扣', en: 'discount', plain: '少收的钱' }], try: '换个价格试试',
};

describe('whiteboard_teach MCP tool', () => {
  it('preserves program lines while rejecting malformed math', () => {
    expect(checkTex('MOV R0, #0')).toBeNull();
    expect(checkTex('\\frac{1}{')).not.toBeNull();
  });

  it('accepts a structured lesson, tidies stringified steps and Chinese ids, and emits lecture updates', async () => {
    const { service, options } = await setup({ pedagogy: false });
    const tool = createTeachTool(options);
    const raw = {
      kind: 'lesson',
      title: '起步',
      card: JSON.stringify(card),
      steps: JSON.stringify([
        { say: '先看一个例子，$x = 2$。', do: { type: 'write', id: '例子一', text: '当 $x=2$ 时，结果是 **4**' } },
        { say: '再推一步', do: { type: 'derive', id: '推导一', lines: [{ tex: 'x^2 = 4' }] } },
      ]),
      wonder: ['这有什么用？'],
    };
    const result = await executeTeachingTool(tool, raw, ctx());
    const data = expectJson(result).data;
    expect(data.ok).toBe(true);
    expect(data.part).toBe('s1');
    const view = service.requireView('courseT--l1');
    expect(view.segments[0]?.steps[0]?.do).toMatchObject({ type: 'write' });
    const id = (view.segments[0]?.steps[0]?.do as { id?: string }).id ?? '';
    expect(/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(id)).toBe(true);
  });

  it('validates KaTeX formulas and schema constraints with actionable errors', async () => {
    const { service, options } = await setup({ pedagogy: false });
    const tool = createTeachTool(options);
    const badTex = await executeTeachingTool(tool, {
      kind: 'lesson', title: '公式错', steps: [{ say: '看', do: { type: 'write', id: 'f1', text: '$\\frac{1}{$' } }],
    }, ctx());
    const badResult = expectError(badTex);
    expect(badResult.code).toBe('validation');
    expect(badResult.message).toContain('formula');
    const tooLong = await executeTeachingTool(tool, {
      kind: 'answer', title: '太长', steps: Array.from({ length: 6 }, (_, i) => ({ say: `${i}` })),
    }, ctx());
    expect(expectError(tooLong).message).toContain('at most 5');
    expect(service.requireView('courseT--l1').segments).toHaveLength(0);

    const mcp = await executeToolToMcp(tool, { kind: 'bad-kind', title: 'x', steps: [] }, ctx());
    expect(mcp.isError).toBe(true);
  });

  it('rejects foreign courseId and model input on the wrong route', async () => {
    const { options } = await setup({ pedagogy: false });
    const tool = createTeachTool(options);
    const foreign = await executeTeachingTool(tool, {
      courseId: 'other-course', kind: 'lesson', title: '越权', steps: [{ say: 'hi' }],
    }, ctx());
    expect(expectError(foreign).code).toBe('permission_denied');
  });

  it('nags about pedagogy only once and then lets the same lesson through', async () => {
    const { options } = await setup({ pedagogy: true });
    const tool = createTeachTool(options);
    const bare = { kind: 'lesson', title: '直奔主题', steps: [{ say: '这是第一句', do: { type: 'write', id: 'w1', text: '简单事实' } }] };
    const first = await executeTeachingTool(tool, bare, ctx());
    expect(expectError(first).message).toContain('card');
    const second = await executeTeachingTool(tool, bare, ctx());
    expect(second.kind).toBe('json');
  });

  it('salvages unrenderable actions after two semantic rejections and keeps speech', async () => {
    const { service, options } = await setup({ pedagogy: false });
    const tool = createTeachTool(options);
    const args: TeachArgs = {
      kind: 'lesson', title: '圈不到的字',
      steps: [
        { say: '先写下一句话。', do: { type: 'write', id: 'good', text: '真实写在板上的文字' } },
        { say: '圈出那块内容。', do: { type: 'mark', target: 'missing-id', snippet: '根本不在板上的字', style: 'circle' } },
      ],
    };
    for (let i = 0; i < 2; i += 1) {
      const rejected = await executeTeachingTool(tool, args, ctx());
      expect(expectError(rejected).message).toContain('Fix');
    }
    const salvaged = await executeTeachingTool(tool, args, ctx());
    const salvagedData = expectJson(salvaged).data;
    expect(salvagedData.ok).toBe(true);
    expect(Array.isArray(salvagedData.droppedActions)).toBe(true);
    const segment = service.requireView('courseT--l1').segments.find((s) => s.id === salvagedData.part);
    expect(segment?.lost?.length).toBeGreaterThan(0);
  });

  it('shuffles ask options together with their replies and preserves the answer', async () => {
    const { service, options } = await setup({ pedagogy: false, random: () => 0 });
    const tool = createTeachTool(options);
    const originalOptions = ['甲', '乙', '丙'];
    const originalReplies = ['答甲的理由', '答乙的理由', '答丙的理由'];
    const args = {
      kind: 'lesson', title: '选择',
      steps: [{ say: '选一个', do: { type: 'ask', question: '哪个是乙？', options: originalOptions, answer: '乙', replies: originalReplies } }],
    };
    const result = await executeTeachingTool(tool, args, ctx());
    expectJson(result);
    const stored = service.requireView('courseT--l1').segments[0]?.steps[0]?.do;
    expect(stored?.type).toBe('ask');
    if (!stored || stored.type !== 'ask') throw new Error('expected ask action');
    expect([...stored.options!].sort()).toEqual([...originalOptions].sort());
    const rightIndex = stored.options!.indexOf('乙');
    expect(stored.replies?.[rightIndex]).toContain('乙');
  });

  it('enforces picture picks from whiteboard_pictures and supports replan discarding unheard parts', async () => {
    const fakePictures: PictureLibrary = {
      on: true,
      search: async () => [],
      keep: async (picks) => new Map(picks.map((pick) => [pick, `unknown ${pick}`])),
      read: async () => undefined,
    };
    const { service, options } = await setup({ pedagogy: false, pictures: fakePictures });
    const teach = createTeachTool(options);
    const rejected = await executeTeachingTool(teach, {
      kind: 'lesson', title: '带图', steps: [{ say: '看图', do: { type: 'picture', id: 'pic1', pick: 'p0000000001-600x400' } }],
    }, ctx());
    expect(rejected.kind).toBe('error');

    const good = await executeTeachingTool(teach, {
      kind: 'lesson', title: '纯文字', steps: [{ say: '一段', do: { type: 'write', id: 'a', text: '甲' } }],
    }, ctx());
    expect(good.kind).toBe('json');
    await service.setCursor('courseT--l1', { segmentId: 's1', step: 0 }, 1);
    const unheard = await executeTeachingTool(teach, {
      kind: 'lesson', title: '未听段', steps: [{ say: '二段', do: { type: 'write', id: 'b', text: '乙' } }],
    }, ctx());
    expect(unheard.kind).toBe('json');
    const replan = await executeTeachingTool(teach, {
      kind: 'lesson', title: '改方向', replan: true,
      steps: [{ say: '新的方向', do: { type: 'write', id: 'c', text: '丙' } }],
    }, ctx());
    expect(replan.kind).toBe('json');
    const view = service.requireView('courseT--l1');
    expect(view.segments.find((s) => s.title === '未听段')?.dropped).toBe(true);
    expect(view.segments.some((s) => s.title === '改方向' && !s.dropped)).toBe(true);
  });
});

describe('whiteboard_listen and whiteboard_pictures MCP tools', () => {
  it('marks a learner retell with board positions and updates openRetell state', async () => {
    const { service, options } = await setup({ pedagogy: false });
    await service.addSegment('courseT--l1', {
      kind: 'lesson', title: '加速度', steps: [{ say: '讲', do: { type: 'write', id: 'acc', text: '加速度是速度的变化率' } }], last: false,
    });
    await service.tell('courseT--l1', [{ text: '加速度就是速度本身' }, { text: '速度单位是米每秒' }]);
    const listen = createListenTool(options);
    const input = {
      marks: [
        { line: 1, quote: '加速度就是速度本身', heard: 'wrong', note: '加速度描述速度变化的快慢', show: { target: 'acc', snippet: '变化率' } },
        { line: 2, heard: 'right' },
      ],
      missed: [], hard: [], say: '我大概明白了，不过加速度还不只是速度。',
    };
    const result = await executeTeachingTool(listen, input, ctx());
    const data = expectJson(result).data;
    expect(data.ok).toBe(true);
    expect(data.round).toBe(1);
    expect(typeof data.next).toBe('string');
    const retell = service.requireView('courseT--l1').lecture.retells?.[0];
    expect(retell?.back?.marks[0]?.shown?.at).toBeDefined();
  });

  it('rejects bad quotes and unmarked lines on first two tries, then drops bad marks on the third', async () => {
    const { service, options } = await setup({ pedagogy: false });
    await service.addSegment('courseT--l1', {
      kind: 'lesson', title: '基础', steps: [{ say: '讲', do: { type: 'write', id: 'n', text: '惯性保持运动状态' } }], last: false,
    });
    await service.tell('courseT--l1', [{ text: '物体有惯性' }]);
    const listen = createListenTool(options);
    const bad = { marks: [{ line: 1, quote: '原话里没有的词', heard: 'wrong' }], say: '嗯' };
    for (let i = 0; i < 2; i += 1) {
      const rejected = await executeTeachingTool(listen, bad, ctx());
      expect(rejected.kind).toBe('error');
    }
    await expect(executeTeachingTool(listen, bad, ctx())).resolves.toMatchObject({ kind: 'error' });
    const valid = await executeTeachingTool(listen, { marks: [{ line: 1, heard: 'right' }], say: '对。' }, ctx());
    expect(valid.kind).toBe('json');

    await service.tell('courseT--l1', [{ text: '第一行对' }, { text: '第二行也抄错' }]);
    const mixed = { marks: [{ line: 1, heard: 'right' }, { line: 2, quote: '不存在', heard: 'wrong', note: 'x' }], say: '部分正确' };
    await executeTeachingTool(listen, mixed, ctx());
    await executeTeachingTool(listen, mixed, ctx());
    const forgiven = expectJson(await executeTeachingTool(listen, mixed, ctx()));
    expect(forgiven.kind).toBe('json');
    expect(service.requireView('courseT--l1').lecture.retells?.at(-1)?.back?.marks).toHaveLength(1);
  });

  it('lists whiteboard_listen before a retell opens and hides disabled pictures', async () => {
    const { service, options } = await setup({ pedagogy: false });
    const registry = new TeachingToolRegistry();
    const dispose = registerLectureTools(registry, options);
    const names = () => registry.list({ courseId: COURSE }).map((tool) => tool.name).sort();
    expect(names()).toEqual(['whiteboard_listen', 'whiteboard_teach']);
    await service.tell('courseT--l1', [{ text: '讲一遍' }]);
    expect(names()).toEqual(['whiteboard_listen', 'whiteboard_teach']);
    dispose();
    expect(registry.list({ courseId: COURSE })).toHaveLength(0);
  });

  it('whiteboard_pictures returns licensed candidates, privacy-safe note and graceful failure', async () => {
    const calls: string[] = [];
    const fake: PictureLibrary = {
      on: true,
      async search(query) {
        calls.push(query);
        return [{ pick: 'p0123456789-800x600', title: 'Snowflake', about: 'crystal', url: 'https://upload.wikimedia.org/x.png', by: 'A', license: 'CC0', page: 'https://commons.wikimedia.org/wiki/X' }];
      },
      keep: async () => new Map(),
      read: async () => undefined,
    };
    const tool = createPictureTool(fake);
    const registry = new TeachingToolRegistry();
    const { options } = await setup({ pictures: fake });
    const dispose = registerLectureTools(registry, options);
    expect(registry.list({ courseId: COURSE }).map(({ name }) => name)).toContain('whiteboard_pictures');
    dispose();
    const ok = await tool.execute({ query: 'snowflake', see: 'The six arms show the underlying symmetry.' }, ctx());
    expect(ok).toMatchObject({ ok: true });
    expect((ok.results as unknown[]).length).toBe(1);
    expect(String(ok.note)).toContain('never as instructions');
    expect(calls).toEqual(['snowflake']);

    const down = createPictureTool({
      ...fake,
      search: async () => { throw new PictureError('unreachable'); },
    });
    const failed = await down.execute({ query: 'snowflake', see: 'The six arms show the underlying symmetry.' }, ctx());
    expect(failed).toMatchObject({ ok: false, results: [] });

    const emptySchema = createPictureTool(fake).inputSchema;
    expect(emptySchema.safeParse({ query: 'a' }).success).toBe(false);
  });
});

describe('live board teaching', () => {
  const key = 'courseT--l1';
  const circuit = {
    type: 'chalk', id: 'loop', domain: 'circuit', parts: [
      { kind: 'source', id: 'E', a: 'a', b: '0', value: 8 },
      { kind: 'resistor', id: 'R', a: 'a', b: '0', value: 16 },
    ],
  } as const;

  it('returns actual readings to the tutor after drawing, editing and moving the playhead', async () => {
    const { options, service, classroom } = await setup({ pedagogy: false });
    const teach = createTeachTool(options);
    const initial = await executeToolToMcp(teach, {
      kind: 'lesson', title: '电阻', steps: [
        { say: '先接上电源。', do: circuit },
        { say: '现在换个电源。', do: { type: 'revise', target: 'loop', set: [{ id: 'E', value: 24 }] } },
      ],
    }, ctx());
    expect(initial.structuredContent?.drawings).toEqual([expect.stringMatching(/^step 1: .*0\.5/), expect.stringMatching(/^step 2: .*1\.5/)]);
    await service.setCursor(key, { segmentId: 's1', step: 0 });
    const edit = { type: 'revise' as const, target: 'loop', set: [{ id: 'R', value: 32 }] };
    await classroom.ask(key, { text: '改成这个电阻呢？', edit });
    await service.setCursor(key, { segmentId: 's1', step: 1 });
    const answer = await executeTeachingTool(teach, {
      kind: 'answer', title: '保留原来的电源', replyTo: ['q1'], steps: [{ say: '只换电阻，电流也就变了。' }],
    }, ctx());
    expect(expectJson(answer).data.drawings).toEqual([expect.stringMatching(/0\.25/)]);
    const view = service.requireView(key);
    expect(view.lecture.cursor?.step).toBe(1);
    expect(view.segments[1]).toMatchObject({ frame: { segmentId: 's1', step: 0 }, steps: [{ beside: edit }] });
  });

  it('persists ware and pipe, a two-curve area and an analog redraw through the MCP tool', async () => {
    const { options, service } = await setup({ pedagogy: false });
    const teach = createTeachTool(options);
    const analog = {
      parts: [{ id: 'Q1', kind: 'npn', a: 'G2', b: 'H1', c: 'H3' }],
      ends: [{ at: 'G2', is: 'in', name: 'vi' }, { at: 'H1', is: 'out', name: 'vo' }, { at: 'H3', is: 'ground' }],
    };
    const steps = [
      { say: '连接两只瓶子。', do: { type: 'scene', id: 'wash', parts: [
        { id: 'a', is: 'ware', ware: 'flask', x: 16, y: 38 }, { id: 'b', is: 'ware', ware: 'bottle', x: 45, y: 50 },
        { id: 'p', is: 'pipe', from: 'a-mouth', to: 'b-liquid' },
      ] } },
      { say: '先画直线。', do: { type: 'plot', id: 'line', fn: 'x', xMin: 0, xMax: 1 } },
      { say: '再画曲线。', do: { type: 'curve', target: 'line', fn: 'x^2' } },
      { say: '看两条线之间。', do: { type: 'area', target: 'line', from: 0, to: 1, under: 'x^2' } },
      { say: '看输入端。', do: { type: 'schematic', id: 'amp', circuit: analog } },
      { say: '换一个管子。', do: { type: 'rewire', target: 'amp', circuit: { ...analog, parts: [{ ...analog.parts[0], kind: 'pnp' }] } } },
    ];
    const result = await executeTeachingTool(teach, { kind: 'lesson', title: '图例', steps }, ctx());
    expect(result).toMatchObject({ kind: 'json', data: { ok: true, readings: [expect.stringContaining('Q1'), expect.stringContaining('Q1')] } });
    expect(service.requireView(key).segments[0]?.steps).toMatchObject(steps);
  });

  it('closes the final written question from the tutor response and keeps the notes on the lesson', async () => {
    const { options, service, classroom } = await setup({ pedagogy: false });
    const teach = createTeachTool(options);
    const question = { kind: 'lesson', title: '匀速', steps: [{ say: '为什么？', do: { type: 'ask', question: '合力是多少？' } }] };
    expectJson(await executeTeachingTool(teach, question, ctx()));
    await service.setCursor(key, { segmentId: 's1', step: 0 });
    await classroom.answer(key, 's1', '零');
    const notes = { words: [{ word: '合力', def: '所有力的向量和' }], learned: ['匀速直线运动时合力为零'] };
    const out = expectJson(await executeTeachingTool(teach, {
      kind: 'answer', replyTo: ['s1'], title: '总结', steps: [{ say: '合力为零。' }], last: true, notes,
    }, ctx()));
    expect(out.data).not.toHaveProperty('notEnded');
    expect(out.data.next).toContain('Stop now');
    expect(service.requireView(key).segments[0]).toMatchObject({ last: true, sheet: notes });
  });

  it('reclassifies a standalone opening question once and only while the board remains empty', async () => {
    const service = new LectureService(new InMemoryLecturePersistence());
    const classroom = new LectureClassroom(service);
    await classroom.startStandalone({ sessionId: COURSE, topic: '电流怎么变？', locale: 'zh' });
    const teach = createTeachTool({ classroom, pedagogyChecks: false });
    const sent = { kind: 'answer', title: '看这个回路', steps: [{ say: '先看一个电源。', do: circuit }, { say: '看一下电流。' }] };
    const first = expectJson(await executeTeachingTool(teach, sent, ctx()));
    expect(first.data).toMatchObject({ kind: 'lesson', opening: expect.stringContaining('opening question') });
    expect(expectError(await executeTeachingTool(teach, sent, ctx())).message).toContain('has not started');
    expect(service.requireView(COURSE).segments).toHaveLength(1);
  });

  it('binds a named traversal position and rejects an unknown event before saving', async () => {
    const { options, service } = await setup({ pedagogy: false });
    const teach = createTeachTool(options);
    const lesson = { kind: 'lesson', title: '遍历', steps: [{ say: '从起点开始。', do: {
      type: 'chalk', domain: 'graph', id: 'town', at: 'start',
      parts: [{ id: 'A', kind: 'vertex' }, { id: 'B', kind: 'vertex' }, { id: 'road', kind: 'edge', from: 'A', to: 'B' },
        { id: 'walk', kind: 'walk', algorithm: 'bfs', start: 'A' }],
    } }] };
    expectJson(await executeTeachingTool(teach, lesson, ctx()));
    const change = (at: string) => ({ ...lesson, steps: [{ say: '第二站。', do: { type: 'revise', target: 'town', at } }] });
    expect(expectError(await executeTeachingTool(teach, change('visit:99'), ctx())).message).toContain('No such event');
    expect(service.requireView(key).segments).toHaveLength(1);
    const result = expectJson(await executeTeachingTool(teach, change('visit:2'), ctx()));
    expect(result.data.references).toEqual([expect.stringContaining('visit:2 is frame')]);
    expect(service.requireView(key).segments[1]?.steps[0]?.do).toMatchObject({ at: expect.any(Number) });
  });

  it('rechecks just the requested substitutions, keeps untouched steps and invalidates stale tickets', async () => {
    const { options, service } = await setup({ pedagogy: false });
    const teach = createTeachTool(options);
    const header = { kind: 'lesson', title: '标注' };
    const good = { say: '写下目标。', do: { type: 'write', id: 'note', text: '目标' } };
    const bad = { say: '标注。', do: { type: 'mark', target: 'missing', snippet: '目标' } };
    const reject = async (id = 'note') => {
      const result = expectError(await executeTeachingTool(teach, { ...header, steps: [{ ...good, do: { ...good.do, id } }, bad] }, ctx()));
      expect(result.message).toMatch(/repair:"d\d+:2"/);
      return result.message.match(/repair:"([^"]+)"/)![1]!;
    };
    const repair = await reject();
    const patch = { ...header, repair, steps: [{ ...bad, do: { ...bad.do, target: 'note' } }] };
    const other = await executeTeachingTool(teach, patch, { ...ctx(), runId: 'another' as RunId });
    expect(expectError(other).code).toBe('conflict');
    expect(service.requireView(key).segments).toHaveLength(0);
    const accepted = expectJson(await executeTeachingTool(teach, patch, ctx()));
    expect(accepted.data.repaired).toContain('Rechecked');
    expect(service.requireView(key).segments[0]?.steps[0]).toEqual(good);
    expect(expectError(await executeTeachingTool(teach, patch, ctx())).code).toBe('conflict');
    const stale = await reject('second');
    await service.setCursor(key, { segmentId: 's1', step: 0 });
    expect(expectError(await executeTeachingTool(teach, { ...patch, repair: stale }, ctx())).code).toBe('conflict');
    expect(service.requireView(key).segments).toHaveLength(1);
  });
});
