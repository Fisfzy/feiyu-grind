import { Component as MockComponent } from '@test/obsidian/mock';
import type { Component } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';

import * as circuits from '@/circuit/board';
import {branchCircuit} from '@/circuit/fixtures';
import { orderBeats } from '@/core/model/lecture/order';
import type { Action, Picture, Segment } from '@/core/model/lecture/types';
import { activeRootCount } from '@/labs/runtime';
import { mountGuarded } from '@/views/board/guard';
import { registerBoardMessages } from '@/views/board/i18n';
import type { LabLocalState, RenderContext } from '@/views/board/render';
import { renderGroup, renderInlineMath, renderItem } from '@/views/board/render';
import { earlierOf } from '@/views/board/views/earlier';
import { createI18n } from '@/views/shared/i18n';
import { foldBoard } from '@/whiteboard/fold';

function segmentWith(actions: (Action | undefined)[]): Segment {
  return {
    v: 1, id: 's1', sessionId: 'renderTest', seq: 1, kind: 'lesson', title: '综合板书', createdAt: '2026-01-01T00:00:00.000Z',
    steps: actions.map((doAction, index) => ({ say: `第 ${index + 1} 句讲解。`, ...(doAction ? { do: doAction } : {}) })),
    wonder: ['这和日常有什么关系？'],
  };
}

function makeContext(owner: Component, overrides: Partial<RenderContext> = {}): RenderContext {
  const i18n = createI18n('zh');
  registerBoardMessages(i18n);
  return {
    owner,
    t: (key, params) => i18n.t(key, params),
    locale: 'zh',
    activeBeat: 100,
    progressOf: () => 1,
    elapsedMsOf: () => Infinity,
    durationMsOf: () => 1000,
    onAnswer: vi.fn(),
    onWonder: vi.fn(),
    onReplayPart: vi.fn(),
    onCorrect: vi.fn(),
    onRedraw: vi.fn(),
    onPointMove: vi.fn(),
    getPicture: () => undefined,
    requestPicture: vi.fn(),
    labStore: new Map<string, LabLocalState>(),
    onFrame: () => () => undefined,
    ...overrides,
  };
}

