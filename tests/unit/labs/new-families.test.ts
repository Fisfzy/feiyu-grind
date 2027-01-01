import { describe, expect, it } from 'vitest';

import { guideNames } from '@/core/model/lecture/labs/bjtguide-principles';
import { analogNeed, analogOffers, changedCircuit, compatibleAnalog } from '@/core/model/lecture/physics/analog';
import { scaleOf } from '@/core/model/lecture/physics/prediction';
import { experimentFacts } from '@/core/model/lecture/physics/registry';
import { boardSpec, defaultAction, initialParams, modelOf, mountLabScene, studies } from '@/labs';
import { activeRootCount } from '@/labs/runtime';
import { createLabBench } from '@/views/labs/LabBench';

describe('native experiment scenes', () => {
  it.each(['atpcoupling', 'aminocharge', 'ceequiv', 'pidclamp', 'polarcell', 'slidercrank', 'halfrect', 'bypassmux'])(
    'conceals %s before a prediction and reveals the marker on the same scene',
    (name) => {
      const host = document.createElement('div');
      const p = initialParams(name)!;
      const spec = modelOf(name)!;
      const forecast = studies[name]!.forecast!;
      const axis = scaleOf(name, p)!;
      const t = spec.duration(p);
      const marker = { phase: 'place' as const, axis, value: axis.start, timed: false, describe: String, label: forecast.en };
      const scene = mountLabScene(host, { name, p, t, marker, compact: true, zh: false });
      try {
        expect(scene.el.querySelector('[data-answer], [data-result]')).toBeNull();
        scene.update({ marker: { ...marker, phase: 'done' }, compact: false, zh: true });
        expect(scene.el.querySelector('[data-answer]')).not.toBeNull();
        expect(scene.el.textContent).not.toMatch(/NaN|Infinity|undefined/);
      } finally {
        scene.unmount();
      }
      expect(host.childNodes).toHaveLength(0);
      expect(activeRootCount()).toBe(0);
    },
  );

  it('renders every BJT configuration in both languages and responds to a keyboard choice', () => {
    const host = document.createElement('div');
    const scene = mountLabScene(host, { name: 'bjtguide', p: { mode: 0 }, t: 6 });
    try {
      expect(guideNames).toHaveLength(14);
      for (const [mode, labels] of guideNames.entries()) {
        for (const zh of [true, false]) {
          scene.update({ p: { mode }, zh, compact: zh });
          expect(scene.el.querySelector('[data-spot="view"]')?.textContent).toBe(labels[zh ? 0 : 1]);
          expect(scene.el.querySelector('[data-spot="rule"]')?.textContent).toBe(
            modelOf('bjtguide')!.sample({ mode }, 6, zh).metrics[2]!.value,
          );
        }
      }
    } finally {
      scene.unmount();
    }
    const bench = createLabBench(host, { name: 'bjtguide', zh: true });
    try {
      const next = bench.el.querySelectorAll('[data-choose="mode"]')[1]!;
      next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(bench.getState().params.mode).toBe(1);
      expect(bench.el.querySelector('[data-spot="view"]')?.textContent).toBe(guideNames[1]![0]);
    } finally {
      bench.destroy();
    }
    expect(activeRootCount()).toBe(0);
  });

  it('switches conducting bridge legs each half-cycle and retains the load polarity', () => {
    const host = document.createElement('div');
    const scene = mountLabScene(host, { name: 'signalguide', p: { mode: 5 }, t: 0 });
    try {
      for (const [t, legs] of [[1, ['1', '2']], [3, []], [5, ['3', '4']]] as const) {
        scene.update({ t });
        expect(Array.from(scene.el.querySelectorAll('[data-leg][data-live="true"]'), (leg) => leg.getAttribute('data-leg'))).toEqual(legs);
        expect(Boolean(scene.el.querySelector('[data-load="down"]'))).toBe(legs.length > 0);
      }
      scene.update({ p: { mode: 2 }, t: 1 });
      expect(scene.el.querySelector('[data-source="via-rin-to-minus"]')).not.toBeNull();
      expect(scene.el.querySelector('[data-plus="ground"]')).not.toBeNull();
      scene.update({ p: { mode: 4 } });
      expect(scene.el.querySelector('[data-plus="source"]')).not.toBeNull();
      scene.update({ p: { mode: 6 } });
      expect(scene.el.querySelector('[data-feedback="minus"][data-return="wire"]')).not.toBeNull();
      expect(scene.el.querySelector('[data-unity="true"]')).not.toBeNull();
    } finally {
      scene.unmount();
    }
    expect(activeRootCount()).toBe(0);
  });
});

describe('analog routing and physics facts', () => {
  it('keeps common-emitter bias, AC equivalents, and rectifier circuits distinct', () => {
    expect(analogOffers('共射电路交流等效', '共射电路交流等效 模电')).toContain('ceequiv');
    expect(analogNeed('画出共射电路的直流负载线和静态工作点', ['模电'])).toMatchObject({ guide: 'bjtguide', mode: 1 });
    expect(analogOffers('桥式整流加滤波电容', '桥式整流加滤波电容 模电')).toEqual(['rectcap']);
    expect(compatibleAnalog('halfrect', '桥式整流', '桥式整流 模电')).toBe(false);
    expect(changedCircuit('半波整流', '画桥式整流')).toBe('half-wave rectification');
    expect(changedCircuit('反相放大器', '画同相放大器')).toBe('inverting amplifier');
    expect(analogNeed('画出用户反馈通路', ['绩效评价'])).toBeUndefined();
  });

  it('keeps unspecified limits and mass out of the reported givens', () => {
    const action = defaultAction('projectile');
    const trajectory = { ...action, params: action.params!.filter(({ key }) => key !== 'mass') };
    expect(boardSpec(trajectory)!.controls.map(({ key }) => key)).not.toContain('mass');
    expect(experimentFacts(trajectory)).not.toMatch(/mass=|Weight=/);
    expect(boardSpec(action)).toBe(modelOf('projectile'));
    expect(experimentFacts(defaultAction('halfrect', { ...initialParams('halfrect'), hz: 0, rl: 0 }))).toContain('hz not specified');
    expect(experimentFacts(defaultAction('invamp', { ...initialParams('invamp'), limit: 5, neg: 3 }))).toContain('output limits=[-3, +5]V');
  });
});
