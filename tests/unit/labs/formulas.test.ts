import { renderToString } from 'katex';
import { describe, expect, it } from 'vitest';

import { chord, sums } from '@/core/model/lecture/labs/math';
import { comparePosition, predictionFits, scaleOf } from '@/core/model/lecture/physics/prediction';
import { atEndWithinRoundoff, checkModel } from '@/core/model/lecture/physics/registry';
import type { Params } from '@/core/model/lecture/physics/types';
import type { PhysicsAction } from '@/core/model/lecture/types';
import { defaultAction, LAB_CATALOG, moments, settings, stopTime, studies } from '@/labs/registry';

describe('lab formula boundaries across all 426 models', () => {
  it('compiles all reference study TeX strings without errors', () => {
    for (const [name, study] of Object.entries(studies)) {
      expect({ name, hasSource: Boolean(study.source) }).toEqual({ name, hasSource: true });
      for (const formula of study.tex) {
        expect(renderToString(formula, { throwOnError: true })).toContain('katex');
      }
    }
  });

  it('produces finite, deterministic samples and traces at min, initial, and max boundaries and moment stops', () => {
    const failures: string[] = [];
    for (const entry of LAB_CATALOG) {
      const name = entry.name;
      const spec = entry.spec;
      const study = studies[name]!;
      for (const mode of ['min', 'initial', 'max'] as const) {
        const p: Params = Object.fromEntries(spec.controls.map((c) => [c.key, c[mode]]));
        const end = spec.duration(p);
        if (!(end > 0 && Number.isFinite(end))) {
          failures.push(`${name}/${mode}: bad duration ${end}`);
          continue;
        }
        const marks = moments(name, p, end);
        const pair = study.compare!(p);
        const changed = spec.controls.filter((c) => pair[c.key] !== p[c.key]);
        if (changed.length !== 1) failures.push(`${name}/${mode}: compare changed ${changed.length} controls`);
        const pairIssues = checkModel({ type: 'physics', id: 'try', model: name, params: Object.entries(pair).map(([key, value]) => ({ key, value })) });
        if (pairIssues.length) failures.push(`${name}/${mode}: pair invalid ${pairIssues.join(';')}`);
        for (const t of [0, end / 2, ...marks.map((m) => m.t), end]) {
          try {
            if (t < 0 || t > end + 1e-8) throw new Error(`time ${t} outside [0, ${end}]`);
            for (const line of study.traces ?? []) {
              const value = line.read(p, t);
              if (!Number.isFinite(value)) throw new Error(`trace ${line.key} non-finite at ${t}: ${value}`);
            }
            const sample = spec.sample(p, t, true);
            spec.sample(pair, 0, false);
            for (const metric of sample.metrics) {
              if (typeof metric.value === 'string' ? !metric.value.trim() : !Number.isFinite(metric.value)) {
                throw new Error(`metric ${metric.label} invalid at t=${t}: ${String(metric.value)}`);
              }
            }
            if (JSON.stringify(sample) !== JSON.stringify(spec.sample(p, t, true))) {
              throw new Error(`non-deterministic sample at t=${t}`);
            }
          } catch (err) {
            failures.push(`${name}/${mode}: ${(err as Error).message}`);
          }
        }
      }
    }
    expect(failures.slice(0, 12)).toEqual([]);
  }, 60_000);

  it('validates parameter ranges, prediction scales, and guess fitting at boundaries', () => {
    const predictionChecks: { model: string; minLtMax: boolean; stepPos: boolean; finite: boolean; fits: boolean; outsideFits: boolean; missClose: boolean }[] = [];
    for (const entry of LAB_CATALOG) {
      const spec = entry.spec;
      const p = Object.fromEntries(spec.controls.map((c) => [c.key, c.initial]));
      const baseAction = defaultAction(entry.name, p);
      expect({ model: entry.name, issues: checkModel(baseAction) }).toEqual({ model: entry.name, issues: [] });
      for (const c of spec.controls) {
        const margin = Math.max(Math.abs(c.min), Math.abs(c.max), c.step, 1) * 1e-3 + c.step;
        const below = { ...baseAction, params: [{ key: c.key, value: c.min - margin }] } as PhysicsAction;
        const above = { ...baseAction, params: [{ key: c.key, value: c.max + margin }] } as PhysicsAction;
        expect({ key: `${entry.name}.${c.key}`, bad: checkModel(below).length === 0 }).toEqual({ key: `${entry.name}.${c.key}`, bad: false });
        expect({ key: `${entry.name}.${c.key}`, bad: checkModel(above).length === 0 }).toEqual({ key: `${entry.name}.${c.key}`, bad: false });
      }
      const study = studies[entry.name];
      if (study?.forecast && spec.predictAt) {
        const action = { ...baseAction, guess: 'read', at: spec.predictAt } as PhysicsAction;
        if (!checkModel(action).length) {
          const scale = scaleOf(entry.name, settings(spec, action))!;
          const target = stopTime(action, p, spec);
          const value = study.forecast.read(p, target);
          const miss = value > (scale.max + scale.min) / 2 ? scale.min : scale.max;
          const missClose = Math.abs(value - miss) > 1e-9 * Math.max(1, Math.abs(value))
            ? comparePosition(action, [miss], 'zh').close
            : false;
          predictionChecks.push({
            model: entry.name,
            minLtMax: scale.min < scale.max,
            stepPos: scale.step > 0,
            finite: Number.isFinite(value),
            fits: predictionFits(action, [value]),
            outsideFits: predictionFits(action, [scale.max + Math.max(1, Math.abs(scale.max)) * 10]),
            missClose,
          });
        }
      }
    }
    expect(predictionChecks.length).toBeGreaterThan(0);
    expect(predictionChecks.filter((c) => !(c.minLtMax && c.stepPos && c.finite && c.fits && !c.outsideFits && !c.missClose))).toEqual([]);
  }, 30_000);

  it('aligns only roundoff-level end overshoot and solves exact calculus relationships', () => {
    const end = 2.5;
    expect(atEndWithinRoundoff(end + 2 * Number.EPSILON * end, end)).toBe(end);
    expect(atEndWithinRoundoff(end + 1e-6, end)).toBe(end + 1e-6);

    const secant = chord({ point: 1.5, stepX: 1 }, 0);
    expect(secant.slope).toBeCloseTo(2 * secant.a + secant.h);
    expect(secant.limit).toBeCloseTo(3);
    const nearZero = chord({ point: 1.5, stepX: 1e-7 }, 0);
    expect(nearZero.slope).toBeCloseTo(nearZero.limit, 6);

    const initialSum = sums({ endX: 2, parts: 100, sample: 0.5 }, 5);
    expect(initialSum.total).toBeGreaterThan(initialSum.left);
    expect(initialSum.total).toBeLessThan(initialSum.right);
    expect(initialSum.exact).toBeCloseTo(8 / 3);
  });
});
