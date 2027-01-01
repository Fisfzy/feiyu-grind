import { Component } from 'obsidian';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type Figure,FIGURE_TYPES } from '@/core/model/course/figure';
import { FigureSchema } from '@/core/model/course/schema';
import { domains } from '@/core/model/lecture/chalk/names';
import { planQuestion } from '@/core/model/lecture/chalk/prepare';
import type { Chalk, ChalkDomain } from '@/core/model/lecture/chalk/types';
import { activeRootCount, settle } from '@/labs/runtime';
import { renderers } from '@/views/board/chalk/registry';
import { mountChalkBoard } from '@/views/board/mount';
import { renderQuestionFigure } from '@/views/course/QuestionFigure';
import { createI18n } from '@/views/shared/i18n';

const questions = {
  graph: '有向图 V={北,东,西,南,中}，E={(北,西),(北,东),(西,南),(东,南)}，从北做 BFS。',
  math: '函数 y=kx+1，k=3 和 y=-2x+4 的交点',
  circuit: '12 V 电源，8 Ω 和 4 Ω 先串联，再改成并联，干路电流怎样变化？',
  motion: '物体受力，向东 4 N，向北 3 N，求合力。',
  signal: 'D触发器 D=0111 CLK=0011，n=3 时的输出',
  matter: '氢气和氧气生成水怎么配平？',
  solid: '立体几何的截面怎么理解',
  flow: '生产线 A→B→C，工时 2、5、1 秒，4 件同时到，瓶颈在哪里？',
  quantum: 'E0=0 eV, E1=30 meV, E2=0.05 eV，温度为400K',
  linkage: 'A轮18齿，B轮42齿，A顺时针120转/分钟，B转得多快？',
  algebra: '线性方程组 0x+2y=4，3x+y=5',
  phasor: '交流电源 100 V，ω=100 rad/s，L=400 mH，C=250 μF 串联',
  exchange: '一共 100 人，初始甲有 60 人，每期甲到乙 10%，乙到甲 20%。2 期后？',
  chance: '掷两颗公平骰子，已知和为8，至少有一颗是5的概率是多少？',
  wave: '两支音叉一个是440Hz，另一个是442Hz，为什么出现拍频？',
  rig: '简支梁长 6 m，距左端 2 m 处有向下的 90 N 集中力，两端反力各是多少？',
  incline:
    '质量200克的滑块以8m/s沿倾角37°的斜面向上滑，sin37°=3/5，cos37°=4/5，静、动摩擦因数分别为0.5和0.25，g取10N/kg。',
  catalyst: '同温下 M ⇌ N，kf=0.23 s⁻¹，kr=0.11 s⁻¹，初始 N 占 32%，催化剂把两个方向同时加快 5 倍。7 秒后 N 占多少？',
  sightline: '从正上方看 3 米深的池底，水的折射率为 4/3，视深是多少？',
  linear: '把 7,8,7 依次入队，再出队两次',
  linked: '6 V 电源接 12 Ω 电阻，通电 8 秒，产生多少热量？',
} satisfies Record<Exclude<ChalkDomain, 'kit'>, string>;

