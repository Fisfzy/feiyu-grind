import { describe, expect, it } from 'vitest';

import type { CourseId } from '@/contracts/ids';
import type { ReasoningEffort } from '@/contracts/settings';
import { AskEffortController, type PersistedAskEffort } from '@/core/lecture/effort';

const courseId = 'course-effort' as CourseId;

function persistence(initial: PersistedAskEffort[] = []) {
  let states = [...initial];
  return {
    load: () => states,
    save: (next: readonly PersistedAskEffort[]) => { states = [...next]; },
    states: () => states,
  };
}

describe('AskEffortController', () => {
  it('switches effort for an ask and restores it after completion', async () => {
    let current: ReasoningEffort = 'low';
    const calls: ReasoningEffort[] = [];
    const controller = new AskEffortController({
      getEffort: () => current,
      setEffort: (_id, effort) => { current = effort; calls.push(effort); },
    });
    await controller.withAsk(`${courseId}--l1`, 'high', async () => {
      expect(current).toBe('high');
      return 'done';
    });
    expect(current).toBe('low');
    expect(calls).toEqual(['high', 'low']);
  });

  it('keeps a manual effort change instead of restoring the old value', async () => {
    let current: ReasoningEffort = 'low';
    const controller = new AskEffortController({
      getEffort: () => current,
      setEffort: (_id, effort) => { current = effort; },
    });
    const handle = await controller.begin(`${courseId}--l1`, 'high');
    current = 'default';
    await controller.end(handle);
    expect(current).toBe('default');
  });

  it('recovers an interrupted persisted override', async () => {
    let current: ReasoningEffort = 'high';
    const store = persistence([{ courseId, original: 'low', override: 'high', token: 'saved' }]);
    const calls: ReasoningEffort[] = [];
    const controller = new AskEffortController({
      persistence: store,
      getEffort: () => current,
      setEffort: (_id, effort) => { current = effort; calls.push(effort); },
    });
    await controller.recover();
    expect(current).toBe('low');
    expect(calls).toEqual(['low']);
    expect(store.states()).toEqual([]);
  });
});

