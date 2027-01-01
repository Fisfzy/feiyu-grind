import { describe, expect, it, vi } from 'vitest';

import type { Chalk } from '@/core/model/lecture/chalk/types';
import { createElement, mountVNode, settle } from '@/labs/runtime';
import { changes } from '@/views/board/chalk/controls';
import { View } from '@/views/board/chalk/kit';
import { Kit, place, shared } from '@/views/board/chalk/kit-model';
import { renderers } from '@/views/board/chalk/registry';
import { mountChalkBoard } from '@/views/board/mount';

const scene = (parts: Chalk['parts'], extra: Partial<Chalk> = {}): Chalk => ({
  id: 'board', type: 'chalk', domain: 'kit' as Chalk['domain'], parts, ...extra,
});

describe('native kit', () => {
  it('mounts a plain kit through a full board card', async () => {
    const host = document.createElement('div');
    const action = scene([{ id: 'a', kind: 'box', x: 1, y: 2, text: 'Heading' }]);
    const unmount = mountChalkBoard(host, { item: { kind: 'chalk', at: 's1:0', beat: 0, action, moves: [] }, locale: 'zh' });
    try {
      await settle();
      expect(host.querySelector('.dt2-kit [data-chalk-id="a"]')?.textContent).toContain('Heading');
    } finally { unmount(); }
    expect(host.childNodes).toHaveLength(0);
  });

  it('draws native shapes, readouts and subscripts, hiding results from both the page and accessible label', async () => {
    expect(renderers.kit).toBe(View);
    const host = document.createElement('div');
    const drawing = scene([
      { kind: 'space', id: 'grid', x: [0, 10], y: [0, 10] },
      { kind: 'box', id: 'box', x: 3, y: 4, text: 'Sample' },
      { kind: 'circle', id: 'ring', x: 8, y: 4, r: 1 },
      { kind: 'arrow', id: 'arrow', x: 4, y: 6, x2: 8, y2: 6 },
      { kind: 'read', id: 'result', text: 'x_1', is: 47, unit: 'm' },
    ], { title: 'Result is 47', focus: ['box'] });
    const draw = (hidden: boolean) => createElement(View, { scene: drawing, hidden, zh: true, narrow: true });
    const root = mountVNode(host, draw(false));
    try {
      await settle();
      expect(host.querySelector('[data-chalk-id="box"] rect')?.namespaceURI).toBe('http://www.w3.org/2000/svg');
      expect(host.querySelector('[data-chalk-id="ring"][data-dim] ellipse')).not.toBeNull();
      expect(host.querySelector('[data-chalk-id="arrow"] path')).not.toBeNull();
      expect(host.querySelector('.dt2-kit-reads b')?.textContent).toBe('47 m');
      expect(host.querySelector('.dt2-kit-reads')?.textContent).toContain('x₁');
      root.update(draw(true));
      await settle();
      expect(host.querySelector('svg')?.hasAttribute('aria-label')).toBe(false);
      expect(host.textContent).not.toContain('47');
      expect(host.querySelector('.dt2-kit-reads b')?.textContent).toBe('?');
    } finally { root.unmount(); }
  });

  it('uses a common scale for comparable axes, folds long labels, and omits internal material ids', () => {
    const axes = (max: number) => new Kit(scene([{ id: 'xy', kind: 'axes', x: [0, max], y: [0, 10] }]), true, false).board();
    expect(shared(axes(5).frames, axes(10).frames).get('xy')?.x).toEqual([0, 10]);
    expect(shared(axes(1).frames, axes(20).frames).size).toBe(0);
    const box = new Kit(scene([
      { kind: 'space', id: 'g', x: [0, 10], y: [0, 4] },
      ...[0, 1, 2, 3, 4].map(i => ({ id: 'b' + i, kind: 'box', x: 1 + i * 2, y: 2, w: 1.9, h: 1, text: 'left atrium' })),
    ]), true, false).board();
    const rows = place(box, 350).items.flatMap(item => item.k === 'text' ? [item.text] : []);
    expect(rows.slice(0, 2)).toEqual(['left', 'atrium']);
    const use = (b: number) => scene([{ id: 'privateId', kind: 'use', of: 'example', b }]);
    expect(changes(use(4), use(6), true)).toContain('b=6');
    expect(changes(use(4), use(6), true)).not.toContain('privateId');
  });

  it('moves a draggable point from the keyboard through the revision handler', async () => {
    const host = document.createElement('div');
    const edit = vi.fn();
    const drawing = scene([
      { kind: 'axes', id: 'xy', x: [0, 10], y: [0, 10] },
      { kind: 'dot', id: 'p', x: 'a', y: 2, move: ['a'] },
    ], { vars: [{ name: 'a', value: 4, min: 0, max: 10, step: 0.1 }] });
    const root = mountVNode(host, createElement(View, { scene: drawing, hidden: false, zh: false, narrow: true, edit }));
    try {
      await settle();
      host.querySelector('[data-grip]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      expect(edit).toHaveBeenCalledOnce();
      expect(edit.mock.calls[0]![0].vars[0].value).toBeGreaterThan(4);
    } finally { root.unmount(); }
  });
});
