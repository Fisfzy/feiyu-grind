import { factor, freq, length, num, say, scaled, seconds, yValue } from '@/core/model/lecture/chalk/wave-units';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { band, chart, diamond, drag, hint, hot, line, row, type Shared, sub } from './wave-ui';
/** Deliberately independent of the computed geometry: only the given inputs and a movable marker. */
export function Estimate({ d }: { d: Shared }) {
  const { field: n, reading: r, zh, w, predict, guess, extent } = d,
    z = say(zh);
  const h = 164,
    cy = 77,
    radius = 59,
    left = 56,
    right = w - 16;
  const span = extent / factor(n.unit);
  const mx = n.local
    ? left + ((right - left) * n.at) / n.end
    : left + ((right - left) * (n.point.x - n.from)) / (n.to - n.from);
  const portion = guess === undefined ? 0.5 : (guess / span + 1) / 2;
  const my = cy + radius - 2 * radius * portion;
  const meter = z('在刻度上猜一个值', 'Place a prediction on the scale');
  const move = predict ? (t: number) => predict(+(span * (t * 2 - 1)).toPrecision(7)) : undefined;
  const value = guess === undefined ? z('还没选', 'Unset') : yValue(guess * factor(n.unit), n.unit, zh);
  return _jsxs('div', {
    children: [
      n.sources.map((s) => {
        const p = s.part;
        const frequency =
          typeof p.omega === 'number'
            ? scaled(p.omega, 'rad/s')
            : typeof p.period === 'number'
              ? z('周期 ', 'Period ') + seconds(p.period)
              : typeof p.frequency === 'number' || typeof p.hz === 'number'
                ? freq(s.hz)
                : '';
        const spatial =
          typeof p.wavelength === 'number' || typeof p.lambda === 'number'
            ? `λ = ${length(s.wavelength)}`
            : typeof p.k === 'number'
              ? `k = ${num(p.k)} rad/m`
              : '';
        const speed = p.speed !== undefined || n.medium?.speed !== undefined ? scaled(s.speed, 'm/s') : '';
        const text = [yValue(s.amplitude, n.unit, zh), frequency, spatial, speed, s.form + ' · ' + num(s.phase) + '°'];
        if (s.origin) text.push(`x₀ = ${length(s.origin)}`);
        return _jsxs(
          'div',
          {
            'data-chalk-id': s.id,
            style: { ...row, gap: 7, marginBottom: 3 },
            children: [
              _jsxs('b', { children: [s.id, ' ', s.sign === 1 ? '→' : s.sign === -1 ? '←' : ''] }),
              _jsx('span', { children: text.filter(Boolean).join(' · ') }),
            ],
          },
          s.id,
        );
      }),
      _jsxs('svg', {
        width: w,
        height: h,
        style: chart,
        ...band(meter, value, portion, move, 120, true),
        children: [
          _jsx('path', {
            fill: 'none',
            stroke: line,
            strokeWidth: '1.3',
            d: `M${left} ${cy - radius - 5}V${cy + radius + 5}M${left} ${cy}H${right}`,
          }),
          _jsx('path', {
            fill: 'none',
            stroke: line,
            strokeDasharray: '4 3',
            d: `M${left} ${cy - radius}H${right}M${left} ${cy + radius}H${right}`,
          }),
          _jsxs('g', {
            fontSize: '12',
            fill: sub,
            textAnchor: 'end',
            children: [
              _jsx('text', { x: left - 7, y: cy - radius + 4, children: num(span, 4) }),
              _jsx('text', { x: left - 7, y: cy + 4, children: '0' }),
              _jsx('text', { x: left - 7, y: cy + radius + 4, children: num(-span, 4) }),
              _jsxs('text', {
                x: left,
                y: h - 4,
                textAnchor: 'start',
                children: [n.local ? 't' : 'x', ' = ', n.local ? seconds(n.start) : length(n.from)],
              }),
              _jsx('text', { x: right, y: h - 4, children: n.local ? seconds(n.start + n.duration) : length(n.to) }),
            ],
          }),
          _jsx('path', {
            d: `M${mx} ${cy - radius - 5}V${cy + radius + 5}`,
            stroke: hot,
            strokeWidth: '1.5',
            strokeDasharray: '3 3',
          }),
          guess !== undefined &&
            _jsxs('g', {
              children: [
                _jsx('path', { d: `M${left} ${my}H${mx}`, stroke: hot, strokeDasharray: '4 3' }),
                diamond(mx, my, hot, 7),
              ],
            }),
          _jsx('rect', { width: w, height: h, fill: 'transparent', ...drag(cy + radius, cy - radius, move, true) }),
        ],
      }),
      _jsxs('div', {
        style: row,
        children: [
          _jsxs('span', {
            style: hint,
            children: [n.local ? '' : `x = ${length(n.point.x)} · `, 't = ', seconds(r.t)],
          }),
          move &&
            _jsx('span', {
              style: { color: hot },
              children:
                guess === undefined
                  ? z('上下拖动，或用 ↑ ↓', 'Drag vertically or use ↑ ↓')
                  : z('你的预测 ', 'Prediction ') + value,
            }),
        ],
      }),
    ],
  });
}
