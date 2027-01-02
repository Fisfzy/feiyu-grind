import { describe, expect, it, vi } from 'vitest';

import type { Jot, JotChange } from '@/core/model/lecture/jots';
import { circledFromRegion } from '@/views/board/circle';
import { anchorJot, canPan, JotSaver, sheetJot } from '@/views/board/jots';
import { playbackPrefs, savePlaybackPrefs } from '@/views/board/prefs';

const box = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
const note = (id: string, text: string): Extract<Jot, { kind: 'text' }> =>
  ({ kind: 'text', id, at: 's1:0', color: 'ink', unit: 800, x: 425, y: 60, text });

describe('board selection and note placement', () => {
  it('recognizes whole words, tap targets and titles, ignoring controls and private jots', () => {
    const root = document.createElement('div');
    const title = root.appendChild(document.createElement('span'));
    title.dataset.titleAt = 's1:0';
    title.textContent = 'Lesson title';
    title.getBoundingClientRect = () => box(0, 0, 125, 20);
    const reply = root.appendChild(document.createElement('div'));
    reply.dataset.at = 's1:0/said';
    reply.getBoundingClientRect = () => box(0, 30, 250, 30);
    for (const [index, ch] of [...'alpha beta'].entries()) {
      const span = reply.appendChild(document.createElement('span'));
      span.dataset.u = String(index);
      span.textContent = ch;
      span.getBoundingClientRect = () => box(index * 10, 30, 10, 25);
    }
    const button = root.appendChild(document.createElement('button'));
    button.dataset.at = 's1:1';
    button.getBoundingClientRect = title.getBoundingClientRect;
    button.textContent = 'Do not copy';
    const circle = (x: number, y: number) => circledFromRegion(root, { x, y, width: 0, height: 0 });
    expect(circle(5, 5)?.words).toBe('Lesson title');
    expect(circle(25, 40)).toMatchObject({ at: 's1:0/said', spots: ['u0-4'], words: 'alpha' });
  });

  it.each(['s1:0/said', 's1:0:v'])('follows %s after reflow and ignores the active cursor', at => {
    const sheet = document.createElement('div');
    sheet.getBoundingClientRect = () => box(0, 0, 800, 900);
    const item = sheet.appendChild(document.createElement('div'));
    item.className = 'dsh-grind-wb-item';
    item.dataset.at = at;
    item.getBoundingClientRect = () => box(400, 40, 300, 200);
    const anchored = anchorJot(sheet, note('n', 'Hello'));
    expect(anchored.at).toBe(at);
    item.getBoundingClientRect = () => box(20, 280, 300, 200);
    expect(sheetJot(sheet, anchored)).toMatchObject({ x: 45, y: 300 });
  });

  it('pans from margins and diagram space without taking over writing, controls or lab targets', () => {
    const el = document.createElement('div');
    el.className = 'dsh-grind-wb-group-head';
    expect(canPan(el)).toBe(true);
    expect(canPan(el.appendChild(document.createElement('span')))).toBe(false);
    el.className = 'dsh-grind-wb-line';
    expect(canPan(el)).toBe(true);
    expect(canPan(el.appendChild(document.createElement('button')), true)).toBe(false);
    const svg = el.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    expect(canPan(svg)).toBe(true);
    svg.setAttribute('data-lab-miss', '');
    expect(canPan(svg)).toBe(false);
  });

  it('reflows a letter-anchored text jot inside its card and restores it on widening', () => {
    const sheet = document.createElement('div');
    sheet.getBoundingClientRect = () => box(0, 0, 800, 600);
    const item = sheet.appendChild(document.createElement('div'));
    item.className = 'dsh-grind-wb-item';
    item.dataset.at = 's1:0';
    let width = 400;
    item.getBoundingClientRect = () => box(10, 0, width, 120);
    const letter = item.appendChild(document.createElement('span'));
    letter.dataset.u = '4';
    letter.getBoundingClientRect = () => box(120, 20, 16, 20);
    const text = '这一句不能盖到右侧的图';
    const saved = { ...note('n', text), on: 'u4', x: 5, y: 16 };
    expect(sheetJot(sheet, saved)).toMatchObject({ x: 125, text });
    width = 136;
    expect(sheetJot(sheet, saved)).toMatchObject({ x: 14, text: '这一句不能盖到右\n侧的图' });
    width = 400;
    expect(sheetJot(sheet, saved)).toMatchObject({ x: 125, text });
    expect(saved).toMatchObject({ x: 5, text });
  });

  it('accepts only a literal boolean for the persisted cover', () => {
    const key = 'feiyu-grind:board-playback';
    try {
      localStorage.setItem(key, JSON.stringify({ closedBook: 'true', rate: 1.25 }));
      expect(playbackPrefs().closedBook).toBe(false);
      savePlaybackPrefs({ closedBook: true });
      savePlaybackPrefs({ pace: 'step' });
      expect(playbackPrefs()).toMatchObject({ pace: 'step', rate: 1.25, closedBook: true });
    } finally { localStorage.removeItem(key); }
  });

  it('shares a pending save with export and never drops replacements or undo', async () => {
    const batches: JotChange[] = [];
    let release!: () => void;
    const saver = new JotSaver(async batch => {
      batches.push(batch);
      if (batches.length === 1) await new Promise<void>(resolve => { release = resolve; });
    });
    saver.queue({ put: [note('a', 'Old'), note('b', 'Remove')], drop: [] });
    const saving = saver.flush();
    saver.queue({ put: [note('a', 'New')], drop: ['b'] });
    const exporting = saver.flush();
    release();
    await Promise.all([saving, exporting]);
    expect(batches).toHaveLength(2);
    expect(batches[1]).toEqual({ put: [note('a', 'New')], drop: ['b'] });
    expect(saver.dirty).toBe(false);
  });

  it('isolates bad edits and permits export after removing the rejected one', async () => {
    const save = vi.fn(async (batch: JotChange) => {
      if (batch.put.some(jot => jot.id === 'bad')) throw { code: 'validation' };
    });
    const saver = new JotSaver(save);
    saver.queue({ put: [note('bad', 'Rejected'), note('ok', 'OK')], drop: [] });
    await expect(saver.flush()).rejects.toThrow('Unsaved notes');
    expect(save).toHaveBeenCalledWith({ put: [note('ok', 'OK')], drop: [] });
    saver.queue({ put: [], drop: ['bad'] });
    await saver.flush();
    expect(saver.dirty).toBe(false);
  });

  it('works with blocked browser storage', () => {
    vi.stubGlobal('localStorage', undefined);
    try {
      savePlaybackPrefs({ pace: 'step', rate: 2, closedBook: true });
      expect(playbackPrefs()).toMatchObject({ pace: 'flow', rate: 1, closedBook: false });
    } finally { vi.unstubAllGlobals(); }
  });
});
