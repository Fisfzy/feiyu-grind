import { pair, round, same } from '@/core/model/lecture/chalk/phasor-complex';
import { frequencyMax, frequencyMin, rlc, symbol } from '@/core/model/lecture/chalk/phasor-net';
import { clockEdit, insert } from '@/core/model/lecture/chalk/phasor-revise';
import { available } from '@/core/model/lecture/chalk/phasor-wire';
import type { Part } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import { blue, control, divider, hint, row, type Shared } from './phasor-ui';
function Numeric({ v, title, change }: { v: number; title: string; change: (x: number) => void }) {
  return _jsxs('label', {
    style: { display: 'grid', gap: 3, maxWidth: '100%' },
    children: [
      title,
      _jsx(
        'input',
        {
          type: 'number',
          step: 'any',
          style: { ...control, width: 112, cursor: 'text' },
          value: +v.toPrecision(13),
          onKeyDown: (e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          },
          onBlur: (e) => {
            const x = e.currentTarget.valueAsNumber;
            if (Number.isFinite(x) && x !== +v.toPrecision(13)) change(x);
            e.currentTarget.value = String(+v.toPrecision(13));
          },
        },
        v,
      ),
    ],
  });
}
function quantity(v: number) {
  const prefix = new Map([
    [0, ''],
    [-3, 'm'],
    [-6, 'μ'],
    [-9, 'n'],
    [-12, 'p'],
    [-15, 'f'],
    [3, 'k'],
    [6, 'M'],
    [9, 'G'],
  ]);
  const exp = (v > 0 && v < 0.1) || v >= 1000 ? 3 * Math.floor(Math.log10(v) / 3) : 0;
  return prefix.has(exp) ? { factor: 10 ** exp, label: prefix.get(exp)! } : { factor: 1, label: '' };
}
function Terminals({ d }: { d: Shared }) {
  const { active: e, edit, n, zh } = d,
    z = pair(zh);
  const [a, A] = useState(e.a),
    [b, B] = useState(e.b);
  const pinStyle = { ...control, width: 84, cursor: 'text' };
  return _jsxs('div', {
    style: { ...row, alignItems: 'end', paddingTop: 5 },
    children: [
      _jsxs('label', {
        children: [
          z('端点', 'Pin'),
          ' a ',
          _jsx('input', {
            style: pinStyle,
            value: a,
            maxLength: 24,
            onChange: (event) => A(event.currentTarget.value),
          }),
        ],
      }),
      _jsxs('label', {
        children: [
          z('端点', 'Pin'),
          ' b ',
          _jsx('input', {
            style: pinStyle,
            value: b,
            maxLength: 24,
            onChange: (event) => B(event.currentTarget.value),
          }),
        ],
      }),
      _jsxs('button', {
        type: 'button',
        style: control,
        disabled: !a || !b || a === b || (a === e.a && b === e.b),
        onClick: () => edit?.({ set: [{ id: e.id, a, b }] }),
        children: [z('改接', 'Reconnect'), ' ', e.id],
      }),
      e !== n.source &&
        _jsxs('button', {
          type: 'button',
          style: control,
          onClick: () => edit?.({ drop: [e.id], focus: [n.source.id] }),
          children: [z('移去', 'Remove'), ' ', e.id],
        }),
      _jsxs('div', { style: hint, children: [z('已有节点', 'Nodes'), ' \u00B7 ', n.nodes.join(' / ')] }),
    ],
  });
}
const types = { R: 'resistor', L: 'inductor', C: 'capacitor' } as const;
const choices = { R: ['Ω', 'kΩ', 'MΩ'], L: ['H', 'mH', 'μH'], C: ['F', 'mF', 'μF', 'nF', 'pF'] };
const factors: Record<string, number> = { k: 1e3, M: 1e6, m: 1e-3, μ: 1e-6, n: 1e-9, p: 1e-12 };
function More({ d }: { d: Shared }) {
  const { active: e, n, edit, scene, zh } = d;
  const z = pair(zh);
  const [kind, change] = useState<keyof typeof types>('R');
  const [unit, setUnit] = useState('Ω');
  const [value, input] = useState('');
  const [way, attach] = useState<'series' | 'parallel'>('parallel');
  function put() {
    const id = available(
      scene.parts.map((p) => p.id),
      kind,
    );
    const p: Part = { id, kind: types[kind], value: Number(value) * (factors[unit[0]!] ?? 1) };
    edit?.(insert(n, p, e.id, way));
  }
  return _jsxs('div', {
    style: { ...row, alignItems: 'end', paddingTop: 5 },
    children: [
      _jsxs('label', {
        style: { display: 'grid', gap: 3 },
        children: [
          z('接法', 'Connection'),
          _jsxs('select', {
            style: control,
            value: way,
            onChange: (a) => attach(a.target.value === 'series' ? 'series' : 'parallel'),
            children: [
              _jsx('option', { value: 'series', children: z('串入', 'Series') }),
              _jsx('option', { value: 'parallel', children: z('并上', 'Parallel') }),
            ],
          }),
        ],
      }),
      _jsxs('label', {
        style: { display: 'grid', gap: 3 },
        children: [
          z('元件', 'Part'),
          _jsxs('select', {
            style: control,
            value: kind,
            onChange: (a) => {
              const key = a.currentTarget.value as keyof typeof types;
              change(key);
              setUnit(key === 'R' ? 'Ω' : key === 'L' ? 'mH' : 'μF');
            },
            children: [
              _jsx('option', { value: 'R', children: z('电阻', 'R') }),
              _jsx('option', { value: 'L', children: z('电感', 'L') }),
              _jsx('option', { value: 'C', children: z('电容', 'C') }),
            ],
          }),
        ],
      }),
      _jsxs('label', {
        style: { display: 'grid', gap: 3 },
        children: [
          z('数值', 'Value'),
          _jsx('input', {
            type: 'number',
            style: { ...control, width: 90, cursor: 'text' },
            step: 'any',
            value: value,
            onChange: (ev) => input(ev.target.value),
          }),
        ],
      }),
      _jsxs('label', {
        style: { display: 'grid', gap: 3 },
        children: [
          z('单位', 'Unit'),
          _jsx('select', {
            style: control,
            value: unit,
            onChange: (a) => setUnit(a.target.value),
            children: choices[kind].map((u) => _jsx('option', { value: u, children: u }, u)),
          }),
        ],
      }),
      _jsxs('button', {
        type: 'button',
        style: control,
        disabled: !value || Number(value) <= 0 || n.edges.length >= 24,
        onClick: put,
        children: [z('接到', 'Connect to'), ' ', e.id],
      }),
    ],
  });
}
export function Editor({ d }: { d: Shared }) {
  const { active: e, n, edit, zh, select } = d,
    z = pair(zh);
  if (!edit) return null;
  const drive = e.kind === 'source' || e.kind === 'current';
  const q = quantity(e.value);
  const tune = (v: number) => edit(clockEdit(n, v));
  const fr = n.resonance?.hz;
  const type = drive ? (e.peak ? z('峰值', 'Peak') : z('有效值', 'RMS')) : e.id;
  return _jsxs('div', {
    style: { ...divider, display: 'grid', gap: 9, fontSize: 13 },
    children: [
      _jsxs('div', {
        style: { ...row, alignItems: 'end' },
        children: [
          _jsx(Numeric, { v: n.hz, title: z('频率 · Hz', 'Frequency · Hz'), change: tune }),
          _jsxs('label', {
            style: { display: 'grid', gap: 3, maxWidth: '100%' },
            children: [
              z('选择支路', 'Branch'),
              _jsx('select', {
                style: control,
                value: e.id,
                onChange: (a) => select(n.edges.find((p) => p.id === a.currentTarget.value)!),
                children: n.edges.map((p) => _jsx('option', { value: p.id, children: p.id }, p.id)),
              }),
            ],
          }),
          (drive || rlc(e)) &&
            _jsx(Numeric, {
              v: e.value / q.factor,
              title: type + ' · ' + q.label + symbol(e.kind),
              change: (v) => edit({ set: [{ id: e.id, value: v * q.factor }] }),
            }),
          drive &&
            _jsx(Numeric, {
              v: e.phase,
              title: z('初相 · °', 'Phase · °'),
              change: (phase) => edit({ set: [{ id: e.id, phase }] }),
            }),
          e.kind === 'switch' &&
            _jsx('button', {
              type: 'button',
              style: control,
              onClick: () => edit({ set: [{ id: e.id, closed: !e.closed }] }),
              children: e.closed ? z('断开', 'Open') : z('闭合', 'Close'),
            }),
        ],
      }),
      _jsxs('div', {
        style: row,
        children: [
          fr &&
            fr >= frequencyMin &&
            fr <= frequencyMax &&
            !same(fr, n.hz, 1e-12) &&
            n.mode !== 'sweep' &&
            _jsxs('button', {
              type: 'button',
              style: control,
              onClick: () => tune(fr),
              children: [z('调到谐振点', 'Resonance'), ' ', round(fr), ' Hz'],
            }),
          n.hz >= 2 * frequencyMin &&
            _jsx('button', { type: 'button', style: control, onClick: () => tune(n.hz / 2), children: 'f \u00F7 2' }),
          n.hz <= frequencyMax / 2 &&
            _jsx('button', { type: 'button', style: control, onClick: () => tune(n.hz * 2), children: 'f \u00D7 2' }),
        ],
      }),
      _jsxs('details', {
        children: [
          _jsxs('summary', {
            style: { color: blue, cursor: 'pointer' },
            children: [z('改接或增加支路', 'Rewire or add a branch'), ' \u00B7 ', e.id],
          }),
          _jsx(Terminals, { d: d }, e.id + ' ' + e.a + ' ' + e.b),
          _jsx(More, { d: d }),
        ],
      }),
    ],
  });
}
