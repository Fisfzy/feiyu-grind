import { mag, metric, pair, root2 } from '@/core/model/lecture/chalk/phasor-complex';
import { type Edge, type Mode } from '@/core/model/lecture/chalk/phasor-net';
import { amplitudeText, powerText, ratioName, transfer } from '@/core/model/lecture/chalk/phasor-report';
import { preview } from '@/core/model/lecture/chalk/phasor-revise';
import { branchAt, diagnosis, type Point, type Solution, solve } from '@/core/model/lecture/chalk/phasor-solve';
import type { ChalkViewProps, Revise } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useState } from '@/views/board/native';

import { Editor } from './phasor-edit';
import { Power } from './phasor-power';
import { Sum } from './phasor-sum';
import { FrequencyTrace } from './phasor-sweep';
import { blue, divider, hint, hot, ink, row, type Shared, tab, widthOf } from './phasor-ui';
import { Estimate, Waves } from './phasor-wave';
import { Diagram } from './phasor-wires';
function Details({ point, d }: { point: Point; d: Shared }) {
  const { n, active, zh } = d,
    z = pair(zh);
  const r = branchAt(n, point, active);
  const rel = transfer(n, point, active, zh);
  const ratio = active === n.source ? ratioName(n, point, zh) : undefined;
  return _jsxs('div', {
    style: { ...divider, display: 'grid', gap: 4 },
    'data-chalk-id': active.id,
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between' },
        children: [
          _jsx('span', { style: hint, children: z('有效值 · 余弦参考', 'RMS · cosine reference') }),
          _jsx('b', { style: { fontWeight: 550 }, children: amplitudeText(r.v, r.i) }),
        ],
      }),
      ratio && _jsx('div', { children: ratio }),
      rel && _jsx('div', { children: rel }),
      active === n.source &&
        (active.peak || active.sine) &&
        _jsxs('div', {
          style: hint,
          children: [
            active.peak && z('峰值除以 √2 得到有效值。', 'Divide the peak by √2 for RMS. '),
            active.sine && z('正弦改写成余弦时，初相角减去 90°。', 'Subtract 90° when rewriting sine as cosine.'),
          ],
        }),
      _jsxs('details', {
        children: [
          _jsx('summary', {
            style: { cursor: 'pointer', ...hint, color: blue },
            children: z('峰值、功率与节点电压', 'Peaks, power and node voltages'),
          }),
          _jsxs('div', {
            style: { display: 'grid', gap: 4, paddingTop: 6 },
            children: [
              _jsxs('div', {
                children: [
                  z('峰值', 'Peak'),
                  ' \u00B7 ',
                  metric(mag(r.v) * root2, 'V'),
                  ' \u00B7 ',
                  metric(mag(r.i) * root2, 'A'),
                ],
              }),
              _jsxs('div', {
                children: [
                  active === n.source ? z('向外供电', 'Delivered') : z('吸收', 'Absorbed'),
                  ' \u00B7 ',
                  powerText(r),
                ],
              }),
              point.test &&
                _jsx('div', {
                  style: hint,
                  children: z(
                    '这是单位测试源下的读数，实际功率还需要电源大小。',
                    'These readings use a unit test source. Real power needs the actual excitation.',
                  ),
                }),
              _jsxs('div', {
                style: hint,
                children: [z('节点电压有效值', 'Node voltage RMS'), ' \u00B7 ', n.reference, ' = 0 V'],
              }),
              _jsx('div', {
                style: row,
                children: Array.from(point.node, ([id, v]) =>
                  id !== n.reference ? _jsxs('span', { children: [id, ' \u00B7 ', metric(mag(v), 'V')] }, id) : null,
                ),
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function Instruments({ d, point, mode }: { d: Shared; point: Point; mode: Mode }) {
  const dual = mode !== 'wave' && d.w >= 574;
  const left = dual ? Math.floor((d.w - 24) * 0.49) : d.w,
    right = dual ? d.w - left - 24 : d.w;
  const compact = mode !== 'wave' && !dual;
  const r = branchAt(d.n, point, d.active);
  return _jsxs('div', {
    style: {
      ...divider,
      display: 'grid',
      gridTemplateColumns: dual ? `${left}px ${right}px` : 'minmax(0,1fr)',
      gap: dual ? 24 : 0,
      alignItems: 'center',
    },
    children: [
      mode === 'sweep' && _jsx('div', { children: _jsx(FrequencyTrace, { ...d, w: left }) }),
      mode === 'power' && _jsx('div', { children: _jsx(Power, { ...d, w: left, r: r }) }),
      mode === 'sum' && _jsx('div', { children: _jsx(Sum, { ...d, point: point, w: left }) }),
      _jsx('div', { style: compact ? divider : undefined, children: _jsx(Waves, { ...d, w: right, r: r }) }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  const { scene, zh, hidden } = props,
    z = pair(zh);
  const { ref, w } = widthOf(props.narrow);
  const [selected, choose] = useState<string>();
  const [display, setMode] = useState<Mode>();
  const [error, warn] = useState<string>();
  useEffect(() => {
    choose(undefined);
    warn(undefined);
  }, [scene.id, scene.focus?.join(' ')]);
  useEffect(() => {
    setMode(undefined);
  }, [scene.id, scene.parts.find((p) => p.kind === 'frequency')?.mode, !!props.edit]);
  let s: Solution;
  try {
    s = solve(scene);
  } catch (e) {
    return _jsx('div', {
      role: 'alert',
      children: e instanceof Error ? e.message : z('请检查交流参数。', 'Check the AC inputs.'),
    });
  }
  const { net: n, state } = s;
  const mode = display ?? n.mode;
  const active = n.edges.find((p) => p.id === selected) ?? n.target;
  function select(p: Edge) {
    choose(p.id);
    props.pick?.(p.id);
  }
  function edit(delta: Omit<Revise, 'type' | 'target'>) {
    try {
      const changed = solve(preview(scene, delta));
      if ('problem' in changed.state && changed.state.problem === 'indeterminate' && delta.at === undefined)
        return warn(diagnosis(changed.net, changed.state, zh));
      props.edit?.(delta);
      if (delta.focus?.[0]) choose(delta.focus[0]);
      warn(undefined);
    } catch (e) {
      warn(e instanceof Error ? e.message : z('请检查端点和参数。', 'Check terminals and parameters.'));
    }
  }
  const d: Shared = { ...props, edit: props.edit && !hidden ? edit : undefined, n, state, active, w, select };
  const modes = [
    ['wave', z('看先后', 'Timing')],
    ['sum', z('相量相加', 'Phasor sum')],
    ['sweep', z('扫频', 'Sweep')],
    ['power', z('功率', 'Power')],
  ] as const;
  return _jsxs('div', {
    ref: ref,
    style: {
      width: '100%',
      maxWidth: '100%',
      boxSizing: 'border-box',
      overflowX: 'auto',
      minWidth: 0,
      color: ink,
      fontSize: 13,
      lineHeight: 1.45,
      overflowWrap: 'anywhere',
      fontVariantNumeric: 'tabular-nums',
    },
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between' },
        children: [
          _jsx('b', {
            'data-chalk-id': n.clock.id,
            children:
              n.clock.omega !== undefined
                ? 'ω = ' + metric(Number(n.clock.omega), 'rad/s', 6)
                : 'f = ' + metric(n.hz, 'Hz', 6),
          }),
          !hidden &&
            _jsx('div', {
              style: { ...row, gap: 11 },
              children: modes.map(([key, name]) =>
                _jsx(
                  'button',
                  {
                    type: 'button',
                    style: tab(mode === key),
                    'aria-pressed': mode === key,
                    onClick: () => {
                      if (d.edit) {
                        setMode(undefined);
                        d.edit({ set: [{ id: n.clock.id, mode: key }] });
                      } else setMode(key);
                    },
                    children: name,
                  },
                  key,
                ),
              ),
            }),
        ],
      }),
      _jsx(Diagram, { ...d }),
      (hidden ? !props.asked : props.guess !== undefined) &&
        _jsx('div', { style: divider, children: _jsx(Estimate, { ...d }) }),
      !hidden &&
        ('problem' in state
          ? _jsxs('div', {
              style: divider,
              children: [
                _jsx('div', { role: 'status', style: { color: hot }, children: diagnosis(n, state, zh) }),
                _jsx(FrequencyTrace, { ...d }),
              ],
            })
          : _jsxs(_Fragment, {
              children: [_jsx(Instruments, { d: d, point: state, mode: mode }), _jsx(Details, { d: d, point: state })],
            })),
      d.edit && _jsx(Editor, { d: d }),
      !hidden && error && _jsx('div', { role: 'alert', style: { color: hot, marginTop: 6 }, children: error }),
    ],
  });
}
