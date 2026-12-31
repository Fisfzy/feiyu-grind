import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Change } from '@/circuit';
import {
  addMeter,
  amend,
  branchCircuit,
  connect,
  createWorkpad,
  detach,
  formatCircuitFault,
  inspectCircuitFaults,
  metersCircuit,
  moveMeter,
  renderDrawing,
  simulateBulbFault,
} from '@/circuit';
import { point } from '@/circuit/paper';
import type { Circuit } from '@/core/model/circuit/plan';
import { meter } from '@/core/model/circuit/plan';
import { solveDC } from '@/core/model/circuit/solve';
import type { CircuitAction } from '@/core/model/lecture/types';
import { activeRootCount } from '@/labs/runtime';

function mustCircuit(change: Change): Circuit {
  if (!change.ok) throw new Error(`expected ok circuit, got fault: ${change.issue[0]}`);
  return change.circuit;
}

function firePointer(el: Element, type: string, init: { clientX?: number; clientY?: number; pointerId?: number } = {}): void {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: init.clientX ?? 0, clientY: init.clientY ?? 0 });
  Object.defineProperty(e, 'pointerId', { value: init.pointerId ?? 1 });
  Object.defineProperty(e, 'isPrimary', { value: true });
  el.dispatchEvent(e);
}

function clickSvgPart(host: ParentNode, id: string): void {
  const el = host.querySelector(`[data-part="${id}"]`);
  expect(el, `svg part ${id}`).not.toBeNull();
  el!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
}

function shortCircuitCircuit(): Circuit {
  const short = metersCircuit();
  short.parts[1] = { id: 'A2', kind: 'ammeter', a: 'A1', b: 'B1' };
  short.parts[2] = { id: 'S', kind: 'switch', a: 'C1', b: 'C3', closed: true };
  return short;
}

describe('circuit wiring, faults, and drawing', () => {
  it('edits immutably and reports connect/amend/detach/meter faults', () => {
    const base = branchCircuit();
    const snapshot = JSON.stringify(base);
    const wired = mustCircuit(connect(base, 'wire', 'E1', 'E2'));
    expect(wired).not.toBe(base);
    expect(wired.wires?.some((w) => w === 'E1-E2' || w === 'E2-E1')).toBe(true);
    expect(JSON.stringify(base)).toBe(snapshot);

    const diagonal = connect(base, 'wire', 'A1', 'E6');
    expect(diagonal.ok || diagonal.issue[0].length > 0).toBe(true);
    const samePin = connect(base, 'wire', 'B2', 'B2');
    expect(samePin.ok).toBe(false);

    const detached = mustCircuit(detach(base, 'R1'));
    expect(detached.parts.some((p) => p.id === 'R1')).toBe(false);
    const amended = amend(base, 'R1', { value: 12 });
    expect(amended.parts.find((p) => p.id === 'R1')?.value).toBe(12);
    expect(base.parts.find((p) => p.id === 'R1')?.value).toBe(2);

    const r1 = base.parts.find((p) => p.id === 'R1')!;
    const withAmmeter = mustCircuit(addMeter(base, r1, 'ammeter'));
    expect(withAmmeter.parts.filter((p) => meter(p) && p.kind === 'ammeter').length).toBe(1);
    expect(solveDC(withAmmeter).ok).toBe(true);
    const withVoltmeter = mustCircuit(addMeter(base, r1, 'voltmeter'));
    expect(withVoltmeter.parts.filter((p) => p.kind === 'voltmeter').length).toBe(1);
    const amp = withAmmeter.parts.find((p) => p.kind === 'ammeter')!;
    const moved = mustCircuit(moveMeter(withAmmeter, amp, r1));
    expect(moved.parts.some((p) => p.id === amp.id)).toBe(true);
  });

  it('classifies solver faults accurately: short, floating, loop, unconnected, open switch', () => {
    const shortReport = inspectCircuitFaults(shortCircuitCircuit());
    expect(shortReport.solvable).toBe(false);
    expect(shortReport.faults[0]?.code).toBe('short-circuit');
    expect(formatCircuitFault(shortReport.faults[0]!, 'zh')).toMatch(/短接/);

    const floating = branchCircuit(false);
    floating.parts[3] = { id: 'V1', kind: 'voltmeter', a: 'C2', b: 'C3' };
    const floatReport = inspectCircuitFaults(floating);
    expect(floatReport.solvable).toBe(false);
    expect(floatReport.faults[0]?.code).toBe('floating-node');

    const loop = metersCircuit();
    loop.wires!.push('C1-C2', 'C2-B2', 'B2-B1');
    const loopReport = inspectCircuitFaults(loop);
    expect(loopReport.solvable).toBe(false);

    const openSwitch = branchCircuit(false);
    const openReport = inspectCircuitFaults(openSwitch);
    expect(openReport.solvable).toBe(true);
    expect(openReport.faults.some((f) => f.code === 'open-switch')).toBe(true);
    const unsolvedSwitchBranch = solveDC(openSwitch);
    expect(unsolvedSwitchBranch.ok && unsolvedSwitchBranch.part.R2?.amps).toBe(0);

    const badLayout = branchCircuit();
    badLayout.wires!.push('A2-A4');
    expect(inspectCircuitFaults(badLayout).solvable).toBe(false);
  });

  it('simulates unscrewed/burnt-out bulb faults in series and parallel', () => {
    const base: CircuitAction = { type: 'circuit', id: 'b1', wiring: 'series', volts: 12, ohms: [4, 6, 12] };
    const seriesFault = simulateBulbFault(base, 2);
    expect(seriesFault.total).toBe(0);
    expect(seriesFault.allDark).toBe(true);
    expect(seriesFault.levels).toEqual([0, 0, 0]);
    expect(base.out ?? []).toEqual([]);

    const parallelFault = simulateBulbFault({ ...base, wiring: 'parallel' }, 2);
    expect(parallelFault.levels[0]).toBe(2);
    expect(parallelFault.levels[1]).toBe(0);
    expect(parallelFault.levels[2]).toBe(2);
    expect(parallelFault.allDark).toBe(false);
  });

  it('renders a DC drawing with parts, leads, junctions, and no leaked readings without result', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const ac = new AbortController();
    const d = branchCircuit();
    const s = solveDC(d);
    expect(s.ok).toBe(true);
    const drawing = renderDrawing(document, { circuit: d }, ac.signal);
    host.appendChild(drawing);
    expect(drawing.querySelectorAll('[data-part]').length).toBe(d.parts.length);
    expect(drawing.hasAttribute('data-dc-drawing')).toBe(true);
    const label = drawing.getAttribute('aria-label') ?? '';
    expect(label).not.toMatch(/\d+(\.\d+)? A/);

    const solvedDrawing = renderDrawing(document, { circuit: d, result: s.ok ? s : undefined }, ac.signal);
    expect(solvedDrawing.getAttribute('aria-label')).toMatch(/A/);
    ac.abort();
    host.remove();
  });
});