describe('native board renderers', () => {
  it('removes the old indent before remeasuring the circled phrase in a narrow column', () => {
    const owner = new MockComponent();
    owner.load();
    const host = document.createElement('div');
    const disconnect = vi.fn();
    let measure!: () => void;
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { measure = callback; }
      observe() {}
      disconnect = disconnect;
    });
    try {
      const segment = segmentWith([
        { type: 'write', id: 'w', text: '速度和加速度' },
        { type: 'mark', target: 'w', snippet: '加速度', style: 'circle', note: '变化快慢' },
      ]);
      const group = foldBoard(orderBeats([segment], new Map(), new Set()))[0]!;
      renderGroup(host, group, segment, makeContext(owner as unknown as Component));
      const aside = host.querySelector<HTMLElement>('.dt2-wb-aside')!;
      const label = aside.querySelector('span')!;
      const marked = host.querySelector<HTMLElement>('.dsh-grind-wb-mark-circle')!;
      let width = 400;
      aside.getBoundingClientRect = () => new DOMRect(20, 50, width, 30);
      marked.getBoundingClientRect = () => new DOMRect(210, 20, 10, 30);
      const indent = () => aside.style.getPropertyValue('--dsh-aside-indent');
      label.getBoundingClientRect = () => new DOMRect(20, 50, indent() === '0px' ? 90 : 10, 30);
      measure();
      expect(indent()).toBe('190px');
      width = 125;
      measure();
      expect(indent()).toBe('31px');
      width = 75;
      measure();
      expect(indent()).toBe('0px');
    } finally {
      owner.unload();
      vi.unstubAllGlobals();
    }
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('renders inline and paired dollars once and leaves code literal', () => {
    const host = document.createElement('div');
    renderInlineMath(host, '**Read** $x^2$ and $$y^3$$ with `$raw$`');
    expect(host.querySelectorAll('math')).toHaveLength(2);
    expect(host.querySelector('.katex-html')).toBeNull();
    expect(host.querySelector('b')?.textContent).toBe('Read');
    expect(host.querySelector('code')?.textContent).toBe('$raw$');
  });

  it('mounts every derivation row and code unit before the first progressive frame', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    const segment = segmentWith([
      { type: 'derive', id: 'd', lines: [{ tex: 'a=b' }, { tex: 'b=c' }, { tex: 'c=d' }] },
      { type: 'write', id: 'w', text: '```\nif (x) {\n  f();\n}\n```' },
    ]);
    const group = foldBoard(orderBeats([segment], new Map(), new Set()))[0]!;
    renderGroup(host, group, segment, makeContext(owner, { progressOf: () => 0.25 }));
    const rows = host.querySelectorAll<HTMLElement>('[data-kind="derive"] [data-u]');
    expect([...rows].map(row => row.style.display)).toEqual(['', 'none', 'none']);
    expect(rows[2]!.querySelector('math')).not.toBeNull();
    const units = host.querySelectorAll('.kind-code [data-u]');
    expect(units.length).toBeGreaterThan(2);
    expect(units[0]!.classList.contains('dsh-grind-wb-unit-hidden')).toBe(false);
    expect(units[units.length - 1]!.classList.contains('dsh-grind-wb-unit-hidden')).toBe(true);
    expect([...units].map(el => el.textContent).join('')).toContain('  f();');
    owner.unload();
  });

  it('reveals card highlights and notes only when their mark lands', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    const segment = segmentWith([
      { type: 'term', id: 'term', word: '力', def: '物体间的作用' },
      { type: 'mark', target: 'term', snippet: '作用', style: 'highlight', note: '相互作用' },
    ]);
    const group = foldBoard(orderBeats([segment], new Map(), new Set()))[0]!;
    let progress = 0;
    const frames = new Set<() => void>();
    renderGroup(host, group, segment, makeContext(owner, {
      activeBeat: 1, progressOf: () => progress, elapsedMsOf: () => progress * 500,
      onFrame: fn => { frames.add(fn); return () => frames.delete(fn); },
    }));
    expect(host.querySelector('.dsh-grind-wb-mark-highlight')).toBeNull();
    progress = 0.2;
    frames.forEach(fn => fn());
    expect(host.querySelector('.dsh-grind-wb-mark-highlight')?.textContent).toContain('作用');
    expect(host.querySelector('.dsh-grind-wb-note')?.textContent).toBe('相互作用');
    owner.unload();
    expect(frames.size).toBe(0);
  });

  it('renders formulas, cards, diagrams, plots, planes, tables and timelines with native DOM and SVG', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const actions: Action[] = [
      { type: 'write', id: 'w1', text: '# 标题\n- **重点** $a^2 + b^2 = c^2$\n```\ncode line\n```', style: 'key' },
      { type: 'derive', id: 'd1', lines: [{ tex: '2x + 2 = 6', why: '原式' }, { tex: 'x = 2', why: '两边减 2' }] },
      { type: 'term', id: 'term1', word: '导数', en: 'derivative', def: '函数在某点的瞬时变化率', tex: '\\frac{dy}{dx}' },
      { type: 'brace', id: 'br1', title: '分类', items: [{ label: '一类', note: '说明' }, { label: '二类' }] },
      { type: 'versus', id: 'vs1', left: { title: '左', points: ['甲'] }, right: { title: '右', points: ['乙'] } },
      { type: 'diagram', id: 'dg1', nodes: [{ id: 'n1', label: '起点', row: 0, col: 0 }, { id: 'n2', label: '终点', row: 0, col: 1 }], edges: [{ from: 'n1', to: 'n2', label: '箭头' }] },
      { type: 'send', target: 'dg1', from: 'n1', to: 'n2', label: '信号' },
      { type: 'set', target: 'dg1', node: 'n1', value: '42' },
      { type: 'plot', id: 'pl1', fn: 'x^2 - 1', xMin: -2, xMax: 2, xLabel: 'x (m)', yLabel: 'y (m)' },
      { type: 'curve', target: 'pl1', fn: 'x', label: '参考线' },
      { type: 'area', target: 'pl1', from: 0, to: 2 },
      { type: 'point', target: 'pl1', x: 1, tangent: true, name: 'pt1', label: '切点' },
      { type: 'plane', id: 'pln', vectors: [{ name: 'u', x: 2, y: 1 }, { name: 'v', combo: [{ of: 'u', by: 2 }] }], square: true },
      { type: 'transform', target: 'pln', matrix: [1, 1, 0, 1] },
      { type: 'table', id: 'tb1', rows: [['名称', '数量'], ['苹果', '2'], ['梨', '3']] },
      { type: 'fill', target: 'tb1', row: 1, col: 2, values: ['5'] },
      { type: 'light', target: 'tb1', row: 1, col: 2 },
      { type: 'bars', id: 'bar1', items: [{ label: '甲', value: 4 }, { label: '乙', value: 8 }], unit: '个' },
      { type: 'timeline', id: 'tl1', events: [{ when: '1900', what: '发现' }, { when: '1950', what: '应用' }] },
    ];
    const segment = segmentWith(actions);
    const beats = orderBeats([segment], new Map(), new Set());
    const groups = foldBoard(beats);
    const ctx = makeContext(owner);
    renderGroup(host, groups[0]!, segment, ctx);

    expect(host.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(4);
    expect(host.querySelector('.dsh-grind-wb-brace-svg')).not.toBeNull();
    expect(host.querySelectorAll('.dt2-wb-bars .dt2-wb-bar-track')).toHaveLength(2);
    expect(host.querySelector('.katex-html')).toBeNull();
    expect(host.querySelector('.dsh-grind-wb-curve')?.getAttribute('d')).toContain('M');
    expect(host.querySelectorAll('.dt2-wb-table tr').length).toBe(3);
    expect(host.querySelector('.dt2-wb-table td[data-lit]')?.textContent).toBe('5');
    expect(host.querySelectorAll('text').length).toBeGreaterThan(10);
    const wonder = host.querySelector<HTMLButtonElement>('.dsh-grind-wb-wonder-btn');
    wonder?.click();
    expect(ctx.onWonder).toHaveBeenCalled();
    owner.unload();
  });

  it('renders live models, scenes, ask cards, documents and experiment ports with real callbacks', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const experimentCleanup = vi.fn();
    const renderExperiment = vi.fn(() => experimentCleanup);
    const renderDocument = vi.fn();
    const picture: Picture = {
      title: 'Snow', by: 'Jane', license: 'CC0', page: 'https://commons.wikimedia.org/wiki/Snow', src: 'data:image/png;base64,iVBORw0KGgo=',
    };
    const actions: Action[] = [
      { type: 'molecule', id: 'mol1', formula: 'H2O', show: ['angle', 'pairs', 'charge'] },
      { type: 'circuit', id: 'c1', wiring: 'series', volts: 12, ohms: [4, 6] },
      { type: 'ray', id: 'r1', from: 'air', to: 'water', angle: 40 },
      { type: 'scene', id: 'sc1', parts: [
        { id: 'person1', is: 'box', x: 20, y: 30, text: '甲', note: '买方' },
        { id: 'shop', is: 'box', x: 75, y: 30, text: '店铺' },
        { id: 'l1', is: 'line', from: 'person1', to: 'shop', arrow: true, text: '付钱' },
        { id: 'tri', is: 'shape', x: 50, y: 55, r: 6, sides: 3 },
      ] },
      { type: 'scene', id: 'solidScene', parts: [{ id: 'body', is: 'solid', solid: 'cuboid', x: 50, y: 30, r: 18 }] },
      { type: 'picture', id: 'pic1', pick: 'p1234567890-960x640', label: '雪花照片' },
      { type: 'page', id: 'pg1', book: 'b01', page: 3, label: '课本第3页' },
      { type: 'physics', id: 'lab1', model: 'pendulum' },
      { type: 'ask', question: '哪个力改变运动状态？', options: ['合力', '惯性'], answer: '合力', replies: ['对，合力改变运动状态。', '惯性不是力。', '答案是合力。'] },
    ];
    const validActions = actions;
    const segment = segmentWith(validActions);
    const groups = foldBoard(orderBeats([segment], new Map(), new Set()));
    const onAnswer = vi.fn();
    const ctx = makeContext(owner, {
      renderDocument, onAnswer,
      getPicture: (pick) => pick === 'p1234567890-960x640' ? picture : undefined,
    });
    renderGroup(host, groups[0]!, segment, ctx);

    expect(host.querySelector('img.dsh-grind-wb-pic')?.getAttribute('src')).toBe(picture.src);
    expect(host.querySelector('[data-kind="molecule"] .dt2-wb-atom')).not.toBeNull();
    expect(host.querySelector('[data-kind="ray"] .dt2-wb-beam')).not.toBeNull();
    const bulbs = host.querySelector('[data-kind="circuit"]')!;
    expect(bulbs.querySelectorAll('svg')).toHaveLength(1);
    const power = bulbs.querySelector<HTMLButtonElement>('[data-bulb-action="switch"]')!;
    power.click();
    expect(bulbs.querySelector('[data-total]')?.getAttribute('data-total')).toBe('0');
    expect(renderExperiment).not.toHaveBeenCalled();
    const physicsItem = host.querySelector<HTMLElement>('[data-kind="physics"]')!;
    expect(physicsItem.getAttribute('data-physics-model')).toBe('pendulum');
    expect(physicsItem.querySelectorAll('input[type="range"]').length).toBeGreaterThan(1);
    expect(physicsItem.querySelectorAll('.dsh-grind-wb-lab-metric').length).toBeGreaterThan(0);

    const askButtons = host.querySelectorAll<HTMLButtonElement>('.dsh-grind-wb-choice');
    expect(askButtons).toHaveLength(2);
    askButtons[0]!.click();
    expect(onAnswer).toHaveBeenCalledWith('s1', '合力');

    const customHost = document.createElement('div');
    document.body.appendChild(customHost);
    const customCtx = makeContext(owner, { renderExperiment, renderDocument });
    const customGroups = foldBoard(orderBeats([segmentWith([
      { type: 'physics', id: 'lab2', model: 'pendulum' },
      { type: 'exam', id: 'ex1', q: 'a12' },
      { type: 'clip', id: 'clip1', from: 'an excerpt' },
    ])], new Map(), new Set()));
    renderDocument.mockClear();
    renderGroup(customHost, customGroups[0]!, segment, customCtx);
    expect(renderExperiment).toHaveBeenCalledTimes(1);
    expect(renderDocument).toHaveBeenCalledTimes(2);
    owner.unload();
    expect(experimentCleanup).toHaveBeenCalledTimes(1);
  });
});

