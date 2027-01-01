import { describe, expect, it } from 'vitest';

import {
  EXPECTED_LAB_COUNT,
  getLab,
  getLabScene,
  initialParams,
  LAB_CATALOG,
  LAB_COUNT,
  LAB_NAMES,
  listLabs,
  MODELS,
  PHYSICAL_COUNT,
  settings,
  SUBJECT_COUNT,
  subjects,
  verifyLabRegistry,
} from '@/labs/registry';

describe('lab registry integrity', () => {
  it('contains the exact 460 experiments with 24 physical and 436 subject models', () => {
    expect(LAB_COUNT).toBe(460);
    expect(EXPECTED_LAB_COUNT).toBe(460);
    expect(PHYSICAL_COUNT).toBe(24);
    expect(SUBJECT_COUNT).toBe(436);
    expect(Object.keys(MODELS)).toHaveLength(24);
    expect(Object.keys(subjects)).toHaveLength(436);
    expect(LAB_CATALOG).toHaveLength(460);
    expect(LAB_NAMES).toHaveLength(460);
    expect(new Set(LAB_NAMES).size).toBe(460);
    expect(verifyLabRegistry()).toEqual([]);
  });

  it('maps every lab to a distinct, callable scene component and never fabricates unknown scenes', () => {
    for (const entry of LAB_CATALOG) {
      const scene = getLabScene(entry.name);
      expect({ name: entry.name, isFn: typeof scene === 'function' }).toEqual({ name: entry.name, isFn: true });
      expect(entry.spec.controls.length).toBeGreaterThan(0);
      expect(entry.spec.sample(entry.spec ? initialParams(entry.name)! : {}, 0, true).metrics.length).toBeGreaterThan(0);
    }
    expect(getLabScene('definitely-missing-lab')).toBeUndefined();
    expect(getLab('definitely-missing-lab')).toBeUndefined();
  });

  it('filters by family and bilingual query and computes initial params via settings', () => {
    expect(listLabs({ family: 'fluids' }).every((e) => e.family === 'fluids')).toBe(true);
    const mathQuery = listLabs({ query: 'secant' });
    expect(mathQuery.some((e) => e.name === 'secant')).toBe(true);
    const entry = getLab('secant')!;
    expect(initialParams('secant')).toEqual(settings(entry.spec, { type: 'physics', id: 'x', model: 'secant' }));
  });
});
