import { describe, expect, it } from 'vitest';

import { resolveEdits } from '@/core/lecture/board-references';
import { boardHint, LIVE_BOARD, liveFacts } from '@/core/lecture/live-board';
import { mendAction } from '@/core/lecture/mend';
import { bindCue, type Cues, takeCues } from '@/core/lecture/semantic-position';
import { unpackDraft } from '@/core/lecture/unpack';
import { clockText } from '@/core/model/lecture/chalk/moment';
import { engines } from '@/core/model/lecture/chalk/registry';
import { inspect } from '@/core/model/lecture/chalk/state';
import { TeachArgsSchema } from '@/core/model/lecture/schema';
import type { Chalk, Step } from '@/core/model/lecture/types';
import type { LectureView, Segment } from '@/core/model/lecture/types';

const ask = {
  kind: 'ask',
  id: 'quiz',
  question: 'P 点的合电场朝哪边？',
  options: ['朝右', '朝左'],
  answer: '朝左',
  replies: ['近的 M 在左。', '朝左。', '两支相反，合场大小为 337.5 N/C。'],
};
const plane = {
  kind: 'plane',
  id: 'axis',
  label: '1 格 = 10 cm',
  vectors: [
    { name: 'M', as: 'point', x: -1, y: 0, label: 'M：−2 nC' },
    { name: 'N', as: 'point', x: 5, y: 0, label: 'N：−2 nC' },
    { name: 'P', as: 'point', x: 1, y: 0, label: 'P' },
  ],
};
const term = { kind: 'term', id: 'strength', word: '电场强度', def: '场强大小 E = kQ/r²。', tex: 'E=\\dfrac{kQ}{r^{2}}' };
const note = { kind: 'write', id: 'rule', text: '沿两点连线。' };
const add = (say: string, part: unknown) => ({ say, do: { type: 'revise', target: 'setup', add: [part] } });
describe('Whole board actions misplaced in a chalk envelope', () => {
  it('leaves a true flat construction intact and rejects mixed, unknown or side-effect-bearing actions', () => {
    const graph = {
      kind: 'plane',
      id: 'grid',
      vectors: [
        { name: 'A', as: 'point', x: 3, y: 1 },
        { name: 'B', as: 'point', x: 0, y: -4 },
      ],
    };
    const plain = {
      kind: 'lesson',
      title: '方向',
      steps: [{ say: '看这两个点。', do: { type: 'chalk', id: 'setup', domain: 'math', parts: [graph] } }, add('沿连线。', note)],
    };
    expect(TeachArgsSchema.parse(unpackDraft(plain)).steps.map((s) => s.do?.type)).toEqual(['plane', 'write']);
    const flat = {
      ...plain,
      steps: [
        { say: '术语。', do: { type: 'chalk', id: 'top', domain: 'math', parts: [term] } },
        { say: '提问。', do: { type: 'revise', target: 'top', add: [ask] } },
      ],
    };
    expect(TeachArgsSchema.parse(unpackDraft(flat)).steps.map((s) => s.do?.type)).toEqual(['term', 'ask']);
    for (const part of [
      { kind: 'point', id: 'u', x: 7, y: -3 },
      { ...plane, unexpected: true },
      { kind: 'picture', id: 'img', pick: 'elsewhere' },
    ]) {
      const q = { ...plain, steps: [{ say: '其他。', do: { type: 'chalk', id: 'a', domain: 'math', parts: [part] } }] };
      expect(unpackDraft(q)).toBe(q);
    }
    for (const op of [
      { ...add('多个', note).do, add: [note, term] },
      { ...add('矛盾', note).do, set: [{ id: 'P', x: 1 }] },
      { ...add('不明', note).do, target: 'other' },
      { ...add('多字段', note).do, add: [{ ...note, code: 'unused' }] },
    ]) {
      const q = { ...plain, steps: [plain.steps[0], { say: '不确定。', do: op }] };
      expect(unpackDraft(q)).toBe(q);
    }
  });
});

it('edits exact visible parts, never an invented target, a reserved ID, or the first of two matches', () => {
  const g: Chalk = {
    type: 'chalk',
    domain: 'graph',
    id: 'town',
    parts: [
      { kind: 'vertex', id: 'N' },
      { kind: 'vertex', id: 'S' },
      { kind: 'edge', id: 'road', from: 'N', to: 'S', weight: 7 },
    ],
  };
  const steps: Step[] = [{ say: '路程缩短。', do: { type: 'revise', target: 'road', set: [{ id: 'road', kind: 'edge', weight: 5 }] } }];
  const run = (boards: Chalk[], ids: string[] = []) => resolveEdits(steps, new Map(boards.map((a) => [a.id, a])), new Set(ids));
  expect(run([g]).steps[0]?.do).toEqual({ type: 'revise', target: 'town', set: [{ id: 'road', weight: 5 }] });
  expect(run([g, { ...g, id: 'other' }]).details).toEqual([]);
  expect(run([g], ['road']).details).toEqual([]);
  expect(run([]).details).toEqual([]);
  expect(steps[0]?.do).toMatchObject({ target: 'road', set: [{ kind: 'edge' }] });
  expect(g.parts[2]?.weight).toBe(7);
  expect(mendAction({ type: 'revise', id: 'town', set: { road: { weight: 3.75 } } })).toEqual({
    type: 'revise',
    target: 'town',
    set: [{ id: 'road', weight: 3.75 }],
  });
  expect(mendAction({ type: 'chalk', id: 'g', domain: 'graph', parts: [{ type: 'vertex', id: '000' }] })).toMatchObject({
    parts: [{ kind: 'vertex', id: '000' }],
  });
});

