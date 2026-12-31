import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { mountLabScene } from '@/labs/mount';
import { defaultAction, LAB_CATALOG, LAB_COUNT, settings, stopTime, verifyLabRegistry } from '@/labs/registry';
import { activeRootCount } from '@/labs/runtime';

describe('lab scene native rendering', () => {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  afterAll(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });

  it('registers exactly 426 labs with complete metadata and scenes', () => {
    expect(verifyLabRegistry()).toEqual([]);
    expect(LAB_CATALOG.length).toBe(426);
    expect(LAB_COUNT).toBe(426);
  });

  it('renders and updates every registered scene, mounts native canvas elements, and cleans up DOM', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const failures: string[] = [];
    const canvasModels: string[] = [];
    try {
      for (const entry of LAB_CATALOG) {
        const spec = entry.spec;
        const action = defaultAction(entry.name);
        const p = settings(spec, action);
        const end = stopTime(action, p, spec);
        const container = document.createElement('div');
        host.appendChild(container);
        try {
          const handle = mountLabScene(container, { name: entry.name, p, t: 0, zh: true, compact: false });
          const countAtStart = handle.el.querySelectorAll('*').length;
          if (handle.el.querySelector('canvas')) canvasModels.push(entry.name);
          const dStart = Array.from(handle.el.querySelectorAll('path[d]')).map((n) => n.getAttribute('d') ?? '').join(' ');
          handle.update({ t: end, still: true });
          const countAtEnd = handle.el.querySelectorAll('*').length;
          if (countAtStart === 0 || countAtEnd === 0) failures.push(`${entry.name}: empty (${countAtStart}/${countAtEnd})`);
          if (/NaN|undefined/.test(dStart)) failures.push(`${entry.name}: NaN/undefined in path d at start`);
          handle.unmount();
          if (container.childNodes.length !== 0) failures.push(`${entry.name}: dom not cleared`);
        } catch (err) {
          failures.push(`${entry.name}: ${(err as Error).stack ?? String(err)}`);
        }
        container.remove();
      }
    } finally {
      host.remove();
    }
    expect(failures.slice(0, 8)).toEqual([]);
    expect(canvasModels.length).toBeGreaterThan(0);
  }, 120_000);

  it('supports compact 400px layout and bilingual labels across all five families', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const sample = LAB_CATALOG.filter((_, i) => i % 8 === 0);
    for (const entry of sample) {
      for (const zh of [false, true]) {
        const action = defaultAction(entry.name);
        const p = settings(entry.spec, action);
        const handle = mountLabScene(host, { name: entry.name, p, t: 0.3, zh, compact: true });
        expect(handle.el.getAttribute('viewBox')).toBe('0 0 400 400');
        expect(handle.el.querySelectorAll('text, foreignObject, path').length).toBeGreaterThan(0);
        handle.unmount();
      }
    }
    host.remove();
    expect(activeRootCount()).toBe(0);
  }, 60_000);
});