function figureFor(domain: ChalkDomain): Chalk {
  if (String(domain) === 'kit') return {
    type: 'chalk', id: 'sample', domain,
    parts: [{ id: 'b', kind: 'box', x: 0, y: 0, text: 'Example' }, { id: 'value', kind: 'read', is: 42, text: 'x' }],
  };
  const plan = planQuestion({ text: questions[domain as keyof typeof questions], id: 'sample', zh: true, context: '' });
  const action = plan.steps[0]?.do;
  if (action?.type !== 'chalk' || action.domain !== domain) throw Error('No valid example for ' + domain);
  return action;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('native chalk boards', () => {
  it('has a renderer for each declared engine', () => {
    expect(Object.keys(renderers).sort()).toEqual([...new Set([...domains, 'kit'])].sort());
  });
  it.each(domains)('renders and edits %s, removing listeners and observers on teardown', async (domain) => {
    const action = figureFor(domain);
    const item = { kind: 'chalk' as const, beat: 0, at: 's1:0', action, moves: [] };
    const host = document.createElement('div');
    const roots = activeRootCount();
    const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
    const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener');
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
    const destroy = mountChalkBoard(host, { item, locale: 'zh', width: 440 });
    try {
      await settle();
      expect(host.querySelector('[data-domain="' + domain + '"] .dt2-chalk-paper')?.childElementCount).toBeGreaterThan(
        0,
      );
      expect(host.querySelector('[role="alert"]')).toBeNull();
      expect(activeRootCount()).toBe(roots + 1);
      host.querySelector<HTMLButtonElement>('[data-chalk-explore]')!.click();
      await settle();
      expect(host.querySelector('[data-mode="explore"]')).not.toBeNull();
    } finally {
      destroy();
    }
    expect(host.childNodes).toHaveLength(0);
    expect(activeRootCount()).toBe(roots);
    expect(disconnect).toHaveBeenCalled();
    const attached = add.mock.calls.flatMap(([name, fn], index) => {
      const el = add.mock.contexts[index];
      return el instanceof Element &&
        !remove.mock.calls.some(
          ([type, handler], i) => remove.mock.contexts[i] === el && name === type && handler === fn,
        )
        ? [name]
        : [];
    });
    expect(attached).toEqual([]);
  });

  it.each(domains)('validates %s in quizzes, hides results before reveal and unloads', async (domain) => {
    const figure = FigureSchema.parse(figureFor(domain));
    const root = document.createElement('div');
    const roots = activeRootCount();
    for (const answered of [false, true]) {
      const owner = new Component();
      owner.load();
      try {
        const host = renderQuestionFigure(root, { figure }, answered, owner, createI18n('en'), 'en')!;
        await settle();
        expect(host.querySelector('[data-domain="' + domain + '"]')?.getAttribute('data-mode')).toBe(
          answered ? 'lesson' : 'question',
        );
        expect(host.querySelector('.dt2-chalk-paper')?.childElementCount).toBeGreaterThan(0);
        expect(Boolean(host.querySelector('[data-chalk-explore]'))).toBe(answered);
        expect(host.querySelector('[role="alert"]')).toBeNull();
      } finally {
        owner.unload();
      }
      expect(root.childNodes).toHaveLength(0);
      expect(activeRootCount()).toBe(roots);
    }
  });

  it('supports the other eight still figures and rejects board updates as quiz figures', () => {
    const figures: Figure[] = [
      { type: 'scene', id: 's', parts: [{ id: 'a', is: 'box', x: 30, y: 30, text: 'A' }] },
      { type: 'plot', id: 'p', fn: 'x^2', xMin: -2, xMax: 2 },
      { type: 'diagram', id: 'd', nodes: [{ id: 'n', label: 'Node', row: 0, col: 0 }], edges: [] },
      { type: 'plane', id: 'v', vectors: [{ name: 'u', x: 1, y: 2 }] },
      { type: 'table', id: 't', rows: [['Column'], ['1']] },
      {
        type: 'bars',
        id: 'b',
        items: [
          { label: 'A', value: 1 },
          { label: 'B', value: 2 },
        ],
      },
      { type: 'ray', id: 'r', from: 'air', to: 'water', angle: 40 },
      { type: 'molecule', id: 'm', formula: 'H2O', show: ['angle'] },
    ];
    expect(figures.map((f) => f.type)).toEqual(FIGURE_TYPES.slice(1));
    expect(FigureSchema.safeParse({ type: 'revise', target: 'x' }).success).toBe(false);
    for (const figure of figures) {
      const root = document.createElement('div');
      const owner = new Component();
      owner.load();
      try {
        const host = renderQuestionFigure(root, { figure }, false, owner, createI18n('en'), 'en')!;
        expect(host.querySelector('.dt2-still')?.childElementCount).toBeGreaterThan(0);
      } finally {
        owner.unload();
      }
      expect(root.childNodes).toHaveLength(0);
      expect(activeRootCount()).toBe(0);
    }
  });
});
