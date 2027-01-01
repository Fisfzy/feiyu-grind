import {
  add,
  atAlong,
  axis,
  type Beam,
  isLink,
  isSupport,
  length,
  mul,
  normal,
  sub,
  unit,
  type XY,
} from '@/core/model/lecture/chalk/rig-geo';
import { forceName } from '@/core/model/lecture/chalk/rig-teach';
import type { Part } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { angleOf, blue, hot, ink, type Layout, mix, paper, screen, subtle, translate, xy } from './rig-layout';
export function Print({ uid }: { uid: string }) {
  return _jsxs('defs', {
    children: [
      _jsx('pattern', {
        id: uid + 'h',
        width: '5.5',
        height: '5.5',
        patternUnits: 'userSpaceOnUse',
        patternTransform: 'rotate(32)',
        children: _jsx('path', { d: 'M0 0V6', stroke: subtle, strokeWidth: '1.6' }),
      }),
      _jsxs('pattern', {
        id: uid + 'd',
        width: '4',
        height: '4',
        patternUnits: 'userSpaceOnUse',
        children: [
          _jsx('circle', { cx: '1.3', cy: '1.1', r: '.68', fill: ink, opacity: '.46' }),
          _jsx('circle', { cx: '3.3', cy: '3.1', r: '.55', fill: ink, opacity: '.28' }),
        ],
      }),
    ],
  });
}
export function Shaft({
  a,
  b,
  color,
  width = 2.5,
  dash,
  hollow = false,
}: {
  a: XY;
  b: XY;
  color: string;
  width?: number;
  dash?: string;
  hollow?: boolean;
}) {
  const v = sub(b, a),
    l = length(v);
  if (l < 0.2) return null;
  const e = unit(v),
    h = Math.min(l * 0.46, Math.max(6, width * 3.6));
  const f = add(b, mul(e, -h)),
    side = mul(normal(e), h * 0.45);
  return _jsxs('g', {
    fill: 'none',
    stroke: color,
    strokeWidth: width,
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
    children: [
      _jsx('line', { x1: a.x, y1: a.y, x2: f.x, y2: f.y, strokeDasharray: dash }),
      _jsx('path', {
        d: `M${xy(add(f, side))} L${xy(b)} L${xy(sub(f, side))}Z`,
        fill: hollow ? paper : color,
        strokeWidth: hollow ? 1.5 : 1,
      }),
    ],
  });
}
export function Twist({ at, r, m, color }: { at: XY; r: number; m: number; color: string }) {
  if (!m) return null;
  const end = m > 0 ? -236 : 56;
  const begin = end + Math.sign(m) * 216;
  const path = Array.from({ length: 48 }, (_, i) => add(at, mul(axis(begin + ((end - begin) * i) / 47), r)));
  return _jsxs('g', {
    fill: 'none',
    children: [
      _jsx('polyline', {
        points: path.slice(0, -3).map(xy).join(' '),
        stroke: color,
        strokeLinecap: 'round',
        strokeWidth: '2.05',
      }),
      _jsx(Shaft, { a: path.at(-6)!, b: path.at(-1)!, color: color, width: 2.1 }),
    ],
  });
}
function Member({ b, v, uid, zh }: { b: Beam; v: Layout; uid: string; zh: boolean }) {
  const p = v.map(b.a),
    end = v.map(b.b);
  const dx = length(sub(end, p)),
    r = Math.min(v.narrow ? 7.1 : 8.6, dx * 0.22),
    active = v.focus.has(b.id);
  return _jsxs('g', {
    transform: translate(p) + ' rotate(' + angleOf(sub(end, p)) + ')',
    'data-chalk-id': b.id,
    role: 'img',
    'aria-label': forceName(b.p, zh) + ' ' + b.id + ' ' + b.a.id + '–' + b.b.id,
    children: [
      _jsx('rect', {
        x: -r,
        y: -r,
        width: dx + 2 * r,
        height: 2 * r,
        rx: r,
        fill: mix(blue, paper, 26),
        stroke: active ? blue : ink,
        strokeWidth: active ? 2.6 : 1.7,
      }),
      _jsx('path', {
        d: `M${-r + 1} 1.6H${dx + r - 1}Q${dx + r - 3} ${r - 1} ${dx} ${r - 1}H0Q${-r + 2} ${r - 1} ${-r + 1} 1.6`,
        fill: 'url(#' + uid + 'd)',
        opacity: '.94',
      }),
      dx > 12 &&
        _jsx('path', {
          d: `M3 ${-r + 2.5}H${dx - 3}`,
          fill: 'none',
          stroke: paper,
          opacity: '.87',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
        }),
      _jsx('line', { x1: '0', y1: r - 1.7, x2: dx, y2: r - 1.7, stroke: blue, opacity: '.65', strokeWidth: '1.4' }),
      _jsx('path', { d: `M0 0H${dx}`, stroke: 'transparent', strokeWidth: '22' }),
    ],
  });
}
function Ground({ uid, y, rx }: { uid: string; y: number; rx: number }) {
  return _jsxs('g', {
    children: [
      _jsx('rect', { x: -rx, y: y, width: 2 * rx, height: '7', fill: 'url(#' + uid + 'h)' }),
      _jsx('path', { d: `M${-rx} ${y}h${rx * 2}`, stroke: ink, strokeWidth: '1.6', strokeLinecap: 'round' }),
    ],
  });
}
function Support({ v, p, uid, zh }: { v: Layout; p: Part; uid: string; zh: boolean }) {
  const fixed = p.kind === 'fixed',
    roller = p.kind === 'roller',
    a = v.r.point(p.at),
    o = v.map(a);
  const end = v.r.beams.find((b) => b.a.id === a.id || b.b.id === a.id);
  const theta = fixed
    ? (end ? angleOf(sub(v.map(end.b.id === a.id ? end.a : end.b), o)) : 0) + 90
    : roller
      ? 90 - Number(p.angle ?? 90)
      : 0;
  const bad = v.stage === 3 && v.r.solution.failed?.id === p.id;
  return _jsx('g', {
    transform: translate(o) + ' rotate(' + theta + ')',
    'data-chalk-id': p.id,
    role: 'img',
    'aria-label': a.id + ' ' + forceName(p, zh),
    children: fixed
      ? _jsx(Ground, { uid: uid, y: 0, rx: 25 })
      : _jsxs(_Fragment, {
          children: [
            _jsx('path', {
              d: 'M-5.7-3 Q0-8.7 5.7-3 L16 19 Q17 21 14 21 H-14 Q-17 21-16 19Z',
              fill: mix(blue, paper, 20),
              stroke: bad ? hot : ink,
              strokeWidth: '1.6',
            }),
            _jsx('path', { d: 'M-5 5L-11 18H11Z', fill: 'url(#' + uid + 'd)' }),
            roller &&
              [-9, 0, 9].map((k) =>
                _jsxs(
                  'g',
                  {
                    children: [
                      _jsx('circle', { r: '3.85', cx: k, cy: '25.5', stroke: ink, fill: paper, strokeWidth: '1.4' }),
                      _jsx('circle', { r: '1.4', cx: k, cy: '25.5', fill: blue }),
                    ],
                  },
                  k,
                ),
              ),
            _jsx(Ground, { uid: uid, y: roller ? 29.8 : 21.5, rx: 21 }),
          ],
        }),
  });
}
function Link({ v, p, uid, zh }: { v: Layout; p: Part; uid: string; zh: boolean }) {
  const a = v.map(v.r.point(p.from));
  if (p.kind === 'cable' && !p.to) {
    const end = add(a, mul(screen(axis(Number(p.angle))), v.space));
    return _jsx('g', {
      'data-chalk-id': p.id,
      role: 'img',
      'aria-label': p.id + ' ' + String(p.angle) + '°',
      children: _jsx('line', {
        x1: a.x,
        y1: a.y,
        x2: end.x,
        y2: end.y,
        stroke: subtle,
        strokeWidth: '2.5',
        strokeDasharray: '6 3',
      }),
    });
  }
  const b = v.map(v.r.point(p.to));
  const d = length(sub(b, a)),
    spring = p.kind === 'spring',
    theta = angleOf(sub(b, a));
  const margin = Math.min(d * 0.27, 16),
    h = Math.min(6.6, d * 0.075);
  const pitch = Math.max(0.2, (d - 2 * margin) / 9);
  const start = `M0 0 H${margin}`;
  const wire = Array.from({ length: 9 }, (_, i) => {
    const x = margin + i * pitch;
    return ` C${x + pitch * 0.45} ${-h * 1.45} ${x + pitch * 1.15} ${-h * 1.35} ${x + pitch * 0.6} 0 S${x + pitch * 0.45} ${h * 1.4} ${x + pitch} 0`;
  }).join(' ');
  const end = ' H' + d,
    bad = v.stage === 3 && p.id === v.r.solution.failed?.id;
  return _jsxs('g', {
    'data-chalk-id': p.id,
    transform: translate(a) + ' rotate(' + theta + ')',
    role: 'img',
    'aria-label': forceName(p, zh) + ' ' + p.id + ' ' + String(p.from) + '–' + String(p.to),
    children: [
      spring && d > 19
        ? _jsxs('g', {
            fill: 'none',
            strokeLinejoin: 'round',
            children: [
              _jsx('path', { d: start + wire + end, stroke: paper, strokeWidth: '4.8' }),
              _jsx('path', { d: start + wire + end, stroke: ink, strokeWidth: '2.3' }),
              _jsx('path', { d: start + wire + end, stroke: blue, strokeWidth: '1' }),
            ],
          })
        : _jsxs('g', {
            children: [
              _jsx('path', {
                d: `M0 0H${d}`,
                stroke: bad ? hot : ink,
                strokeWidth: '3.8',
                strokeDasharray: bad ? '4 5' : undefined,
              }),
              _jsx('path', {
                d: `M0 -.5H${d}`,
                stroke: mix(hot, paper, 36),
                strokeWidth: '1.6',
                strokeDasharray: '4 1.4',
              }),
            ],
          }),
      _jsxs('g', {
        transform: `translate(${d} 0) rotate(-90)`,
        children: [
          _jsx('path', { d: 'M-6 8V2Q0-8 6 2V8', fill: paper, stroke: ink, strokeWidth: '1.5' }),
          _jsx(Ground, { uid: uid, y: 8, rx: 14 }),
        ],
      }),
      _jsx('line', { x1: '0', y1: '0', x2: d, y2: '0', stroke: 'transparent', strokeWidth: '17' }),
    ],
  });
}
function Distribution({ v, zh, id }: { v: Layout; zh: boolean; id: string }) {
  const a = v.r.loads.find((x) => x.id === id)!;
  const start = v.map(a.start!),
    end = v.map(a.b!),
    e = screen(axis(Number(a.p.angle ?? -90)));
  const peak = Math.max(a.w0!, a.w1!),
    k = (v.narrow ? 37 : 51) / (peak || 1);
  const x = add(start, mul(e, -k * a.w0!)),
    y = add(end, mul(e, -k * a.w1!));
  const count = Math.max(2, Math.min(15, Math.floor(length(sub(start, end)) / (v.narrow ? 23 : 28))));
  return _jsxs('g', {
    'data-chalk-id': id,
    opacity: v.stage === 0 ? 1 : 0.52,
    role: 'img',
    'aria-label': forceName(a.p, zh) + ' ' + n1(a.w0!) + '–' + n1(a.w1!) + ' ' + v.r.u + '/' + v.r.l,
    children: [
      _jsx('path', { d: `M${xy(start)} L${xy(x)} L${xy(y)} L${xy(end)}Z`, fill: mix(hot, paper, 9) }),
      _jsx('line', { x1: x.x, y1: x.y, x2: y.x, y2: y.y, stroke: hot, strokeWidth: '1.35' }),
      Array.from({ length: count + 1 }, (_, i) => {
        const tip = atAlong(start, end, i / count),
          tail = atAlong(x, y, i / count);
        if (length(sub(tip, tail)) < 10) return null;
        return _jsx(Shaft, { a: tail, b: sub(tip, mul(e, 8)), color: hot, width: 1.3 }, i);
      }),
    ],
  });
}
const n1 = (x: number) => String(Number(x.toPrecision(4)));
export function Hardware({ v, uid, zh }: { v: Layout; uid: string; zh: boolean }) {
  return _jsxs(_Fragment, {
    children: [
      v.r.parts.filter(isSupport).map((p) => _jsx(Support, { v, p, uid, zh }, p.id)),
      v.r.parts.filter(isLink).map((p) => _jsx(Link, { v, p, uid, zh }, p.id)),
      v.r.beams.map((b) => _jsx(Member, { b, v, uid, zh }, b.id)),
      v.r.loads.filter((a) => a.start).map((a) => _jsx(Distribution, { id: a.id, v, zh }, a.id)),
      v.r.nodes.map((p) => {
        const x = v.map(p),
          active = p.id === v.r.origin.id;
        return _jsxs(
          'g',
          {
            'data-chalk-id': p.id,
            role: 'img',
            'aria-label': p.id + ' (' + n1(p.x) + ', ' + n1(p.y) + ') ' + v.r.l,
            transform: translate(x),
            children: [
              active &&
                _jsx('circle', { r: '10.4', stroke: blue, fill: paper, strokeWidth: '1.2', strokeDasharray: '2 2' }),
              _jsx('circle', {
                r: active ? 6.2 : 4.1,
                stroke: active ? blue : ink,
                strokeWidth: '1.6',
                fill: active ? mix(blue, paper, 30) : paper,
              }),
              _jsx('circle', { r: active ? 2.7 : 1.7, fill: active ? blue : ink }),
            ],
          },
          p.id,
        );
      }),
    ],
  });
}