describe('interactive document viewport', () => {
  function preview(action: Extract<Action, { type: 'page' | 'exam' | 'clip' }>, overrides: Partial<RenderContext>) {
    const host = document.createElement('div');
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const segment = segmentWith([action]);
    const item = foldBoard(orderBeats([segment], new Map(), new Set()))[0]!.items[0]!;
    renderItem(host, item, makeContext(owner, overrides));
    const view = host.querySelector<HTMLElement>('.dt2-wb-page-view')!;
    const toggle = host.querySelector<HTMLButtonElement>('[data-dt2-wb-act="whole-page"]')!;
    return { host, owner, view, toggle };
  }

  it('highlights a focused quotation, zooms out and reframes at the next click', () => {
    const cleanup = vi.fn();
    const { view, toggle, owner } = preview({ type: 'page', id: 'p', page: 3, book: 'b', focus: '目标' }, {
      renderDocument: (paper) => {
        paper.appendChild(document.createElement('pre')).textContent = '前文，目标，后文。';
        return cleanup;
      },
    });
    expect(view.querySelector('mark')?.textContent).toBe('目标');
    expect(view.dataset.zoomed).toBe('true');
    toggle.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const paper = view.querySelector<HTMLElement>('.dt2-wb-page-paper')!;
    expect(paper.style.transform).toBe('scale(1)');
    paper.getBoundingClientRect = () => new DOMRect(0, 0, 600, 900);
    Object.defineProperties(paper, { offsetWidth: { value: 600 }, offsetHeight: { value: 900 } });
    const scroll = vi.fn();
    view.scrollTo = scroll;
    view.dispatchEvent(new MouseEvent('click', { clientX: 180, clientY: 600, bubbles: true }));
    expect(paper.style.transform).toBe('scale(2)');
    expect(scroll).toHaveBeenCalledWith({ left: 360, top: 1200, behavior: 'smooth' });
    owner.unload();
    expect(cleanup).toHaveBeenCalledOnce();
    toggle.click();
    expect(view.dataset.zoomed).toBe('true');
  });

  it('frames normalized exam cuts on full pages and switches between cuts', () => {
    const cuts = [{ page: 2, x: .1, y: .2, w: .5, h: .1 }, { page: 2, x: .4, y: .6, w: .4, h: .2 }];
    const { host, view, owner } = preview({ type: 'exam', id: 'e', q: '12', book: 'b', cuts }, {
      renderDocument: (paper) => {
        const img = paper.appendChild(document.createElement('img'));
        Object.defineProperties(img, { offsetWidth: { value: 500 }, offsetHeight: { value: 1000 } });
      },
    });
    const frames = view.querySelectorAll<HTMLElement>('.dt2-wb-page-frame');
    expect(frames).toHaveLength(2);
    expect(frames[0]!.style.left).toBe('50px');
    expect(frames[0]!.style.width).toBe('250px');
    host.querySelectorAll<HTMLButtonElement>('.dt2-wb-page-pieces button')[1]!.click();
    expect(frames[1]!.hasAttribute('data-active')).toBe(true);
    expect(frames[1]!.style.top).toBe('600px');
    owner.unload();
  });

  it('uses page geometry for bitmap text and keeps cropped snippets intact', async () => {
    const image = (paper: HTMLElement) => {
      const img = paper.appendChild(document.createElement('img'));
      img.className = 'feiyu-grind-wb-doc-img';
      Object.defineProperties(img, { offsetWidth: { value: 500 }, offsetHeight: { value: 1000 } });
    };
    const page = preview({ type: 'page', id: 'p', page: 3, book: 'b', focus: '目标' }, {
      renderDocument: image,
      getDocumentPage: async () => ({ w: 500, h: 1000, lines: [{ y: .6, h: .1, runs: [[.2, .4, '目标']] }] }),
    });
    await vi.waitFor(() => expect(page.view.querySelector<HTMLElement>('.dt2-wb-page-frame')?.style.top).toBe('600px'));
    page.owner.unload();
    const clip = preview({ type: 'clip', id: 'c', from: '起点', to: '终点', cuts: [{ page: 2, x: .4, y: .2, w: .3, h: .1 }] }, {
      renderDocument: image,
    });
    expect(clip.view.querySelector<HTMLElement>('.dt2-wb-page-frame')?.style.width).toBe('500px');
    expect(clip.host.querySelector('.dt2-wb-page-said')?.textContent).toContain('起点 … 终点');
    clip.owner.unload();
  });

  it('highlights an asynchronous clip range and ignores stale completions on unload', async () => {
    const clip = { type: 'clip', id: 'c', from: '起点', to: '终点' } as const;
    const renderDocument = async (paper: HTMLElement) => {
      await Promise.resolve();
      paper.textContent = '前文 起点 到 终点 后文';
    };
    const stale = preview(clip, { renderDocument });
    stale.owner.unload();
    const current = preview(clip, { renderDocument });
    await vi.waitFor(() => expect(current.view.querySelector('mark')?.textContent).toBe('起点 到 终点'));
    expect(stale.view.querySelector('mark')).toBeNull();
    current.owner.unload();
  });
});

