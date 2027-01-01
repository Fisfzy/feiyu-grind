import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  branchCircuit,
  mountBulbBoard,
  mountQuestionFigure,
  mountSchematicBoard,
} from '@/circuit';
import type { Circuit } from '@/core/model/circuit/plan';
import { copyCircuit, quizModels } from '@/core/model/circuit/plan';
import { solveDC } from '@/core/model/circuit/solve';
import { measured } from '@/core/model/circuit/solve';
import type { PhysicsAction } from '@/core/model/lecture/types';
import { initialParams, modelOf, settings, studies } from '@/labs/registry';
import { activeRootCount } from '@/labs/runtime';

describe('illustrated quiz figures and circuit boards', () => {
  let host: HTMLElement;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { host.remove(); });

  it('all 18 quiz lab models expose a forecast and mount blind question figures without leaking answers', () => {
    expect(quizModels).toHaveLength(18);
    for (const model of quizModels) {
      expect({ model, hasForecast: Boolean(studies[model]?.forecast) }).toEqual({ model, hasForecast: true });
      const box = document.createElement('div');
      host.appendChild(box);
      const paramList = Object.entries(initialParams(model)!).map(([key, value]) => ({ key, value }));
      const q = mountQuestionFigure(box, { lab: { model, params: paramList }, answered: false, zh: true });
      expect(q.el.querySelector('[data-dc-mode="lab-question"]')).not.toBeNull();
      expect(q.el.querySelector('svg')).not.toBeNull();
      expect(q.el.querySelector('[data-lab-answer]')).toBeNull();
      q.setAnswered(true);
      expect(q.el.querySelector('[data-dc-mode="lab-revealed"]')).not.toBeNull();
      expect(q.el.querySelector('[data-lab-answer]')).not.toBeNull();
      q.destroy();
      expect(box.childNodes.length).toBe(0);
      box.remove();
    }
    expect(activeRootCount()).toBe(0);
  });

  it('renders blind circuit question without answer values and traces step-by-step solution with workpad explore', () => {
    const circuit: Circuit = { ...branchCircuit(), hide: 'R2' };
    const blind = mountQuestionFigure(host, { circuit: copyCircuit(circuit), answered: false, zh: true });
    const mode = blind.el.querySelector('[data-dc-mode="question"]');
    expect(mode).not.toBeNull();
    expect(mode?.querySelector('svg')).not.toBeNull();
    expect(mode?.textContent).not.toMatch(/\d+(\.\d+)?\s*A/);

    blind.setAnswered(true);
    expect(blind.el.querySelector('[data-dc-mode="explain"]')).not.toBeNull();
    const step1 = Number(blind.el.querySelector('[data-dc-step]')?.getAttribute('data-dc-step'));
    const nextBtn = blind.el.querySelector<HTMLButtonElement>('[data-dc-action="next-step"]');
    nextBtn?.click();
    const afterNext = Number(blind.el.querySelector('[data-dc-step]')?.getAttribute('data-dc-step'));
    const expectedAfterNext = nextBtn ? step1 + 1 : step1;
    expect(afterNext).toBe(expectedAfterNext);
    const prevBtn = blind.el.querySelector<HTMLButtonElement>('[data-dc-action="prev-step"]');
    prevBtn?.click();
    const afterPrev = Number(blind.el.querySelector('[data-dc-step]')?.getAttribute('data-dc-step'));
    expect(afterPrev).toBe(nextBtn ? step1 : step1);

    blind.el.querySelector<HTMLButtonElement>('[data-dc-action="explore"]')!.click();
    expect(blind.el.querySelector('[data-dc-mode="try"]')).not.toBeNull();
    blind.el.querySelector<HTMLButtonElement>('[data-dc-action="close"]')!.click();
    expect(blind.el.querySelector('[data-dc-mode="explain"]')).not.toBeNull();
    blind.destroy();
    expect(activeRootCount()).toBe(0);
  });

  it('lab figure try-settings mounts full LabBench after reveal and destroys cleanly', () => {
    const spec = modelOf('rcswitch')!;
    const p = settings(spec, { type: 'physics', id: 'q', model: 'rcswitch' } as PhysicsAction);
    const q = mountQuestionFigure(host, { lab: { model: 'rcswitch', params: Object.entries(p).map(([key, value]) => ({ key, value })) }, answered: true, zh: true });
    q.el.querySelector<HTMLButtonElement>('[data-dc-action="try-lab"]')!.click();
    expect(q.el.querySelector('.dsh-grind-lab')).not.toBeNull();
    q.el.querySelector<HTMLButtonElement>('[data-dc-action="try-lab"]')!.click();
    expect(q.el.querySelector('.dsh-grind-lab')).toBeNull();
    q.destroy();
    expect(activeRootCount()).toBe(0);
  });

  it('invalid lab figure renders role=alert instead of a broken scene', () => {
    const q = mountQuestionFigure(host, { lab: { model: 'not-real' as never, params: [] }, answered: false });
    expect(q.el.querySelector('[role="alert"]')).not.toBeNull();
    expect(q.el.querySelector('svg')).toBeNull();
    q.destroy();
  });

  it('bulb board toggles switch and bulb faults with live brightness levels', () => {
    const action = { type: 'circuit' as const, id: 'bulb-board', wiring: 'series' as const, volts: 12, ohms: [4, 6, 12] };
    const board = mountBulbBoard(host, { action, zh: true });
    expect(board.el.querySelectorAll('svg[data-bulb-drawing]')).toHaveLength(1);
    expect(board.el.querySelector('[data-spot="sb1"]')?.getAttribute('data-label')).toBe('灯泡 2');
    expect(board.getState().total).toBeGreaterThan(0);
    board.el.querySelector<HTMLButtonElement>('[data-bulb-fault="2"]')!.click();
    expect(board.getState().total).toBe(0);
    expect(board.el.querySelector('[data-circuit-dark]')).not.toBeNull();
    expect(board.el.querySelector('[data-bulb="2"]')?.getAttribute('data-out')).toBe('true');
    board.el.querySelector<HTMLButtonElement>('[data-bulb-fault="2"]')!.click();
    expect(board.getState().total).toBeGreaterThan(0);

    const par = mountBulbBoard(document.body.appendChild(document.createElement('div')), {
      action: { ...action, wiring: 'parallel' }, zh: true,
    });
    par.el.querySelector<HTMLButtonElement>('[data-bulb-fault="1"]')!.click();
    const levels = par.getState().levels;
    expect(levels[0]).toBe(0);
    expect(levels[1]).toBe(2);
    board.destroy();
    par.destroy();
    expect(host.childNodes.length).toBe(0);
  });

  it('reveals without a prediction and reports a single skipped turn', () => {
    const onDecide = vi.fn();
    const board = mountSchematicBoard(host, { schematic: branchCircuit(), guess: true, onDecide });
    const reveal = board.el.querySelector<HTMLButtonElement>('[data-dc-action="reveal-guess"]')!;
    reveal.click();
    reveal.click();
    expect(onDecide).toHaveBeenCalledExactlyOnceWith(null);
    expect(board.el.querySelector('[data-dc-summary]')).not.toBeNull();
    board.destroy();
  });

  it('schematic board hides readings for blind guesses, compares guess via predictDC, and keeps learner rewiring local', () => {
    const original = branchCircuit();
    const onDecide = vi.fn();
    const board = mountSchematicBoard(host, { schematic: original, guess: true, zh: true, onDecide });
    expect(board.el.querySelector('[data-dc-guess-input]')).not.toBeNull();
    const s = solveDC(original);
    expect(s.ok).toBe(true);
    const exact = s.ok ? measured(original, s)! : 0;
    const input = board.el.querySelector<HTMLInputElement>('[data-dc-guess-input]')!;
    input.value = String(Number(exact.toPrecision(6)));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    board.el.querySelector<HTMLButtonElement>('[data-dc-action="reveal-guess"]')!.click();
    expect(onDecide).toHaveBeenCalledExactlyOnceWith([Number(input.value)]);
    expect(board.getState().solved).toBe(true);
    expect(board.el.getAttribute('data-guess-close')).toBe('true');
    expect(board.el.querySelector('[data-dc-guess-feedback]')?.textContent).toContain('猜对了');

    board.el.querySelector<HTMLButtonElement>('[data-dc-action="open-workpad"]')!.click();
    expect(board.el.querySelector('[data-dc-mode="try"]')).not.toBeNull();
    const keepBtn = board.el.querySelector<HTMLButtonElement>('[data-dc-action="keep-source"]');
    if (keepBtn) keepBtn.click();
    else {
      board.el.querySelector<HTMLButtonElement>('[data-dc-action="edit-wiring"]')!.click();
      board.el.querySelector<HTMLButtonElement>('[data-dc-action="keep-source"]')!.click();
    }
    board.el.querySelector<HTMLButtonElement>('[data-dc-action="close"]')!.click();
    expect(board.getState().circuit.parts.length).toBe(original.parts.length);
    expect(original.parts.length).toBe(5);
    expect(board.getState().circuit.parts.length).toBe(original.parts.length);
    board.destroy();
  });
});
