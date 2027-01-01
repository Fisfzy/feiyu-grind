import { deg, pretty } from '@/core/model/lecture/chalk/linkage-machine';
import { readingUnit } from '@/core/model/lecture/chalk/linkage-solve';
import { pair, quantity } from '@/core/model/lecture/chalk/linkage-teach';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { blue, type Drawing, green, hot, line, paper, soft, text, Touch } from './linkage-tools';
export function Plot(cfg: Drawing) {
  const { narrow, m, p, route, zh, edit, hidden } = cfg,
    t = pair(zh);
  if (hidden || m.output.kind === 'gear' || !m.end) return null;
  const values = route.samples.flatMap((f) => (f.reading === undefined ? [] : [f.reading]));
  if (!values.length) return null;
  const lo = Math.min(...values),
    hi = Math.max(...values),
    tiny = Math.abs(hi - lo) < 1e-12;
  const low = tiny ? lo - 1 : lo,
    high = tiny ? hi + 1 : hi;
  const above = pretty(high, 4),
    below = pretty(low, 4);
  const W = narrow ? 352 : 628,
    H = narrow ? 135 : 129,
    L = Math.max(42, Math.max(above.length, below.length) * 8.2 + 9);
  const R = W - 19,
    B = H - 27,
    T = 29;
  const X = (f: number) => L + f * (R - L),
    Y = (v: number) => B - ((B - T) * (v - low)) / (high - low);
  const cursor = X(p.fraction);
  const select = (f: number) => edit?.({ at: Math.round(Math.max(0, Math.min(1, f)) * m.end) });
  const unit = readingUnit(m, zh),
    name = m.output.id + ' · ' + quantity(m, zh) + (unit ? ' / ' + unit : '');
  let d = '',
    done = '',
    last: number | undefined;
  const gaps: [number, number][] = [];
  let stopped: number | undefined;
  for (const q of route.samples) {
    const x = X(q.fraction),
      v = q.reading;
    if (v === undefined) {
      if (stopped === undefined) stopped = x;
      last = undefined;
      continue;
    }
    if (stopped !== undefined) {
      gaps.push([stopped, x]);
      stopped = undefined;
    }
    const split = last === undefined || (m.quantity === 'angle' && Math.abs(last - v) > 180);
    const dot = `${x.toFixed(2)},${Y(v).toFixed(2)}`;
    const op = route.fast ? 'M' + dot + 'h.1' : (split ? 'M' : 'L') + dot;
    d += op;
    if (q.fraction <= p.fraction) done += op;
    last = v;
  }
  if (stopped !== undefined) gaps.push([stopped, R]);
  const pos = pretty(m.start / deg, 5) + '°',
    end = pretty((m.start + m.sweep) / deg, 5) + '°';
  return _jsxs('svg', {
    className: 'lk-panel',
    'data-chalk-id': m.output.id,
    viewBox: `0 0 ${W} ${H}`,
    fontSize: 14,
    role: 'group',
    'aria-label': name,
    children: [
      _jsx('text', { x: 3, y: 16, fill: text, fontSize: 15, fontWeight: 540, children: name }),
      gaps.map(([a, b], i) =>
        _jsx('rect', { x: a, y: T, width: Math.max(b - a, 1), height: B - T, fill: hot, opacity: '.11' }, i),
      ),
      [low, high].map((v, i) =>
        _jsxs(
          'g',
          {
            children: [
              _jsx('line', { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: line }),
              _jsx('text', { x: L - 7, y: Y(v) + 5, fill: soft, textAnchor: 'end', children: pretty(v, 4) }),
            ],
          },
          i,
        ),
      ),
      low < 0 && high > 0 && _jsx('line', { x1: L, x2: R, y1: Y(0), y2: Y(0), stroke: soft, strokeDasharray: '3 4' }),
      _jsxs('g', {
        fill: 'none',
        strokeWidth: 2.5,
        strokeLinejoin: 'round',
        strokeLinecap: 'round',
        children: [
          _jsx('path', { d: d, stroke: green, opacity: '.74', strokeDasharray: '5 3' }),
          _jsx('path', { d: done, stroke: green }),
        ],
      }),
      route.marks
        .filter((mk) => mk.id === m.output.id)
        .map((mk, i) =>
          _jsx(
            'path',
            {
              d: `M${X(mk.fraction)} ${B + 2}` + (mk.what === 'dead' ? 'l-3.8 5.5h7.6Z' : 'l-4 4 4 4 4-4Z'),
              fill: mk.what === 'dead' ? blue : hot,
              children: _jsx('title', {
                children:
                  (mk.what === 'dead' ? t('死点', 'Dead centre') : t('相切', 'Tangency')) +
                  ' · ' +
                  pretty((m.start + m.sweep * mk.fraction) / deg) +
                  '°',
              }),
            },
            i,
          ),
        ),
      _jsx('path', { d: `M${cursor} ${T - 4}V${B + 2}`, stroke: blue, strokeWidth: 1.5, strokeDasharray: '3 2' }),
      p.reading !== undefined &&
        _jsx('circle', { cx: cursor, cy: Y(p.reading), r: '5.5', fill: blue, stroke: paper, strokeWidth: 2.2 }),
      _jsx('text', { x: L - 8, y: H - 5, fill: soft, children: pos }),
      _jsx('text', {
        x: (L + R) / 2,
        y: H - 5,
        fill: soft,
        textAnchor: 'middle',
        children: t('输入角', 'Input angle'),
      }),
      _jsx('text', { x: R + 8, y: H - 5, fill: soft, textAnchor: 'end', children: end }),
      edit &&
        _jsx(Touch, {
          id: m.output.id,
          name: t('沿图线移动输入角', 'Scrub input angle'),
          active: true,
          tap: true,
          min: 0,
          max: m.end,
          value: m.at,
          step: (at) => edit({ at }),
          at: (v) => select((v.x - L) / (R - L)),
          children: _jsx('rect', { x: L - 8, y: T - 8, width: R - L + 16, height: B - T + 20, fill: 'transparent' }),
        }),
    ],
  });
}