describe('native board component integration', () => {
  it('opens the editable schematic directly from the board in one click', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    const segment = segmentWith([{ type: 'schematic', id: 'c', circuit: branchCircuit() }]);
    const item = foldBoard(orderBeats([segment], new Map(), new Set()))[0]!.items[0]!;
    renderItem(host, item, makeContext(owner));
    host.querySelector<HTMLButtonElement>('[data-dc-action="open-workpad"]')!.click();
    expect(host.querySelector('[data-dc-action="close"]')).not.toBeNull();
    owner.unload();
    expect(host.querySelector('.dt2-dc')).toBeNull();
  });

  it('passes the original circuit and full move history into the occluded schematic', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    const schematic = {type:'schematic', id:'c', circuit:branchCircuit()} as const;
    const segment = segmentWith([schematic, {type:'rewire',target:'c',change:{id:'S',closed:false}}, {type:'ask', question:'What is the total current?'}]);
    const beats = orderBeats([segment], new Map(), new Set());
    const view = {beats, active:2};
    const item = foldBoard(beats)[0]!.items[0]!;
    const spy = vi.spyOn(circuits,'mountSchematicBoard');
    try {
      renderItem(host, item, makeContext(owner,{view,activeBeat:2}));
      const config = spy.mock.calls[0]![1];
      expect(config.schematic).toBe(schematic);
      expect(config.context?.view).toBe(view);
      expect(config.context?.item).toBe(item);
      expect(config.context?.item.moves[0]?.action.change).toEqual({id:'S', closed:false});
      expect(host.querySelector('[data-dc-mode="question"] svg')).not.toBeNull();
      expect(config.editable).toBe(true);
      expect(host.querySelector('.dsh-grind-circuit-workbench-toggle')).toBeNull();
      expect(host.querySelector('[data-dc-summary],[data-dc-action="open-workpad"]')).toBeNull();
      expect(host.querySelectorAll('svg')).toHaveLength(1);
    } finally { owner.unload(); spy.mockRestore(); }
    expect(host.querySelector('svg')).toBeNull();
  });

  it('draws connected vessels and an inline free-text answer pad with a shared lifetime', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    const segment = segmentWith([
      {type:'scene', id:'setup',parts:[{id:'a',is:'ware',ware:'flask',x:16,y:38}]},
      {type:'grow',target:'setup',add:[{id:'b',is:'ware',ware:'bottle',x:65,y:46,fill:0.3,liquid:'blue'},{id:'tube',is:'pipe',from:'a-mouth',to:'b-liquid'}]},
      {type:'ask',question:'Which gas?'},
    ]);
    const [group] = foldBoard(orderBeats([segment],new Map(),new Set()));
    const ctx = makeContext(owner);
    try {
      renderGroup(host,group!,segment,ctx);
      expect(host.querySelectorAll('[data-ware]')).toHaveLength(2);
      expect(host.querySelector('.dt2-wb-ware-pipe path')?.getAttribute('d')).toContain('M');
      expect(host.querySelector('[data-dt2-wb-act="symbols"]')).not.toBeNull();
      const input = host.querySelector('textarea')!;
      input.value = 'O₂';
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
      expect(ctx.onAnswer).toHaveBeenCalledWith(segment.id,'O₂');
    } finally { owner.unload(); }
    expect(host.querySelector('svg,[data-dt2-wb-act="symbols"]')).toBeNull();
    expect(activeRootCount()).toBe(0);
  });

  it('unfolds revisions and compares with the previous drawing, then releases both pictures', () => {
    const owner = new MockComponent() as unknown as Component;
    owner.load();
    const host = document.createElement('div');
    const segment = segmentWith([
      {type:'chalk',domain:'incline',id:'slope',parts:[{kind:'plane',id:'p',angle:30,g:10,static:1},{kind:'block',id:'b',on:'p',m:2,state:'rest'}]},
      {type:'revise',target:'slope',compare:true,set:[{id:'b',m:3}]},
    ]);
    const [group] = foldBoard(orderBeats([segment],new Map(),new Set()));
    try {
      renderGroup(host,group!,segment,makeContext(owner));
      expect(host.querySelectorAll('.dt2-chalk-trace .dt2-chalk-paper')).toHaveLength(2);
      expect(host.textContent).toContain('N ≈ 17.32 N');
      expect(host.textContent).toContain('N ≈ 25.98 N');
    } finally { owner.unload(); }
    expect(host.querySelector('.dt2-chalk')).toBeNull();
    expect(activeRootCount()).toBe(0);
  });
});