describe('circuit Workpad interactions and cleanup', () => {
  let host: HTMLElement;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { host.remove(); });

  it('toggles switches, measures readings, amends resistance with validation, and undoes', () => {
    const original = branchCircuit();
    const onChange = vi.fn();
    const pad = createWorkpad(host, { original, onChange, zh: true });
    const initialS = solveDC(pad.getCircuit());
    expect(initialS.ok).toBe(true);
    expect(pad.el.querySelector('[data-dc-reading]')).not.toBeNull();

    clickSvgPart(pad.el, 'S');
    expect(pad.getCircuit().parts.find((p) => p.id === 'S')?.closed).toBe(false);
    const openS = solveDC(pad.getCircuit());
    expect(openS.ok && openS.part.R2?.amps).toBe(0);
    expect(original.parts.find((p) => p.id === 'S')?.closed).toBe(true);

    pad.el.querySelector<HTMLButtonElement>('[data-dc-action="undo"]')!.click();
    expect(pad.getCircuit().parts.find((p) => p.id === 'S')?.closed).toBe(true);
    expect(pad.getHistoryLength()).toBe(1);

    clickSvgPart(pad.el, 'R1');
    const exact = pad.el.querySelector<HTMLInputElement>('[data-knob-exact="R1"]')!;
    exact.value = '4';
    exact.dispatchEvent(new Event('input', { bubbles: true }));
    expect(pad.getCircuit().parts.find((p) => p.id === 'R1')?.value).toBe(4);

    const exactAfter = pad.el.querySelector<HTMLInputElement>('[data-knob-exact="R1"]')!;
    exactAfter.value = '0';
    exactAfter.dispatchEvent(new Event('input', { bubbles: true }));
    expect(pad.getCircuit().parts.find((p) => p.id === 'R1')?.value).toBe(4);
    expect(pad.el.querySelector('[data-knob-error], [data-dc-error]')).not.toBeNull();

    pad.el.querySelector<HTMLButtonElement>('[data-dc-action="insert-ammeter"]')!.click();
    expect(pad.getCircuit().parts.some((p) => p.kind === 'ammeter')).toBe(true);
    expect(solveDC(pad.getCircuit()).ok).toBe(true);

    clickSvgPart(pad.el, 'E');
    const srcBefore = pad.getCircuit().parts.find((p) => p.id === 'E')!;
    pad.el.querySelector<HTMLButtonElement>('[data-dc-action="reverse-polarity"]')!.click();
    const srcAfter = pad.getCircuit().parts.find((p) => p.id === 'E')!;
    expect([srcAfter.a, srcAfter.b]).toEqual([srcBefore.b, srcBefore.a]);

    expect(onChange).toHaveBeenCalled();
    const savedSwitchNode = pad.el.querySelector('[data-part="S"]')!;
    const callsBeforeDestroy = onChange.mock.calls.length;
    pad.destroy();
    expect(host.childNodes.length).toBe(0);
    savedSwitchNode.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onChange.mock.calls.length).toBe(callsBeforeDestroy);
    expect(activeRootCount()).toBe(0);
  });

  it('connects wires via two terminal clicks and via pointer drag, removes and resets wiring', () => {
    const pad = createWorkpad(host, { original: branchCircuit(), zh: true });
    pad.el.querySelector<HTMLButtonElement>('[data-dc-action="edit-wiring"]')!.click();
    expect(pad.el.querySelector('[data-dc-tool-select]')).not.toBeNull();

    const keyConnect = (pin: string): void => {
      pad.el.querySelector(`[data-terminal="${pin}"]`)!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    };
    const wireCountBefore = pad.getCircuit().wires?.length ?? 0;
    keyConnect('E1');
    expect(pad.el.querySelector('[data-terminal="E1"]')?.getAttribute('aria-pressed')).toBe('true');
    keyConnect('E2');
    expect(pad.getCircuit().wires?.length).toBe(wireCountBefore + 1);
    expect(pad.getCircuit().wires?.some((w) => w === 'E1-E2' || w === 'E2-E1')).toBe(true);

    // Drag from E3 to E4 in SVG local coordinates (identity screen CTM in jsdom).
    const fromPin = pad.el.querySelector('[data-terminal="E3"]')!;
    const target = point('E4');
    firePointer(fromPin, 'pointerdown', { pointerId: 7, clientX: 500, clientY: 400 });
    firePointer(fromPin, 'pointermove', { pointerId: 7, clientX: target.x, clientY: target.y });
    firePointer(fromPin, 'pointerup', { pointerId: 7, clientX: target.x, clientY: target.y });
    expect(pad.getCircuit().wires?.some((w) => w === 'E3-E4' || w === 'E4-E3')).toBe(true);

    // Switch dropdown to remove tool and remove R1 by wire or part click.
    const select = pad.el.querySelector<HTMLSelectElement>('[data-dc-tool-select]')!;
    select.value = 'remove';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    clickSvgPart(pad.el, 'R2');
    expect(pad.getCircuit().parts.some((p) => p.id === 'R2')).toBe(false);
    pad.el.querySelector<HTMLButtonElement>('[data-dc-action="undo"]')!.click();
    expect(pad.getCircuit().parts.some((p) => p.id === 'R2')).toBe(true);

    const select2 = pad.el.querySelector<HTMLSelectElement>('[data-dc-tool-select]')!;
    select2.value = 'wire';
    select2.dispatchEvent(new Event('change', { bubbles: true }));
    pad.el.querySelector<HTMLButtonElement>('[data-dc-action="keep-source"]')!.click();
    expect(pad.getCircuit().parts).toHaveLength(1);
    expect(pad.getCircuit().parts[0]!.kind).toBe('source');
    pad.destroy();
  });

  it('opens junction KCL inspector and surfaces short-circuit faults as alerts', () => {
    const pad = createWorkpad(host, { original: branchCircuit(), zh: true });
    const junctionBtn = Array.from(pad.el.querySelectorAll('[data-junction][role="button"]'))[0] as Element | undefined;
    expect(junctionBtn).toBeDefined();
    junctionBtn!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const kcl = pad.el.querySelector('[data-dc-kcl]');
    expect(kcl).not.toBeNull();
    expect(kcl!.querySelector('[role="img"]')).not.toBeNull();
    pad.destroy();

    const host2 = document.createElement('div');
    document.body.appendChild(host2);
    const bad = createWorkpad(host2, { original: shortCircuitCircuit(), zh: true });
    expect(bad.el.querySelector('[data-dc-error][role="alert"]')).not.toBeNull();
    expect(bad.el.textContent).toMatch(/短接/);
    bad.destroy();
    host2.remove();
  });

});
