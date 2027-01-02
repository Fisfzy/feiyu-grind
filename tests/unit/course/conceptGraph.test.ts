import { Component } from 'obsidian';
import { describe, expect, it } from 'vitest';

import type { GoalView } from '@/core/model/derive';
import { conceptLayers, renderConceptGraph } from '@/views/course/ConceptGraph';

function goal(): GoalView {
  return {
    goal: {} as GoalView['goal'],
    blueprint: null,
    phase: 'diagnosing',
    missingIntake: [],
    mapRev: 1,
    concepts: [
      { id: 'base', label: '基础', status: 'shown', probeCount: 1, evidence: [] },
      { id: 'next', label: '进阶', status: 'gap', probeCount: 0, evidence: [], blockedBy: ['base'] },
    ],
    edges: [{ from: 'base', to: 'next' }],
    probes: [],
    pendingProbe: null,
    unjudgedProbe: null,
    probeCount: 0,
    maxProbes: 5,
    diagnosisComplete: false,
    nextFocus: null,
  };
}

describe('ConceptGraph', () => {
  it('lays concepts into prerequisite layers and preserves data selectors', () => {
    expect(conceptLayers(goal())).toEqual([['base'], ['next']]);
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    renderConceptGraph({ parent, view: goal(), component: new Component() });
    expect(parent.querySelectorAll('[data-concept-id]')).toHaveLength(2);
    expect(parent.querySelector('[data-concept-edge="base->next"]')).not.toBeNull();
    expect(parent.querySelector('[data-section="concept-map"]')).not.toBeNull();
  });

  it('highlights upstream and downstream concepts on selection', () => {
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const component = new Component();
    component.load();
    renderConceptGraph({ parent, view: goal(), component });
    const mock = component as unknown as { debugState?: () => { domListeners: number } };
    expect(mock.debugState?.().domListeners).toBeGreaterThan(0);
    const base = parent.querySelector<SVGGElement>('[data-concept-id="base"]')!;
    expect(base.ownerDocument).toBe(document);
    expect(base.closest('[data-concept-id]')).toBe(base);
    base.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    expect(base.classList.contains('is-selected')).toBe(true);
    expect(parent.querySelector('[data-concept-id="next"]')?.classList.contains('is-blocked-highlight')).toBe(true);
    component.unload();
  });
});

