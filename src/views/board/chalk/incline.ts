import { num, say, solve, why } from '@/core/model/lecture/chalk/incline-model';
import { force, geometry, inputLine, phase, speed } from '@/core/model/lecture/chalk/incline-report';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Line, listen } from '@/views/board/components';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useRef, useState } from '@/views/board/native';

import { blue, type Data, Drawing, hot, ink } from './incline-drawing';
import { Editor } from './incline-editor';
import { apart, Forces, hint, Velocity } from './incline-read';
function Notes({ d }: { d: Data }) {
  const { ramp: r, zh, stage, x } = d,
    z = say(zh);
  const [open, show] = useState(false);
  const relation =
    stage === 'up'
      ? 'a=-g(\\sin\\theta+\\mu_k\\cos\\theta)'
      : stage === 'down'
        ? 'a=g(\\mu_k\\cos\\theta-\\sin\\theta)'
        : '\\tan\\theta\\leq\\mu_s';
  return _jsxs('details', {
    style: { ...hint, marginTop: 8 },
    ref: listen<HTMLDetailsElement>('toggle', (e) => show(e.currentTarget.open)),
    children: [
      _jsx('summary', {
        style: { cursor: 'pointer', color: blue },
        children: z('看条件与计算', 'Conditions and equations'),
      }),
      open &&
        _jsxs('div', {
          style: { display: 'grid', gap: 5, paddingTop: 7 },
          children: [
            _jsx('div', {
              children: z(
                '固定长斜面，物体只滑不滚。只受重力、支持力和干摩擦，μs ≥ μk。沿坡向上为正。',
                'A sufficiently long fixed incline. Sliding without rolling, weight, contact and dry friction only. μs ≥ μk. Positive uphill.',
              ),
            }),
            _jsxs('div', { 'data-chalk-id': r.plane.id, children: [geometry(r), ' \u00B7 ', inputLine(r, zh)] }),
            _jsxs('div', {
              children: [
                'N \u00B7 ',
                z('支持力', 'Normal'),
                ' ',
                force(r, r.cos),
                ' \u00B7 G \u00B7 ',
                z('重力', 'Weight'),
                ' ',
                force(r, 1),
              ],
            }),
            _jsxs('div', {
              style: { overflowX: 'auto', maxWidth: '100%', fontSize: 14, color: ink },
              children: [
                _jsx(Line, { text: r.m === undefined ? '$N/m=g\\cos\\theta$' : '$N=mg\\cos\\theta$' }),
                _jsxs('div', {
                  children: [
                    stage !== 'up' && stage !== 'down' && z('保持静止需要 ', 'To remain at rest, '),
                    _jsx(Line, { text: '$' + relation + '$' }),
                  ],
                }),
              ],
            }),
            x !== undefined &&
              _jsxs('div', { children: [z('从出发点算起', 'From launch'), ' \u00B7 x = ', num(x), ' m'] }),
            d.stopDistance !== undefined &&
              r.state !== 'rest' &&
              d.turn !== undefined &&
              _jsxs('div', { children: [z('滑到零速的路程', 'Path to rest'), ' \u00B7 ', num(d.stopDistance), ' m'] }),
            d.backTime !== undefined &&
              r.time === undefined &&
              _jsxs('div', {
                children: [z('从最高点滑回起点', 'From top to launch'), ' \u00B7 ', num(d.backTime), ' s'],
              }),
            _jsx('div', {
              children: z(
                '器材和速度箭头示意。力箭头按同一比例画。沿坡的那一支是 G 的分量，计算时只算一次。',
                'Block and velocity arrows are schematic. Forces share one scale. The arrow along the slope is part of G. Count it only once.',
              ),
            }),
          ],
        }),
    ],
  });
}
function Content({ d }: { d: Data }) {
  const { ramp: r, zh, hidden, stage, guess } = d,
    z = say(zh);
  const dual = d.width >= 610;
  const panel = dual ? Math.floor(d.width * 0.54) : d.width;
  const hasNumbers =
    r.speed !== undefined &&
    r.g !== undefined &&
    r.kinetic !== undefined &&
    (d.stopTime !== undefined || r.time !== undefined);
  const g = r.g === undefined ? z('保留 g', 'Symbolic g') : '';
  const scale = r.m === undefined ? z('每千克受力', 'Forces per kg') : '';
  const units = [scale, g].filter(Boolean).join(' · ');
  const subtitle = hidden
    ? inputLine(r, zh)
    : [units, !hasNumbers || stage === 'unknown' ? z('分阶段示意', 'Stages only') : z('分段演示', 'By stage')]
        .filter(Boolean)
        .join(' · ');
  const result = stage === 'unknown' ? z('待判断', 'Undetermined') : speed(d, zh);
  if (hidden)
    return _jsxs('div', {
      children: [
        _jsxs('div', {
          style: apart,
          children: [
            _jsx('b', { children: geometry(r) }),
            _jsx('span', {
              children:
                r.state === 'up'
                  ? z('起初向上', 'Starts uphill')
                  : r.state === 'down'
                    ? z('起初向下', 'Starts downhill')
                    : z('从静止释放', 'From rest'),
            }),
          ],
        }),
        _jsx(Drawing, { d: { ...d, width: Math.min(480, d.width) } }),
        _jsx('div', { style: hint, children: subtitle }),
      ],
    });
  const predicted =
    guess === 0
      ? z('保持静止', 'Stay put')
      : guess === 1
        ? z('沿坡下滑', 'Slide down')
        : z('还缺条件', 'Not enough data');
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: apart,
        children: [
          _jsx('strong', { style: { color: blue, fontSize: 15, fontWeight: 630 }, children: phase(d, zh) }),
          _jsx('span', { style: { fontWeight: 530 }, children: result }),
        ],
      }),
      _jsxs('div', {
        style: { ...apart, ...hint, marginTop: 2 },
        children: [
          _jsxs('span', {
            'data-chalk-id': r.plane.id,
            children: [
              '\u03B8 ',
              r.plane.angle === undefined ? '≈' : '=',
              ' ',
              num(r.angle),
              '\u00B0',
              r.approximate ? z(' · 按题给三角比', ' · given ratios') : '',
            ],
          }),
          _jsx('span', { children: subtitle }),
        ],
      }),
      guess !== undefined &&
        _jsxs('div', {
          style: { ...hint, color: hot },
          children: [z('你的预测', 'Your prediction'), ' \u00B7 ', predicted],
        }),
      _jsxs('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: dual ? `${panel}px minmax(0,1fr)` : 'minmax(0,1fr)',
          alignItems: 'center',
          gap: dual ? 18 : 0,
        },
        children: [
          _jsx(Drawing, { d: { ...d, width: panel } }),
          _jsxs('div', {
            style: { minWidth: 0 },
            children: [
              r.m !== undefined &&
                r.g !== undefined &&
                _jsx('div', { style: hint, children: 'N ≈ ' + force(r, r.cos, 4) }),
              _jsx(Forces, { d: { ...d, width: dual ? d.width - panel - 18 : d.width } }),
              _jsx(Velocity, { d: { ...d, width: dual ? d.width - panel - 18 : d.width } }),
            ],
          }),
        ],
      }),
      d.t !== undefined &&
        d.turn === undefined &&
        r.time === undefined &&
        _jsxs('div', { style: hint, children: ['t = ', num(d.t), ' s'] }),
      r.time !== undefined &&
        d.x !== undefined &&
        _jsxs('div', { style: hint, children: [z('沿坡位移', 'Displacement'), ' \u00B7 x = ', num(d.x), ' m'] }),
      stage === 'unknown' &&
        _jsx('div', {
          style: hint,
          children: z('虚影只标零速位置，后面的行程还不能确定。', 'The ghost marks the stop. What follows is unknown.'),
        }),
      r.block.returns !== undefined &&
        _jsxs('div', {
          style: hint,
          children: [
            z('沿用题给结果', 'Given outcome'),
            ' \u00B7 ',
            r.block.returns ? z('会滑回', 'Slides back') : z('停住', 'Stays'),
          ],
        }),
      _jsx(Notes, { d: d }),
      d.change && _jsx(Editor, { d: d }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, set] = useState(props.narrow ? 310 : 540);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const size = () => {
      if (box.clientWidth) set(Math.max(172, Math.floor(box.clientWidth)));
    };
    size();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(size);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  let frame;
  try {
    frame = solve(props.scene);
  } catch (e) {
    return _jsx('div', { role: 'alert', children: why(e) });
  }
  const d: Data = { ...props, ...frame, width: w, ...(props.edit && !props.hidden ? { change: props.edit } : {}) };
  return _jsx('div', {
    ref: ref,
    style: {
      fontSize: 14,
      lineHeight: 1.5,
      color: ink,
      width: '100%',
      minWidth: 0,
      maxWidth: '100%',
      boxSizing: 'border-box',
      overflowWrap: 'anywhere',
      fontVariantNumeric: 'tabular-nums',
    },
    children: _jsx(Content, { d: d }),
  });
}
