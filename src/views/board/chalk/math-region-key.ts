import type { Operation } from '@/core/model/lecture/chalk/math-curves';
import { numberStr as n } from '@/core/model/lecture/chalk/math-expression';
import { pointName, type RegionKey, roots } from '@/core/model/lecture/chalk/math-region-key';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { color, dash, mix, sub } from './math-grid';
export { bandName, compareKeys, pointName, type RegionKey } from '@/core/model/lecture/chalk/math-region-key';
export const bandInk = (key: RegionKey) => color(key.serial);
export const bandPattern = (key: RegionKey) => 'band' + key.index;
export function BandPatterns({ keys, prefix }: { keys: Map<Operation, RegionKey>; prefix: string }) {
  return _jsx(_Fragment, {
    children: [...keys.entries()].map(([m, k]) => {
      if (!m.region?.shown) return null;
      const c = bandInk(k),
        pitch = k.index % 2 ? 5.5 : 7;
      return _jsxs(
        'pattern',
        {
          id: prefix + bandPattern(k),
          width: pitch,
          height: pitch,
          patternTransform: 'rotate(' + [-32, 35, -57, 58][k.index % 4] + ')',
          patternUnits: 'userSpaceOnUse',
          children: [
            _jsx('rect', { width: pitch, height: pitch, fill: mix(c, k.index % 2 ? 22 : 12) }),
            _jsx('path', { d: 'M1 0V' + pitch, stroke: mix(c, 54), strokeWidth: 1.4 }),
          ],
        },
        k.index,
      );
    }),
  });
}
export function Sample({ use }: { use: RegionKey }) {
  return _jsx('svg', {
    width: '21',
    height: '9',
    'aria-hidden': true,
    style: { flexShrink: 0 },
    children: _jsx('path', {
      d: 'M1 4.5h19',
      stroke: bandInk(use),
      strokeWidth: 2.4,
      strokeLinecap: 'round',
      strokeDasharray: dash(use.serial),
    }),
  });
}
/** Keep enough digits for close intersections. */
function coordinate(x: number, others: number[]) {
  for (const digits of [6, 9, 12, 15, 17]) {
    const value = n(x, digits);
    if (!others.some((y) => x !== y && n(y, digits) === value)) return value;
  }
  return String(x);
}
export function PointList({ m, use, p }: { m: Operation; use: RegionKey; p: ChalkViewProps }) {
  const xs = roots(m),
    ys = xs.map((x) => (m.g ? m.f.fn(x) : 0));
  return _jsx('div', {
    'data-chalk-id': m.part.id,
    onClick: (e) => {
      e.stopPropagation();
      p.pick?.(m.part.id);
    },
    style: { display: 'flex', fontSize: 13, gap: '2px 12px', flexWrap: 'wrap', alignItems: 'baseline', color: sub },
    children: xs.map((x, i) =>
      _jsxs(
        'span',
        {
          style: { overflowWrap: 'anywhere' },
          children: [
            _jsx('b', { style: { color: bandInk(use), fontWeight: 580 }, children: pointName(use, i) }),
            ' (' + coordinate(x, xs) + ', ' + n(ys[i]!) + ')',
          ],
        },
        i,
      ),
    ),
  });
}
