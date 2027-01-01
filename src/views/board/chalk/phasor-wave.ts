import {
  arg,
  instantaneous,
  mag,
  metric,
  pair,
  phaseName,
  polar,
  root2,
  times,
} from '@/core/model/lecture/chalk/phasor-complex';
import { angleAt } from '@/core/model/lecture/chalk/phasor-net';
import { phaseSentence, side } from '@/core/model/lecture/chalk/phasor-report';
import type { Reading } from '@/core/model/lecture/chalk/phasor-solve';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { arrow, blue, drag, green, hint, hot, ink, line, paper, row, type Shared, slider, sub } from './phasor-ui';
/** Both traces are normalized by their OWN peak. The rotating radius and graph share a vertical projection. */
export function Waves(
  d: Shared & {
    r: Reading;
  },
) {
  const { n, r, active, zh, w, edit } = d;
  const z = pair(zh),
    now = n.at / n.end,
    deg = angleAt(n);
  const radius = Math.min(54, Math.max(31, (w - 14) * 0.128)),
    cx = radius + 5,
    cy = radius + 17,
    H = 2 * cy + 19;
  const start = 2 * cx + 13,
    last = w - 10,
    sx = (x: number) => start + (last - start) * x;
  const marker = sx(now);
  const write = edit ? (v: number) => edit({ at: Math.round(v * n.end) }) : undefined;
  const values = [
    { v: r.v, key: 'u', tone: blue, unit: 'V', dash: undefined },
    { v: r.i, key: 'i', tone: green, unit: 'A', dash: '5 3' },
  ];
  const currentTime = metric(n.start + now / n.hz, 's');
  const phasors = values.map(({ v }) => {
    const a = mag(v),
      dot = times(v, polar(1, deg));
    const dy = (k: number) => (a ? cy - (radius * instantaneous(v, angleAt(n, k))) / (root2 * a) : cy);
    return {
      x: a ? cx - (radius * dot[1]) / a : cx,
      y: dy(now),
      path: Array.from({ length: 161 }, (_, i) => `${i === 0 ? 'M' : 'L'}${sx(i / 160)} ${dy(i / 160)}`).join(''),
    };
  });
  const samePhase = r.lead === 0;
  // Match crossings with the same slope. The two traces may cross zero together in antiphase.
  const delta = r.lead === undefined ? 0 : r.lead / 360;
  const rel = ((arg(r.v) ?? 0) + angleAt(n, 0)) / 360;
  const crossing = [0.25, 0.75]
    .map((x) => (((x - rel) % 1) + 1) % 1)
    .map((t) => ({ v: sx(t), i: sx(t - delta) }))
    .find((v) => Math.min(v.v, v.i) >= start + 2 && Math.max(v.v, v.i) <= last - 2);
  const visible = crossing && Math.abs(crossing.i - crossing.v) > 9;
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between' },
        children: [
          _jsx('strong', { children: side(n, active, zh) }),
          _jsx('span', { style: { ...hint, color: ink }, children: phaseSentence(r, zh) }),
        ],
      }),
      _jsxs('svg', {
        width: w,
        height: H,
        style: { display: 'block', fontFamily: 'inherit' },
        'data-chalk-id': active.id,
        ...slider(
          z('瞬时波形 · ', 'Instantaneous waves · ') + currentTime,
          n.at,
          0,
          n.end,
          edit ? (v) => edit({ at: Math.round(v) }) : undefined,
        ),
        children: [
          _jsx('circle', {
            cx: cx,
            cy: cy,
            r: radius,
            fill: blue,
            fillOpacity: '.024',
            stroke: line,
            strokeWidth: '1.5',
          }),
          _jsx('path', {
            d: `M${cx - radius} ${cy}H${last}M${cx} ${cy - radius}V${cy + radius}M${start} ${cy - radius - 2}v${2 * radius + 4}`,
            stroke: line,
            strokeWidth: '1.3',
            fill: 'none',
          }),
          [-1, 1].map((sign) =>
            _jsx('path', { d: `M${start} ${cy + sign * radius}H${last}`, stroke: line, strokeDasharray: '3 3' }, sign),
          ),
          _jsx('path', { d: `M${marker} 7V${2 * cy - 6}`, stroke: hot, strokeWidth: '1.5' }),
          values.map(({ tone, key, v, dash }, j) => {
            const f = phasors[j]!;
            return _jsxs(
              'g',
              {
                children: [
                  mag(v) > 0 &&
                    _jsxs(_Fragment, {
                      children: [
                        _jsx('path', {
                          d: `M${cx} ${cy}L${f.x} ${f.y}`,
                          fill: 'none',
                          stroke: tone,
                          strokeWidth: j === 0 && samePhase ? 4 : 2.4,
                          strokeDasharray: dash,
                        }),
                        arrow(f.x, f.y, (Math.atan2(f.y - cy, f.x - cx) * 180) / Math.PI, tone, j === 0 ? 9 : 7),
                        _jsx('line', {
                          x1: f.x,
                          y1: f.y,
                          x2: marker,
                          y2: f.y,
                          opacity: '.56',
                          stroke: tone,
                          strokeDasharray: '2 4',
                        }),
                      ],
                    }),
                  _jsx('path', {
                    d: f.path,
                    fill: 'none',
                    stroke: tone,
                    strokeWidth: j === 0 && samePhase ? 3.5 : 2.15,
                    strokeDasharray: dash,
                  }),
                  j === 0
                    ? _jsx('circle', {
                        cx: marker,
                        cy: f.y,
                        r: samePhase ? 5.5 : 4,
                        fill: tone,
                        stroke: paper,
                        strokeWidth: '1.4',
                      })
                    : _jsx('rect', {
                        x: marker - 3.6,
                        y: f.y - 3.6,
                        width: '7.2',
                        height: '7.2',
                        fill: tone,
                        stroke: paper,
                        strokeWidth: '1.3',
                      }),
                ],
              },
              key,
            );
          }),
          visible &&
            crossing &&
            _jsxs('g', {
              children: [
                _jsx('path', {
                  d: `M${crossing.v} ${cy - 5}V7H${crossing.i}V${cy - 5}`,
                  fill: 'none',
                  stroke: sub,
                  strokeWidth: '1.1',
                  strokeDasharray: '2 3',
                }),
                _jsx('circle', { cx: crossing.v, cy: cy, r: '3.5', fill: paper, stroke: blue, strokeWidth: '1.6' }),
                _jsx('rect', {
                  x: crossing.i - 3.1,
                  y: cy - 3.1,
                  width: '6.2',
                  height: '6.2',
                  fill: paper,
                  stroke: green,
                  strokeWidth: '1.6',
                }),
              ],
            }),
          _jsx('circle', { cx: cx, cy: cy, r: '2.6', fill: ink }),
          _jsxs('g', {
            fill: sub,
            fontSize: '12',
            children: [
              _jsx('text', { x: start, y: H - 4, children: n.start ? 't₀' : '0' }),
              _jsx('text', { x: sx(0.5), y: H - 4, textAnchor: 'middle', children: n.start ? '+T/2' : 'T/2' }),
              _jsx('text', { x: last, y: H - 4, textAnchor: 'end', children: n.start ? '+T' : 'T' }),
              _jsx('text', { x: cx, y: H - 4, textAnchor: 'middle', children: phaseName(deg) }),
            ],
          }),
          _jsx('rect', {
            x: start - 6,
            y: 0,
            width: last - start + 16,
            height: H,
            fill: 'transparent',
            ...drag(w, start, last, write),
          }),
        ],
      }),
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between', fontWeight: 570, marginTop: 5 },
        children: [
          values.map(({ v, key, tone, unit }, i) =>
            _jsxs(
              'span',
              {
                style: { color: tone },
                children: [i ? '▪ ┄' : '● ━', ' ', key, ' = ', metric(instantaneous(v, deg), unit)],
              },
              key,
            ),
          ),
          _jsxs('span', { style: { ...hint, color: ink }, children: ['t = ', currentTime] }),
        ],
      }),
      _jsxs('div', {
        style: { ...hint, marginTop: 4 },
        children: [
          r.lead !== undefined &&
            delta !== 0 &&
            _jsxs('b', {
              style: { color: ink },
              children: [
                z('同向过零相差 ', 'Matching zero crossings differ by '),
                metric(Math.abs(delta) / n.hz, 's', 4),
                ' \u00B7 ',
              ],
            }),
          r.lead === undefined
            ? z('零信号保持在中线。', 'A zero signal stays on the center line.')
            : z('各自按峰值画，别比高度。', 'Each uses its own peak. Compare timing.'),
        ],
      }),
    ],
  });
}
export function Estimate({ w, zh, hidden, predict, guess, state }: Shared) {
  const z = pair(zh),
    answer = !hidden && 'output' in state ? state.output.lead : undefined;
  const width = w - 40,
    pos = (angle: number) => 20 + (width * (angle + 180)) / 360;
  const set = hidden ? predict : undefined;
  const name = z('电流相对电压的相角，超前为正', 'Current phase relative to voltage, positive if leading');
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: { ...hint, ...row, justifyContent: 'space-between' },
        children: [
          _jsx('span', { children: z('电流滞后', 'Current lags') }),
          _jsxs('span', {
            style: { color: hot },
            children: ['\u25C7 ', z('你的预测', 'Prediction'), ' ', guess === undefined ? '' : phaseName(guess)],
          }),
          _jsx('span', { children: z('电流超前', 'Current leads') }),
        ],
      }),
      _jsxs('svg', {
        width: w,
        height: '49',
        style: { display: 'block', fontFamily: 'inherit' },
        ...slider(name, guess ?? 0, -180, 180, set),
        children: [
          _jsx('path', { d: `M20 14H${w - 20}`, stroke: line, strokeWidth: '4', strokeLinecap: 'round' }),
          [-180, -90, 0, 90, 180].map((v) =>
            _jsxs(
              'g',
              {
                children: [
                  _jsx('path', { d: `M${pos(v)} 9v11`, stroke: sub }),
                  _jsx('text', {
                    x: pos(v),
                    y: '39',
                    fontSize: '12',
                    textAnchor: 'middle',
                    fill: sub,
                    children: phaseName(v),
                  }),
                ],
              },
              v,
            ),
          ),
          answer !== undefined &&
            _jsx('circle', { cx: pos(answer), cy: '14', r: '5.6', fill: blue, stroke: paper, strokeWidth: '1.3' }),
          guess !== undefined &&
            _jsx('path', {
              d: `M${pos(guess)} 6l7 8 -7 8 -7 -8Z`,
              fill: paper,
              fillOpacity: '.4',
              stroke: hot,
              strokeWidth: '2',
            }),
          _jsx('rect', {
            width: w,
            height: '49',
            fill: 'transparent',
            ...drag(w, 20, w - 20, set ? (u) => set(Math.round(u * 360 - 180)) : undefined),
          }),
        ],
      }),
      answer !== undefined &&
        guess !== undefined &&
        _jsxs('span', {
          style: hint,
          children: [
            z('算得相角', 'Calculated phase'),
            ' ',
            phaseName(answer),
            ' \u00B7 ',
            z('相差', 'Difference'),
            ' ',
            phaseName(Math.abs(((guess - answer + 540) % 360) - 180)),
          ],
        }),
    ],
  });
}
