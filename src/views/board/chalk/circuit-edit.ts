import { nominal, unitOf } from '@/core/model/lecture/chalk/circuit-net';
import { solve } from '@/core/model/lecture/chalk/circuit-solve';
import type { ChalkViewProps, Revise } from '@/core/model/lecture/chalk/types';
import type { CSSProperties } from '@/views/board/native';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useRef, useState } from '@/views/board/native';

import type { DiagramProps } from './circuit-parts';
import { blue, hot, ink, line, paper, sub } from './circuit-parts';
type Update = Omit<Revise, 'type' | 'target'>;
const control: CSSProperties = {
  font: 'inherit',
  fontSize: 14,
  border: '1px solid ' + line,
  borderRadius: 7,
  color: ink,
  padding: '5px 9px',
  background: paper,
  minHeight: 36,
  maxWidth: '100%',
};
const stack: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '6px 0' };
const fresh = (ids: string[], base: string) => {
  let k = 1;
  while (ids.includes(base + k)) k++;
  return base + k;
};
export function Edit({ d, props }: { d: DiagramProps; props: ChalkViewProps }) {
  const { zh, active: p, s } = d;
  const { scene, edit } = props;
  const [warning, warn] = useState('');
  const [a, endA] = useState(p.a),
    [b, endB] = useState(p.b);
  const anchor = useRef(p.value).current;
  const issue = (msg: string) => warn(msg.split(' / ')[zh ? 0 : 1] ?? msg);
  const nodes = s.net.nodes,
    id = p.id;
  const apply = (update: Update) => {
    try {
      const pending = scene.parts
        .filter((x) => !update.drop?.includes(x.id))
        .map((x) => ({ ...x, ...update.set?.find((change) => change.id === x.id) }));
      solve({ ...scene, parts: [...pending, ...(update.add ?? [])] });
      warn('');
      edit?.(update);
    } catch (e) {
      issue(e instanceof Error ? e.message : '');
    }
  };
  const tweak = (value: number) => apply({ set: [{ id, value }] });
  const valid = Number.isFinite;
  const signed = p.kind === 'source' || p.kind === 'current';
  const scale = Math.abs(anchor) || 1;
  const min = signed ? -2 * scale : p.kind === 'diode' ? 0 : scale / 100;
  const max = 2 * scale;
  const name = unitOf(p.kind);
  const ids = scene.parts.map((part) => part.id);
  function series() {
    const r = fresh(ids, 'R'),
      pin = fresh(nodes, 'J');
    apply({ add: [{ id: r, kind: 'resistor', a: pin, b: p.b, value: p.value }], set: [{ id, b: pin }], focus: [r] });
  }
  function shunt() {
    const r = fresh(ids, 'R');
    apply({ add: [{ id: r, kind: 'resistor', a: p.a, b: p.b, value: p.value }], focus: [r] });
  }
  return _jsxs('div', {
    style: { marginTop: 7, fontSize: 14 },
    children: [
      ['resistor', 'lamp', 'source', 'current', 'capacitor', 'diode'].includes(p.kind) &&
        _jsxs('div', {
          style: stack,
          children: [
            _jsxs('label', {
              style: { display: 'inline-flex', alignItems: 'center', gap: 5, color: sub },
              children: [
                _jsx('span', { children: id }),
                _jsx(
                  'input',
                  {
                    type: 'number',
                    step: 'any',
                    value: p.value,
                    'aria-label': id + ' / ' + name,
                    style: { ...control, width: '9ch', paddingInline: 5, textAlign: 'center' },
                    onKeyDown: (e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      } else if (e.key === 'Escape') e.currentTarget.value = String(p.value);
                    },
                    onBlur: (e) => {
                      const n = e.currentTarget.valueAsNumber;
                      if (valid(n) && n !== p.value) tweak(n);
                      e.currentTarget.value = String(p.value);
                    },
                  },
                  p.value,
                ),
                _jsx('span', { children: name }),
              ],
            }),
            _jsx('input', {
              type: 'range',
              min: Math.min(min, p.value),
              max: Math.max(max, p.value),
              step: 'any',
              value: p.value,
              'aria-label': (zh ? '调节 ' : 'Vary ') + id,
              'aria-valuetext': nominal(p, zh),
              onChange: (e) => tweak(Number(e.currentTarget.valueAsNumber.toPrecision(4))),
              style: { accentColor: blue, width: 98, flex: '1 0 96px', minHeight: 30, margin: 0 },
            }),
          ],
        }),
      p.kind === 'switch' &&
        _jsxs('button', {
          type: 'button',
          style: control,
          onClick: () => apply({ set: [{ id, closed: !p.closed }] }),
          children: [zh ? (p.closed ? '断开 ' : '闭合 ') : p.closed ? 'Open ' : 'Close ', id],
        }),
      p.kind !== 'opamp' &&
        _jsxs('details', {
          children: [
            _jsxs('summary', {
              style: { cursor: 'pointer', color: sub, padding: '8px 0' },
              children: [zh ? '改接线' : 'Rewire', ' \u00B7 ', id],
            }),
            _jsxs('div', {
              style: stack,
              children: [
                [a, b].map((node, k) =>
                  _jsxs(
                    'label',
                    {
                      style: { display: 'inline-flex', alignItems: 'center', gap: 4 },
                      children: [
                        _jsx('span', { children: k === 0 ? 'a' : 'b' }),
                        _jsx('select', {
                          'aria-label': id + (k === 0 ? ' a' : ' b'),
                          value: node,
                          style: control,
                          onChange: (e) => (k === 0 ? endA : endB)(e.currentTarget.value),
                          children: nodes.map((v) => _jsx('option', { value: v, children: v }, v)),
                        }),
                      ],
                    },
                    k,
                  ),
                ),
                _jsx('button', {
                  type: 'button',
                  style: control,
                  onClick: () => apply({ set: [{ id, a, b }] }),
                  children: zh ? '接好' : 'Connect',
                }),
              ],
            }),
            p.kind === 'resistor' &&
              _jsxs('div', {
                style: stack,
                children: [
                  _jsx('button', {
                    type: 'button',
                    style: control,
                    onClick: series,
                    children: zh ? '串联同值电阻' : 'Add equal R in series',
                  }),
                  _jsx('button', {
                    type: 'button',
                    style: control,
                    onClick: shunt,
                    children: zh ? '并联同值电阻' : 'Add equal R in parallel',
                  }),
                  _jsx('button', {
                    type: 'button',
                    style: control,
                    onClick: () => apply({ drop: [id], focus: [] }),
                    children: zh ? '移除' : 'Remove',
                  }),
                ],
              }),
          ],
        }),
      warning && _jsx('div', { role: 'alert', style: { color: hot }, children: warning }),
    ],
  });
}
