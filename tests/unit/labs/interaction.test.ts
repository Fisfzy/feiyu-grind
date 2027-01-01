import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { modelOf } from '@/core/model/lecture/physics/registry';
import { activeRootCount } from '@/labs/runtime';
import { createLabBench } from '@/views/labs/LabBench';
import { createLabsView } from '@/views/labs/LabsView';
import { renderExperimentPort } from '@/views/labs/renderExperiment';

function pressKey(el: Element, key: string, shiftKey = false): void {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
}

describe('lab workbench interactions', () => {
  let host: HTMLElement;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { host.remove(); });

  it.each([true, false])('labels the bench once per language without injecting CSS (zh=%s)', (zh) => {
    const spec = modelOf('secant')!;
    const bench = createLabBench(host, { name: 'secant', zh });
    expect(bench.el.querySelector('header strong')?.textContent).toBe(zh ? spec.title : spec.en);
    expect(bench.el.querySelector('header small')?.hasAttribute('hidden')).toBe(!zh);
    expect(bench.el.querySelector('.dt2-lab-stage .dt2-lab-drag')).not.toBeNull();
    expect(bench.el.querySelector('.dt2-lab-tools .dt2-btn')).not.toBeNull();
    expect(document.querySelector('[data-grind-labs-style]')).toBeNull();
    bench.destroy();
  });

  it('tunes parameters via slider and numeric input and updates metrics and readouts', () => {
    const bench = createLabBench(host, { name: 'secant', zh: true });
    const slider = bench.el.querySelector<HTMLInputElement>('[data-lab-param="point"]')!;
    expect(slider).not.toBeNull();
    const before = bench.getState().params.point;
    slider.value = String(Number(before) + 0.5);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(bench.getState().params.point).toBeCloseTo(Number(before) + 0.5);
    expect(bench.el.querySelector('[data-lab-metrics]')?.textContent?.length).toBeGreaterThan(0);
    bench.destroy();
    expect(host.childNodes.length).toBe(0);
    expect(activeRootCount()).toBe(0);
  });

  it('supports keyboard drag handles on the SVG via Hand context', () => {
    const bench = createLabBench(host, { name: 'secant', zh: true });
    const grab = bench.el.querySelector('[data-grab="stepX"]');
    expect(grab).not.toBeNull();
    const before = bench.getState().params.stepX!;
    pressKey(grab!, 'ArrowRight');
    expect(bench.getState().params.stepX).toBeGreaterThan(before);
    bench.destroy();
    expect(activeRootCount()).toBe(0);
  });

  it('places a prediction on the axis and reveals the answer mark', () => {
    const bench = createLabBench(host, { name: 'secant', zh: true });
    bench.el.querySelector<HTMLButtonElement>('[data-lab-action="predict"]')!.click();
    expect(bench.el.getAttribute('data-prediction')).toBe('choose');
    const axisEl = bench.el.querySelector('[data-guess-axis]');
    expect(axisEl).not.toBeNull();
    const v0 = bench.getState().predictionValue!;
    pressKey(axisEl!, 'ArrowRight');
    expect(bench.getState().predictionValue!).toBeGreaterThan(v0);
    bench.el.querySelector<HTMLButtonElement>('[data-lab-action="reveal"]')!.click();
    expect(bench.el.getAttribute('data-prediction')).toBe('done');
    expect(bench.el.querySelector('[data-answer]')).not.toBeNull();
    expect(bench.el.querySelector('[data-lab-prediction-result]')?.textContent).toContain('实际');
    bench.destroy();
  });

  it('compares A and B side by side and draws trace lines', () => {
    const bench = createLabBench(host, { name: 'projectile', zh: true });
    bench.el.querySelector<HTMLButtonElement>('[data-lab-action="compare"]')!.click();
    expect(bench.getState().comparing).toBe(true);
    expect(bench.el.querySelectorAll('.dt2-lab-stage[data-twin] > .dsh-grind-lab-twin')).toHaveLength(2);
    expect(bench.el.querySelectorAll('svg[data-setup]')).toHaveLength(2);
    expect(bench.el.querySelector('[data-lab-pair-summary]')?.textContent?.length).toBeGreaterThan(5);
    bench.el.querySelector<HTMLButtonElement>('[data-lab-action="compare"]')!.click();
    expect(bench.getState().comparing).toBe(false);
    expect(bench.el.querySelector('.dt2-lab-stage[data-twin]')).toBeNull();
    expect(bench.el.querySelectorAll('svg[data-setup]')).toHaveLength(0);
    bench.el.querySelector<HTMLButtonElement>('[data-lab-action="traces"]')!.click();
    expect(bench.el.querySelectorAll('[data-traces] [data-trace]').length).toBeGreaterThan(0);
    bench.destroy();
  });

  it('cancels animation frames and listeners on destroy', () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const bench = createLabBench(host, { name: 'spring', zh: true });
    bench.setPlaying(true);
    expect(raf).toHaveBeenCalled();
    bench.destroy();
    expect(cancel).toHaveBeenCalled();
    expect(activeRootCount()).toBe(0);
  });

  it('filters catalog in LabsView and serves the whiteboard renderExperiment port', () => {
    const view = createLabsView(host, { zh: true, initialModel: 'secant' });
    expect(host.querySelector('[data-lab-count]')?.getAttribute('data-lab-count')).toBe('460');
    expect(view.select('titration')).toBe(true);
    expect(view.getBench()?.getState().name).toBe('titration');
    expect(view.select('not-a-model')).toBe(false);
    view.destroy();

    const slot = document.createElement('div');
    host.appendChild(slot);
    const cleanup = renderExperimentPort(slot, {
      action: { type: 'physics', id: 'x', model: 'spring', params: [] } as never,
      elapsedMs: 0, durationMs: 0, zh: true,
      owner: {} as never,
    });
    expect(slot.querySelector('.dsh-grind-lab')).not.toBeNull();
    cleanup?.();
    expect(slot.childNodes.length).toBe(0);
    expect(activeRootCount()).toBe(0);
  });
});
