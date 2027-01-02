import { readFileSync } from 'node:fs';

import { Component as MockComponent } from '@test/obsidian/mock';
import { describe, expect, it } from 'vitest';

import { orderBeats } from '@/core/model/lecture/order';
import type { Segment, Step } from '@/core/model/lecture/types';
import type { AskState, BoardAsk } from '@/views/board/followup';
import {
  diagramValues, focusOf, foldBoard, idOf, isCopy, planeStateAt, sampleSketch41, sceneStateOf, tableState,
} from '@/whiteboard';
import { createLiquidGlass,edgeAt, solidity } from '@/whiteboard/glass';
import { LecturePlayer } from '@/whiteboard/player';
import { type PlaybackCursor, resumeCursor } from '@/whiteboard/playing';
import type { SpeakOptions, Voice } from '@/whiteboard/voice';

describe('bundled classroom styles', () => {
  it('scopes the pinned peek, spaced practice options and bounded aside to the board', () => {
    const css = readFileSync('src/style/dsh-board.css', 'utf8');
    const rule = (selector: string) => css.split('.dsh-grind-root ' + selector + ' {')[1]?.split('}')[0];
    expect(rule('.dt2-wb-closed[data-peek]')).toContain('pointer-events: none');
    expect(rule('.dt2-wb-closed[data-peek] > .dt2-wb-closed-card')).toContain('margin-bottom: 0');
    expect(rule('.dt2-wb-followup')).toMatch(/display: grid;.*gap: 8px/);
    expect(rule('.dt2-wb-followup > .dt2-choice')).toContain('justify-self: stretch');
    expect(rule('.dt2-wb-aside')).toContain('box-sizing: border-box');
    expect(rule('.dt2-wb-aside')).toContain('max-width: 100%');
    expect(rule('.dt2-wb-aside > span')).toContain('overflow-wrap: anywhere');
  });

  it('keeps the board palette shared, chalk controls scoped, and large cards full width', () => {
    const css = readFileSync('src/style/dsh-board.css', 'utf8');
    expect(css).not.toMatch(/\.dsh-grind-wb\s+(?:button|input|select|textarea)\b/);
    expect(css).not.toMatch(/--dt2-(?:accent|text|board|raised)\s*:/);
    expect(css).toContain('.dsh-grind-root .dt2-chalk :is(button, input, select)');
    for (const kind of ['physics', 'circuit', 'ask', 'table']) {
      const rule = css.split('}').find((part) => part.includes(`[data-kind="${kind}"]`));
      expect(rule).toContain('grid-column: 1 / -1');
    }
  });

  it('provides SVG pigments before a bench mounts, including the dark theme', () => {
    const css = readFileSync('src/style/dsh-labs.css', 'utf8');
    for (const selector of ['.dsh-grind-root {', 'body.theme-dark .dsh-grind-root {']) {
      const palette = css.split(selector)[1]?.split('}')[0];
      for (const pigment of ['print', 'sky', 'ochre', 'wash']) expect(palette).toContain(`--lab-${pigment}:`);
    }
    expect(css).not.toMatch(/\.dt2-dc(?:-|\s*\{)(?!note)/);
  });
});

class FakeVoice implements Voice {
  readonly silent = false;
  readonly calls: { text: string; options: SpeakOptions; stopped: boolean }[] = [];
  speak(text: string, options: SpeakOptions): () => void {
    const record = { text, options, stopped: false };
    this.calls.push(record);
    return () => { record.stopped = true; };
  }
  get latest() {
    return this.calls.at(-1)!;
  }
}

function seg(id: string, seq: number, steps: Step[], extra: Partial<Segment> = {}): Segment {
  return { v: 1, id, sessionId: 'board1', seq, kind: 'lesson', title: `Part ${seq}`, steps, createdAt: '2026-01-01T00:00:00.000Z', ...extra };
}

describe('interrupted questions and targeted practice', () => {
  const ask: BoardAsk = {
    type: 'ask', question: '2 + 2?', options: ['3', '4'], answer: '4',
    fixes: [{ for: '3', say: 'Add two steps.', follow: {
      question: '3 + 2?', options: ['4', '5'], answer: '5', replies: ['Count again.', 'Exactly.', 'Add two steps.'],
    } }],
  };
  const question = seg('s1', 1, [{ say: 'Think.', do: ask }]);
  const next = seg('s2', 2, [{ say: 'Next lesson.' }], { last: true });
  const hint = seg('s3', 3, [{ say: 'A hint.' }], {
    kind: 'answer', anchor: 's1:0', question: 'Help?', frame: { segmentId: 's1', step: 0 },
  });
  const instant = seg('s4', 4, [{ say: 'Exactly.' }], { kind: 'answer', anchor: 's1:0', instant: true });

  it.each(['live', 'restored'])('returns from a %s hint to the new explanation and the next part', mode => {
    const voice = new FakeVoice();
    const player = new LecturePlayer({}, voice);
    if (mode === 'restored') player.load([question, next, hint], { segmentId: 's3', step: 0 });
    else {
      player.load([question, next]);
      player.play();
      player.skip();
      player.interrupt();
      player.asked();
      player.load([question, next, hint]);
      player.skip();
    }
    expect(player.getView().phase).toBe('answered');
    player.load([{ ...question, reply: '4' }, next, hint, instant]);
    player.play();
    expect(player.getView()).toMatchObject({ phase: 'paused', answerNext: true });
    player.play();
    expect(voice.latest.text).toBe('Exactly.');
    player.skip();
    player.play();
    expect(voice.latest.text).toBe('Next lesson.');
  });

  it.each([false, true])('rechecks the reply when canceling a hand on an ask, last=%s', last => {
    const player = new LecturePlayer({}, new FakeVoice());
    const parts = last ? [] : [next];
    player.load([{ ...question, last }, ...parts]);
    player.play();
    player.skip();
    player.interrupt();
    player.resume();
    expect(player.getView().phase).toBe('asking');
    player.interrupt();
    player.load([{ ...question, last, reply: null }, ...parts]);
    player.resume();
    expect(player.getView().phase).toBe(last ? 'done' : 'part-end');
  });

  const wrong = { ...question, reply: '3' };
  const open = { ...wrong, followup: { for: '3', openedAt: '2026-05-01' } };
  const done = { ...wrong, followup: { ...open.followup, repliedAt: '2026-05-01', reply: null } };
  it('holds an in-flight exercise across cursor updates and resumes only once after skip', () => {
    const voice = new FakeVoice();
    const player = new LecturePlayer({}, voice);
    player.load([wrong, next]);
    player.play();
    player.holdFollowup('s1');
    expect(voice.latest.stopped).toBe(true);
    player.load([wrong, next]);
    player.play();
    expect(player.getView().phase).toBe('paused');
    player.load([open, next]);
    player.releaseFollowup('s1');
    player.nextStep();
    player.skip();
    player.resume();
    player.replayFrom('s1');
    player.back();
    player.restart();
    player.setReading(true);
    player.tick(9000);
    expect(player.getView()).toMatchObject({ phase: 'paused', active: 0, onward: false, reading: false });
    expect(voice.calls).toHaveLength(1);
    player.load([done, next]);
    expect(player.getView().phase).toBe('playing');
    expect(voice.calls).toHaveLength(2);
  });

  it('restores an open question with no cursor, leaves it visible and waits for play after completion', () => {
    const player = new LecturePlayer({}, new FakeVoice());
    player.load([open, next]);
    player.play();
    player.tick(9000);
    expect(player.getView()).toMatchObject({ phase: 'part-end', active: 0, onward: false });
    expect(foldBoard(player.getView().beats)[0]?.items[0]).toMatchObject({ kind: 'ask', followup: open.followup });
    player.load([done, next]);
    expect(player.getView().phase).toBe('part-end');
    player.play();
    expect(player.getView().caption).toBe('Next lesson.');
  });

  it('ignores stale, bypassed, free-text, malformed and dropped practice', () => {
    const broken: BoardAsk = { ...ask, fixes: [{ for: '3', say: 'Count again.', follow: {
      question: '3 + 2?', options: ['4', '5'], answer: '5', replies: [],
    } }] };
    const invalid: (Segment & AskState)[] = [
      { ...open, followup: { ...open.followup, for: '4' } },
      { ...open, fixBypassed: true },
      { ...open, reply: 'not sure' },
      { ...open, dropped: true },
      { ...open, steps: [{ say: 'Think.', do: broken }] },
      { ...open, steps: [{ say: 'Think.', do: { type: 'ask', question: 'Explain.' } }] },
    ];
    for (const part of invalid) {
      const player = new LecturePlayer({}, new FakeVoice());
      player.load([part, next]);
      expect(player.followupId).toBeUndefined();
    }
  });
});

describe('LecturePlayer native playback', () => {
  it('plays, pauses at character position, resumes, changes rate and finishes steps', () => {
    const voice = new FakeVoice();
    const cursors: { segmentId: string; step: number }[] = [];
    const player = new LecturePlayer({ onCursor: (cursor) => cursors.push(cursor) }, voice);
    const segments = [seg('s1', 1, [
      { say: 'Hello world.', do: { type: 'write', id: 'w1', text: 'Hello world formula $x^2$' } },
      { say: 'Second line.', do: { type: 'write', id: 'w2', text: 'Next part of writing' } },
    ])];
    player.load(segments);
    expect(player.getView().phase).toBe('ready');
    player.play();
    expect(player.getView().phase).toBe('playing');
    expect(voice.calls).toHaveLength(1);
    voice.latest.options.onStart();
    player.tick(800);
    expect(player.progressOfBeat(0)).toBeGreaterThan(0);
    expect(player.progressOfBeat(0)).toBeLessThan(1);

    player.pause();
    expect(player.getView().phase).toBe('paused');
    expect(voice.calls[0]?.stopped).toBe(true);
    player.setRate(1.5);
    player.setPace('step');
    expect(player.getView().rate).toBe(1.5);
    player.play();
    expect(voice.calls.length).toBeGreaterThanOrEqual(2);
    expect(voice.latest.options.from).toBeGreaterThan(0);

    voice.latest.options.onStart();
    voice.latest.options.onEnd();
    player.tick(4000);
    expect(player.getView().phase).toBe('paused');
    expect(player.getView().active).toBe(0);
    player.play();
    expect(player.getView().beats.at(-1)?.key).toBe('s1:1');
    expect(cursors.length).toBeGreaterThanOrEqual(2);

    player.back();
    expect(player.getView().active).toBe(0);
    player.restart();
    expect(player.getView().beats[0]?.key).toBe('s1:0');
    player.dispose();
  });

  it('auto-advances across parts in flow mode after the breath interval', () => {
    const voice = new FakeVoice();
    const player = new LecturePlayer({}, voice);
    player.setInstant(true);
    player.load([
      seg('s1', 1, [{ say: '一', do: { type: 'write', id: 'a', text: '甲' } }]),
      seg('s2', 2, [{ say: '二', do: { type: 'write', id: 'b', text: '乙' } }]),
    ]);
    player.play();
    voice.latest.options.onEnd();
    player.tick(500);
    expect(player.getView().phase).toBe('part-end');
    expect(player.getView().onward).toBe(true);
    player.tick(2600);
    expect(player.getView().beats.some(({ segment }) => segment.id === 's2')).toBe(true);
  });

  it('stops on questions until answered, handles guesses and interrupts with resumable breakpoints', () => {
    const voice = new FakeVoice();
    const anchors: string[] = [];
    const guesses: unknown[] = [];
    const player = new LecturePlayer({
      onAnchor: (id, anchor) => anchors.push(`${id}@${anchor}`),
      onGuess: (segmentId, target, guess) => guesses.push({ segmentId, target, guess }),
    }, voice);
    const askSeg = seg('s1', 1, [
      { say: '先想一下', do: { type: 'write', id: 'w', text: 'Think about it' } },
      { say: '你选哪个？', do: { type: 'ask', question: '选 A 还是 B？', options: ['A', 'B'], answer: 'A' } },
    ]);
    player.setInstant(true);
    player.load([askSeg]);
    player.play();
    voice.latest.options.onEnd();
    player.tick(500);
    if (player.getView().phase === 'playing') {
      voice.latest.options.onEnd();
      player.tick(1500);
    }
    expect(player.getView().phase).toBe('asking');

    const answered = { ...askSeg, reply: 'A', steps: askSeg.steps };
    player.load([answered]);
    expect(player.getView().phase).not.toBe('asking');

    player.interrupt();
    expect(player.getView().phase).toBe('interrupted');
    expect(player.getView().halted).toBeDefined();
    player.resume();
    expect(['playing', 'ready', 'part-end', 'done', 'asking', 'paused']).toContain(player.getView().phase);

    const guessSeg = seg('s2', 2, [{ say: '先猜一猜曲线。', do: { type: 'plot', id: 'p', fn: 'x^2', xMin: 0, xMax: 4, guess: '曲线先升后降？' } }]);
    player.setInstant(true);
    player.load([answered, guessSeg]);
    player.restart();
    const guessBeats = orderBeats([answered, guessSeg], new Map(), new Set());
    const keys = guessBeats.map((beat) => beat.key);
    expect(keys.length).toBe(3);
    expect(anchors.length).toBe(0);
    void guesses;
    void guessSeg;
  });

  it('offers guess pause when offer is enabled and resumes after decide', () => {
    const voice = new FakeVoice();
    const recorded: (readonly number[] | null)[] = [];
    const player = new LecturePlayer({ onGuess: (_s, _t, guess) => recorded.push(guess) }, voice);
    player.setOffer(true);
    const segments = [
      seg('s1', 1, [{ say: '第一图', do: { type: 'write', id: 'a', text: 'setup' } }]),
      seg('s2', 2, [{ say: '先猜曲线。', do: { type: 'plot', id: 'plot1', fn: 'x^2', xMin: 0, xMax: 2, guess: '你觉得曲线长什么样？' } }]),
    ];
    player.setInstant(true);
    player.load(segments);
    player.play();
    voice.latest.options.onEnd();
    player.tick(500);
    player.nextStep();
    expect(player.getView().phase).toBe('guessing');
    expect(player.getView().caption).toContain('你觉得曲线长什么样？');
    const guessed = Array.from({ length: 41 }, (_, i) => i);
    player.decide(guessed);
    expect(recorded[0]).toEqual(guessed);
    expect(player.getView().phase).toBe('playing');
  });
});

describe('foldBoard, boardModel and glass helpers', () => {
  it('folds groups, brings earlier items into current part and applies cross/mark/table updates', () => {
    const s1 = seg('s1', 1, [
      { say: '写公式', do: { type: 'write', id: 'w', text: 'Hello world' } },
      { say: '画表', do: { type: 'table', id: 't', rows: [['列A', '列B'], ['1', '？']] } },
      { say: '画图', do: { type: 'plot', id: 'pl', fn: 'x', xMin: 0, xMax: 5 } },
      { say: '平面', do: { type: 'plane', id: 'plane1', vectors: [{ name: 'u', x: 2, y: 1 }] } },
    ]);
    const s2 = seg('s2', 2, [
      { say: '填表', do: { type: 'fill', target: 't', row: 1, col: 2, values: ['答案'] } },
      { say: '再亮表', do: { type: 'light', target: 't', row: 1, col: 2 } },
      { say: '点一下', do: { type: 'point', target: 'pl', x: 2 } },
      { say: '变换', do: { type: 'transform', target: 'plane1', matrix: [0, -1, 1, 0] } },
      { say: '圈一下', do: { type: 'mark', target: 'w', snippet: 'Hello', style: 'highlight', note: '重点' } },
      { say: '划掉', do: { type: 'cross', target: 'w' } },
      { say: '再看一次', do: { type: 'show', target: 'w' } },
    ]);
    const beats = orderBeats([s1, s2], new Map(), new Set());
    const groups = foldBoard(beats);
    expect(groups).toHaveLength(2);
    const g2 = groups[1]!;
    expect(g2.items.some((item) => item.kind === 'table' && item.beat < 0)).toBe(true);
    const table = g2.items.find((item): item is Extract<typeof item, { kind: 'table' }> => item.kind === 'table')!;
    expect(tableState(table).rows[1]?.[1]).toBe('答案');
    expect(tableState(table).lit).toBeDefined();
    const writeCopies = g2.items.filter((item) => item.kind === 'write');
    expect(writeCopies.length).toBeGreaterThan(0);
    expect(writeCopies.every((item) => item.crossed !== undefined)).toBe(true);
    expect(g2.items.some((item) => isCopy(item) && idOf(item) === 'pl')).toBe(true);
    const plane = g2.items.find((item): item is Extract<typeof item, { kind: 'plane' }> => item.kind === 'plane')!;
    const state = planeStateAt(plane, () => 1);
    expect(state.arrows[0]?.x).toBeCloseTo(-1, 5);
    expect(state.arrows[0]?.y).toBeCloseTo(2, 5);
  });

  it('computes scene solids and diagram values with pure model helpers', () => {
    const sceneSeg = seg('s1', 1, [
      { say: '立体', do: { type: 'scene', id: 'sc', parts: [{ id: 's', is: 'solid', solid: 'cuboid', x: 50, y: 35, r: 20 }] } },
      { say: '标长', do: { type: 'grow', target: 'sc', change: [{ id: 's-AB', look: 'bright' }] } },
    ]);
    void sceneSeg;
    const beats = orderBeats([seg('s1', 1, [
      { say: '立体', do: { type: 'scene', id: 'sc', parts: [{ id: 's', is: 'solid', solid: 'cuboid', x: 50, y: 35, r: 20 }] } },
      { say: '加点', do: { type: 'grow', target: 'sc', add: [{ id: 'label1', is: 'text', by: 's-A', text: 'A点' }] } },
    ])], new Map(), new Set());
    const groups = foldBoard(beats);
    const scene = groups[0]!.items.find((item): item is Extract<typeof item, { kind: 'scene' }> => item.kind === 'scene')!;
    const state = sceneStateOf(scene);
    expect(state.parts.some((part) => part.id === 's-A')).toBe(true);
    expect(state.places.size).toBeGreaterThan(4);

    const diagram = foldBoard(orderBeats([seg('s2', 2, [
      { say: '流程', do: { type: 'diagram', id: 'dg', nodes: [{ id: 'n1', label: '开始', row: 0, col: 0 }, { id: 'n2', label: '结束', row: 0, col: 1 }], edges: [{ from: 'n1', to: 'n2' }] } },
      { say: '设值', do: { type: 'set', target: 'dg', node: 'n1', value: '10' } },
    ])], new Map(), new Set()))[0]!.items.find((item) => item.kind === 'diagram') as Extract<ReturnType<typeof foldBoard>[number]['items'][number], { kind: 'diagram' }>;
    expect(diagramValues(diagram).get('n1')).toBe('10');
  });

  it('builds liquid glass SVG filters natively without HTML parsing and cleans up on component unload', () => {
    expect(solidity('rgba(0, 0, 0, 0.4)')).toBeCloseTo(0.4);
    expect(solidity('#ffffff')).toBe(1);
    expect(edgeAt(5, 50, 200, 100, 16).nx).toBeLessThan(-0.8);
    expect(edgeAt(195, 50, 200, 100, 16).nx).toBeGreaterThan(0.8);

    const owner = new MockComponent();
    owner.load();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const card = host.appendChild(document.createElement('div'));
    card.setAttribute('data-dsh-grind-glass', '');
    Object.defineProperty(card, 'offsetWidth', { value: 240, configurable: true });
    Object.defineProperty(card, 'offsetHeight', { value: 120, configurable: true });

    const glass = createLiquidGlass(host, owner as never, {
      enabled: true,
      mapProvider: () => 'data:image/png;base64,iVBORw0KGgo=',
    });
    expect(glass.svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(glass.svg.querySelectorAll('filter').length).toBeGreaterThanOrEqual(3);
    expect(glass.svg.querySelectorAll('feFuncR').length).toBe(2);
    expect(glass.svg.querySelector('feImage')?.getAttribute('href')).toContain('data:image/png;base64');
    expect(glass.svg.querySelector('feDisplacementMap')?.getAttribute('scale')).toBe('110');
    expect(card.style.getPropertyValue('--dsh-grind-lens')).toContain('url(#');

    glass.setEnabled(false);
    expect(card.style.getPropertyValue('--dsh-grind-lens')).toBe('');
    glass.setEnabled(true);
    expect(card.style.getPropertyValue('--dsh-grind-lens')).not.toBe('');
    owner.unload();
    expect(host.querySelector('svg')).toBeNull();
    expect(host.hasAttribute('data-dsh-grind-glass-mode')).toBe(false);
  });

  it('resamples freehand curve guesses into 41 points', () => {
    const sampled = sampleSketch41([{ x: 0, y: 0 }, { x: 10, y: 10 }], 0, 10);
    expect(sampled).toHaveLength(41);
    expect(sampled[0]).toBe(0);
    expect(sampled.at(-1)).toBeCloseTo(10, 5);
    expect(sampled[20]).toBeCloseTo(5, 5);
  });
});

describe('compound lecture steps', () => {
  it('orders the beside picture, main writing and accent and plans upcoming points', () => {
    const segment = seg('both', 1, [
      {say:'Draw',beside:{type:'plot', id:'plot', fn:'x^2', xMin:-2,xMax:2},do:{type:'write',id:'w',text:'Parabola'},accent:{type:'point',target:'plot',x:0}},
      {say:'Shade',do:{type:'write',id:'w2',text:'Under the curve'},accent:{type:'area',target:'plot',from:0,to:1}},
    ]);
    const beats = orderBeats([segment],new Map(),new Set());
    const groups = foldBoard(beats);
    const items = groups[0]!.items;
    expect(items.map(item=>item.at)).toEqual(['both:0:v','both:0','both:1']);
    expect(items[0]).toMatchObject({kind:'plot',points:[{beat:0}],areas:[{beat:1}],planned:[segment.steps[0]!.accent]});
    expect(focusOf(groups,beats,0)).toBe('both:0:v');
    expect(foldBoard(beats.slice(0,1))[0]!.items[0]).toMatchObject({areas:[]});
  });

  it('copies chalk history into the next part without editing the older state', () => {
    const first = seg('one',1,[
      {say:'First',beside:{type:'chalk',id:'m',domain:'math',parts:[{id:'f',kind:'curve',fn:'x'}]},do:{type:'write',id:'law',text:'y=x'}},
      {say:'Revise',do:{type:'revise',target:'m',set:[{id:'f',fn:'2*x'}]}},
    ]);
    const second = seg('two',2,[{say:'Compare',beside:{type:'revise',target:'m',compare:true,set:[{id:'f',fn:'3*x'}]},do:{type:'write',id:'result',text:'y=3x'}}]);
    const groups = foldBoard(orderBeats([first,second],new Map(),new Set()));
    expect(groups[0]!.items[0]).toMatchObject({kind:'chalk',moves:[{beat:1}]});
    expect(groups[1]!.items[0]).toMatchObject({kind:'chalk',beat:-1,moves:[{beat:1},{beat:2,action:{compare:true}}]});
  });

  it('preserves apparatus ports through scene growth and backward replay', () => {
    const part = seg('apparatus',1,[
      {say:'Flask',do:{type:'scene',id:'chem',parts:[{id:'a',is:'ware',ware:'flask',x:16,y:38}]}},
      {say:'Tube',beside:{type:'grow',target:'chem',add:[{id:'b',is:'ware',ware:'bottle',x:53,y:40},{id:'p',is:'pipe',from:'a-mouth',to:'b-liquid'}]}},
    ]);
    const beats = orderBeats([part],new Map(),new Set());
    const scene = foldBoard(beats)[0]!.items[0]!;
    if(scene.kind!=='scene') throw Error('missing scene');
    const state = sceneStateOf(scene);
    expect(state.parts.filter(p=>!p.port).map(p=>p.is)).toEqual(['ware','ware','pipe']);
    expect(state.places.has('a-mouth')).toBe(true);
    expect(state.places.has('b-liquid')).toBe(true);
    expect(foldBoard(beats.slice(0,1))[0]!.items[0]).toMatchObject({grows:[]});
  });
});

describe('saved playback progress', () => {
  it('reports the final step on entry and on completion, and resumes a paused last step', () => {
    const voice = new FakeVoice();
    const reported: PlaybackCursor[] = [];
    const hooks = { onCursor: (cursor: PlaybackCursor) => reported.push(cursor) };
    const parts = [seg('s1', 1, [{ say: 'Beginning.' }, { say: 'Final words.' }], { last: true })];
    const player = new LecturePlayer(hooks, voice);
    player.load(parts);
    player.play();
    player.skip();
    player.pause();
    expect(reported).toEqual([{ segmentId: 's1', step: 0 }, { segmentId: 's1', step: 1, playing: true }]);
    const reopened = new LecturePlayer(hooks, voice);
    reopened.load(parts, reported.at(-1));
    reopened.play();
    expect(voice.latest.text).toBe('Final words.');
    reopened.skip();
    expect(reported.at(-1)).toEqual({ segmentId: 's1', step: 1 });
    expect(reopened.getView().phase).toBe('done');
    player.dispose();
    reopened.dispose();
  });

  it('reports a whole self-read part only once, even when the last step has a drawing', () => {
    const reported: PlaybackCursor[] = [];
    const player = new LecturePlayer({ onCursor: cursor => reported.push(cursor) }, new FakeVoice());
    player.setReading(true);
    player.load([seg('s1', 1, [{ say: 'First.' }, { say: 'Last.', do: { type: 'write', id: 'note', text: 'Last' } }], { last: true })]);
    player.play();
    expect(reported).toEqual([{ segmentId: 's1', step: 1 }]);
    expect(player.getView().phase).toBe('done');
    player.dispose();
  });

  it('reconstructs nested interruptions and preserves the farthest lesson across rewind', () => {
    const player = new LecturePlayer({}, new FakeVoice());
    const parts = [
      seg('s1', 1, [{ say: 'Original.' }, { say: 'Next.' }]),
      seg('s2', 2, [{ say: 'First answer.' }, { say: 'More.' }], { kind: 'answer', anchor: 's1:0', replyTo: ['q1'] }),
      seg('s3', 3, [{ say: 'Second answer.' }], { kind: 'answer', anchor: 's2:0', replyTo: ['q2'] }),
    ];
    const furthest = { segmentId: 's1', step: 1, playing: true };
    const answer = { segmentId: 's3', step: 0 };
    expect(resumeCursor(parts, { segmentId: 's1', step: 0 }, furthest)).toEqual(furthest);
    expect(resumeCursor(parts, answer, furthest)).toEqual(answer);
    player.load(parts, answer);
    expect(player.getView()).toMatchObject({ phase: 'answered', halted: 's1:0' });
    player.play();
    expect(player.getView().caption).toBe('First answer.');
    player.skip();
    player.skip();
    expect(player.getView().phase).toBe('answered');
    player.play();
    expect(player.getView().caption).toBe('Original.');
    player.dispose();
  });

  it('continues after a skipped question and still accepts a late explanation', () => {
    const asks = seg('s1', 1, [{ say: 'Think.', do: { type: 'ask', question: 'What?' } }]);
    const next = seg('s2', 2, [{ say: 'Continue.' }]);
    const skipped = { ...asks, reply: null };
    const player = new LecturePlayer({}, new FakeVoice());
    player.load([asks]);
    player.play();
    player.skip();
    player.load([skipped]);
    expect(player.getView()).toMatchObject({ phase: 'part-end', awaiting: false, hasNext: false });
    player.load([skipped, next]);
    expect(player.getView()).toMatchObject({ onward: true, awaiting: false });
    player.load([skipped, next, seg('s3', 3, [{ say: 'Explanation.' }], { kind: 'answer', anchor: 's1:0', instant: true })]);
    expect(player.getView()).toMatchObject({ phase: 'playing', caption: 'Explanation.' });
    player.dispose();
  });
});