describe('card boundaries', () => {
  it('clears partial content and allows a clean retry', () => {
    const host = document.createElement('div');
    let broken = true;
    mountGuarded(host, el => {
      el.append('drawing');
      if (broken) throw Error('private details');
    }, (el, retry) => {
      const button = el.appendChild(document.createElement('button'));
      button.textContent = 'Try again';
      button.addEventListener('click', retry);
    });
    expect(host.textContent).toBe('Try again');
    broken = false;
    host.querySelector('button')!.click();
    expect(host.textContent).toBe('drawing');
    expect(host.hasAttribute('data-dt2-wb-broken')).toBe(false);
  });

  it('keeps the cards on both sides of a broken step usable', () => {
    const owner = new MockComponent();
    owner.load();
    const host = document.createElement('div');
    const segment = segmentWith([
      { type: 'write', id: 'a', text: 'Before' },
      { type: 'bars', id: 'b', items: [{ label: 'a', value: 1 }, { label: 'b', value: 2 }] },
      { type: 'write', id: 'c', text: 'After' },
    ]);
    const group = foldBoard(orderBeats([segment], new Map(), new Set()))[0]!;
    const ctx = makeContext(owner as unknown as Component, { progressOf: beat => {
      if (beat === 1) throw Error('bad drawing');
      return 1;
    } });
    renderGroup(host, group, segment, ctx);
    expect(host.textContent).toContain('Before');
    expect(host.textContent).toContain('After');
    expect(host.querySelectorAll('[data-dt2-wb-broken] [role=status]')).toHaveLength(1);
    expect(host.textContent).not.toContain('bad drawing');
    owner.unload();
  });

  it('strips heading markers in earlier notes and preserves program lines and bare math', () => {
    const owner = new MockComponent();
    owner.load();
    const host = document.createElement('div');
    const first = segmentWith([{ type: 'write', id: 'a', text: '### **Heading**\n- Body' }]);
    const next = { ...segmentWith([{ type: 'derive', id: 'b', lines: [{ tex: 'MOV R0, #0' }, { tex: 'x^2' }] }]), id: 's2', seq: 2 };
    const groups = foldBoard(orderBeats([first, next], new Map(), new Set()));
    expect(earlierOf(groups, 1)).toEqual([{ at: 's1:0', text: '**Heading** · Body' }]);
    renderGroup(host, groups[1]!, next, makeContext(owner as unknown as Component));
    expect(host.querySelector('.dt2-math-code')?.textContent).toBe('MOV R0, #0');
    expect(host.querySelector('[data-u="1"] math')).not.toBeNull();
    owner.unload();
  });
});
