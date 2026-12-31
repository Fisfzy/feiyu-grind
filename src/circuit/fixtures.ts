import type { Circuit } from '@/core/model/circuit/plan';

const source = (b: string, value = 6) => ({ id: 'E', kind: 'source' as const, a: 'A1', b, value });
const r = (n: number, a: string, b: string, value: number) => ({ id: 'R' + n, kind: 'resistor' as const, a, b, value });

/** Parallel branch with switch S on branch R2. */
export function branchCircuit(closed = true): Circuit {
  return {
    parts: [source('A3'), r(1, 'A1', 'B1', 2), { id: 'S', kind: 'switch', a: 'C1', b: 'C2', closed },
      r(2, 'C2', 'C3', 3), r(3, 'D1', 'D3', 6)],
    wires: ['B1-D1', 'A3-D3'],
    nodes: [{ at: 'C1', name: 'A' }, { at: 'C3', name: 'B' }],
    find: { id: 'R3', quantity: 'current' },
  };
}

export function crossedCircuit(): Circuit {
  return {
    parts: [source('A4'), r(1, 'D3', 'B3', 6), r(2, 'E2', 'E4', 2), r(3, 'B1', 'B2', 3)],
    wires: ['A1-D1', 'D1-D3', 'B3-B2', 'B2-E2', 'A4-E4'],
    nodes: [{ at: 'B2', name: 'A' }, { at: 'D3', name: 'B' }],
    find: { id: 'R1', quantity: 'current' },
  };
}

export function bridgeCircuit(r4 = 6): Circuit {
  return {
    parts: [source('A3'), r(1, 'B1', 'B2', 2), r(2, 'B2', 'B3', 4), r(3, 'D1', 'D2', 3), r(4, 'D2', 'D3', r4),
      r(5, 'B2', 'D2', 5)],
    wires: ['A1-D1', 'A3-D3'],
    nodes: [{ at: 'B2', name: 'A' }, { at: 'D2', name: 'B' }],
    find: { id: 'R5', quantity: 'current' },
  };
}

export function metersCircuit(reverse = false): Circuit {
  return {
    parts: [source('A3'), r(1, 'A1', 'B1', 2), r(2, 'C1', 'C3', 4), { id: 'A1', kind: 'ammeter', a: 'B1', b: 'C1' },
      { id: 'V1', kind: 'voltmeter', a: reverse ? 'D3' : 'D1', b: reverse ? 'D1' : 'D3' }],
    wires: ['C1-D1', 'A3-D3'],
    find: { id: 'V1', quantity: 'voltage' },
  };
}

export function bulbsCircuit(): Circuit {
  return {
    parts: [source('A3'), { id: 'L1', kind: 'lamp', a: 'B1', b: 'B3', value: 12 },
      { id: 'L2', kind: 'lamp', a: 'D1', b: 'D3', value: 6 }, { id: 'S', kind: 'switch', a: 'B1', b: 'D1', closed: true }],
    wires: ['A1-B1', 'A3-D3'], find: { id: 'L2', quantity: 'power' },
  };
}

export const CIRCUIT_PRESETS: readonly { key: string; zh: string; en: string; circuit: Circuit }[] = [
  { key: 'branch', zh: '并联支路与开关', en: 'Parallel branches', circuit: branchCircuit() },
  { key: 'bridge', zh: '惠斯通电桥', en: 'Wheatstone bridge', circuit: bridgeCircuit() },
  { key: 'meters', zh: '电表测量', en: 'Meter readings', circuit: metersCircuit() },
  { key: 'bulbs', zh: '灯泡亮度与功率', en: 'Lamp power', circuit: bulbsCircuit() },
];