const graph: Step = {
  say: '举个例子，三个站。',
  do: {
    type: 'chalk',
    id: 'g',
    domain: 'graph',
    example: true,
    at: 0,
    parts: [
      { id: 'A', kind: 'vertex' },
      { id: 'B', kind: 'vertex' },
      { id: 'C', kind: 'vertex' },
      { id: 'ab', kind: 'edge', from: 'A', to: 'B' },
      { id: 'bc', kind: 'edge', from: 'B', to: 'C' },
      { id: 'w', kind: 'walk', algorithm: 'bfs', start: 'A' },
    ],
  },
};
const part = (steps: Step[]): Segment => ({
  v: 1,
  sessionId: 's',
  id: 's1',
  seq: 1,
  kind: 'lesson',
  title: '图',
  steps,
  createdAt: '',
});
const view = (steps: Step[], more: object = {}): LectureView => ({
  lecture: {
    v: 1,
    sessionId: 's',
    topic: '图的遍历',
    locale: 'zh',
    createdAt: '',
    cursor: { segmentId: 's1', step: steps.length - 1 },
    ...more,
  },
  segments: [part(steps)],
});

describe('现场造图的说明', () => {
  it('每一种图的写法都在，每节课都一样，不看课名', () => {
    for (const { domain, guide } of engines) expect(LIVE_BOARD).toContain(`### ${domain}\n${guide}`);
  });
  it('报出眼前那块板的名字和改它的动作，讲课内容多了也找得到', () => {
    const scope = { title: '图的遍历' };
    expect(boardHint(view([graph, { say: '先记一句。', do: { type: 'write', id: 'n', text: '先进先出' } }]), scope)).toMatch(
      /"g".*revise/,
    );
    expect(boardHint(view([graph, { say: '这张画错了。', do: { type: 'cross', target: 'g' } }]), scope)).not.toContain('"g"');
  });
  it('没有图的时候只提一下可能用得上的，不替导师决定', () => {
    expect(boardHint(undefined, { title: '图的广度优先遍历' })).toMatch(/graph/);
    expect(boardHint(undefined, { title: '写作里的比喻' })).toBe('');
  });
  it('每改一步，图上算出来的数都回给导师', () => {
    const steps: Step[] = [graph, { say: '走到第三个站。', do: { type: 'revise', target: 'g', at: 4 } }];
    const facts = liveFacts(steps, new Map());
    expect(facts).toHaveLength(2);
    expect(facts[1]).toMatch(/^step 2: .*A/);
  });
});

describe('说到第几秒，图就停在第几秒', () => {
  const cart = {
    type: 'chalk' as const,
    id: 'c',
    domain: 'motion' as const,
    track: true,
    at: 0,
    parts: [
      { id: 'cart', kind: 'body', shape: 'block', m: 2.4, speed: 0 },
      { id: 'pull', kind: 'force', on: 'cart', fx: 6, fy: 0, start: 0, end: 4 },
      { id: 'clk', kind: 'clock', duration: 7, read: 'vx' },
    ],
  };
  const bind = (at: number | string) => {
    const cues: Cues = new Map(),
      action = { type: 'revise' as const, target: 'c', at };
    takeCues({ steps: [{ say: '', do: action }] }, cues);
    return bindCue({ ...action, at: 0 }, new Map([['c', cart]]), cues.get(0)!, '');
  };
  it.each([
    [4, (4 / 7) * 120],
    ['4 s', (4 / 7) * 120],
    [7, 120],
    [60, 120],
    [0, 0],
  ])('at: %s', (at, frame) => {
    expect(bind(at)).toBeCloseTo(frame as number);
  });
  it('停在两帧中间也算得出来，进度条写秒', () => {
    const now = inspect({ ...cart, at: (4 / 7) * 120 });
    expect(now.ok && now.study.prediction?.value).toBeCloseTo(10);
    expect(clockText(inspectScene(cart), (4 / 7) * 120, 120)).toBe('4 / 7 s');
  });
  const inspectScene = (scene: typeof cart) => {
    const r = inspect(scene);
    if (!r.ok) throw new Error(r.issues.join());
    return r.resolved;
  };
});
