import { instantaneous, mag, metric, pair, round } from '@/core/model/lecture/chalk/phasor-complex';
import { angleAt } from '@/core/model/lecture/chalk/phasor-net';
import type { Reading } from '@/core/model/lecture/chalk/phasor-solve';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { arrow, blue, drag, hint, hot, ink, line, paper, row, type Shared, slider, sub } from './phasor-ui';
/** Complex power triangle and signed instantaneous power on the same branch, clock and reference direction. */
export function Power({
  n,
  r,
  active,
  w,
  zh,
  edit,
}: Shared & {
  r: Reading;
}) {
  const z = pair(zh),
    [p, q] = r.power,
    s = mag(r.v) * mag(r.i);
  const label = active === n.source ? z('送往负载', 'Delivered to load') : z('支路吸收', 'Absorbed by branch');
  if (!s)
    return _jsx('div', {
      children: z('有功和无功都为零，功率因数没有定义。', 'Zero apparent power. The power factor is undefined.'),
    });
  const mid = 72,
    ht = 155,
    box = Math.min(115, w * 0.32);
  const scale = (box * 0.77) / s;
  const x0 = (box - p * scale) / 2,
    x1 = (box + p * scale) / 2,
    y0 = mid + (q * scale) / 2,
    y1 = mid - (q * scale) / 2;
  const left = box + 24,
    right = w - 11;
  const x = (u: number) => left + (right - left) * u,
    y = (v: number) => mid - (43 * (v - p)) / s;
  const yzero = y(0);
  const power = (u: number) => instantaneous(r.v, angleAt(n, u)) * instantaneous(r.i, angleAt(n, u));
  const values = Array.from({ length: 201 }, (_, i) => power(i / 200));
  const points = (below = false) => values.map((v, i) => `L${x(i / 200)} ${y(below ? Math.min(v, 0) : v)}`).join('');
  const current = power(n.at / n.end),
    cx = x(n.at / n.end);
  const name = z('沿时间读瞬时功率', 'Instantaneous power over one period');
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between' },
        children: [
          _jsxs('b', { children: [label, ' \u00B7 p = ', metric(current, 'W', 4)] }),
          _jsxs('span', { style: hint, children: [z('功率因数', 'Power factor'), ' ', round(p / s, 4)] }),
        ],
      }),
      _jsxs('svg', {
        width: w,
        height: ht,
        style: { display: 'block' },
        ...slider(name, n.at, 0, n.end, edit ? (v) => edit({ at: Math.round(v) }) : undefined),
        children: [
          _jsx('path', { d: `M${x0} ${y0}H${x1}V${y1}Z`, fill: blue, opacity: '.085' }),
          _jsx('path', { d: `M${x0} ${y0}H${x1}`, stroke: blue, strokeWidth: '2.5' }),
          _jsx('path', { d: `M${x1} ${y0}V${y1}`, stroke: hot, strokeWidth: '2.5', strokeDasharray: '4 2' }),
          _jsx('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: ink, strokeWidth: '1.7' }),
          arrow(x1, y1, (Math.atan2(-q, p) * 180) / Math.PI, ink, 7),
          _jsxs('g', {
            fontSize: '12',
            textAnchor: 'middle',
            children: [
              Math.abs(p * scale) > 17 &&
                _jsx('text', { x: box / 2, y: y0 + (q < 0 ? -6 : 16), fill: blue, children: 'P' }),
              Math.abs(q * scale) > 17 &&
                _jsx('text', { x: x1 + (p < 0 ? -9 : 9), y: mid + 4, fill: hot, children: 'Q' }),
              _jsx('text', { x: box / 2, y: ht - 6, fill: ink, children: '|S|' }),
              _jsx('text', { x: left, y: ht - 6, fill: sub, children: n.start ? 't₀' : '0' }),
              _jsx('text', { x: right, y: ht - 6, fill: sub, children: n.start ? '+T' : 'T' }),
              _jsx('text', {
                x: left,
                y: '14',
                fill: sub,
                textAnchor: 'start',
                children: z('虚线 · 平均功率', 'Dashed · mean'),
              }),
            ],
          }),
          _jsx('path', {
            d: `M${left} ${yzero}${points(true)}L${right} ${yzero}Z`,
            stroke: 'none',
            fill: hot,
            opacity: '.2',
          }),
          _jsx('path', { d: `M${left} ${yzero}H${right}`, stroke: line, strokeWidth: '1.4' }),
          _jsx('text', { x: left - 4, y: yzero + 4, textAnchor: 'end', fontSize: '12', fill: sub, children: '0' }),
          _jsx('path', { d: `M${left} ${mid}H${right}`, stroke: ink, strokeDasharray: '5 3' }),
          _jsx('path', { d: points().replace('L', 'M'), stroke: blue, fill: 'none', strokeWidth: '2' }),
          _jsx('path', { d: `M${cx} 20V123`, stroke: hot, strokeWidth: '1.4' }),
          _jsx('circle', { cx: cx, cy: y(current), r: '4', fill: hot, stroke: paper, strokeWidth: '1.4' }),
          _jsx('rect', {
            x: left - 6,
            width: right - left + 13,
            height: ht,
            fill: 'transparent',
            ...drag(w, left, right, edit ? (u) => edit({ at: Math.round(u * n.end) }) : undefined),
          }),
        ],
      }),
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between', fontWeight: 580 },
        children: [
          _jsxs('span', { style: { color: blue }, children: ['P = ', metric(p, 'W', 4)] }),
          _jsxs('span', { style: { color: hot }, children: ['Q = ', metric(q, 'var', 4)] }),
          _jsxs('span', { children: ['|S| = ', metric(s, 'VA', 4)] }),
        ],
      }),
      _jsx('div', {
        style: hint,
        children: z(
          'P 是周期平均值，Q 是无功功率。阴影表示能量反向流动。',
          'P is the mean, Q the reactive power. Shading marks reversed energy flow.',
        ),
      }),
    ],
  });
}
