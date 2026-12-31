import type { Circuit } from '@/core/model/circuit/plan';
import type { Solved } from '@/core/model/circuit/solve';
import { solveDC } from '@/core/model/circuit/solve';
import type { CircuitState } from '@/core/model/lecture/circuit';
import { circuitStart, levelOf, solve } from '@/core/model/lecture/circuit';
import type { CircuitAction } from '@/core/model/lecture/types';

export type CircuitFaultCode =
  | 'short-circuit'
  | 'zero-resistance-loop'
  | 'floating-node'
  | 'unconnected-terminals'
  | 'ill-conditioned'
  | 'wiring-layout'
  | 'open-switch'
  | 'invalid-topology';

export interface CircuitFault {
  readonly code: CircuitFaultCode;
  readonly zh: string;
  readonly en: string;
  readonly fatal: boolean;
}

export interface CircuitFaultReport {
  readonly solvable: boolean;
  readonly faults: readonly CircuitFault[];
  readonly result?: Solved;
}

function classifyIssue(issue: readonly [string, string]): CircuitFault {
  const text = `${issue[0]} ${issue[1]}`;
  const make = (code: CircuitFaultCode, fatal = true): CircuitFault => ({ code, zh: issue[0], en: issue[1], fatal });
  if (/短接|Short circuit/i.test(text)) return make('short-circuit');
  if (/零电阻环|ideal wire loop/i.test(text)) return make('zero-resistance-loop');
  if (/悬空|Floating node/i.test(text)) return make('floating-node');
  if (/没有接好|Unconnected terminals/i.test(text)) return make('unconnected-terminals');
  if (/阻值相差|Ill-conditioned/i.test(text)) return make('ill-conditioned');
  if (/重叠|穿过|拐弯|落在.*中间|connect two distinct|overlap|crosses|routing/i.test(text)) return make('wiring-layout');
  return make('invalid-topology');
}

/** Runs the DC solver plus topology inspection and labels faults in both languages. */
export function inspectCircuitFaults(circuit: Circuit): CircuitFaultReport {
  const solved = solveDC(circuit);
  const faults: CircuitFault[] = [];
  if (!solved.ok) {
    faults.push(classifyIssue(solved.issue));
  } else {
    for (const p of circuit.parts) {
      if (p.kind === 'switch' && p.closed === false) {
        faults.push({
          code: 'open-switch',
          zh: `${p.id} 处于断开状态，所在支路电流为 0。`,
          en: `${p.id} is open; branch current is 0.`,
          fatal: false,
        });
      }
    }
  }
  return {
    solvable: solved.ok,
    faults,
    ...(solved.ok ? { result: solved } : {}),
  };
}

export function formatCircuitFault(fault: CircuitFault, locale: 'zh' | 'en'): string {
  return locale === 'zh' ? fault.zh : fault.en;
}

/** Models an unscrewed / burnt-out lamp (`out` is 1-based) in a series/parallel bulb board. */
export function simulateBulbFault(action: CircuitAction, bulbNumber: number): {
  state: CircuitState;
  lamps: ReturnType<typeof solve>['lamps'];
  levels: (0 | 1 | 2)[];
  total: number;
  allDark: boolean;
} {
  const currentOut = action.out ?? [];
  const out = currentOut.includes(bulbNumber) ? currentOut : [...currentOut, bulbNumber];
  const state: CircuitState = { ...circuitStart(action), out };
  const solved = solve(action.ohms, state);
  return {
    state,
    lamps: solved.lamps,
    levels: solved.lamps.map(levelOf),
    total: solved.total,
    allDark: solved.total === 0,
  };
}
