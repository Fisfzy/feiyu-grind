import { diff, end, num, say, solve } from '@/core/model/lecture/chalk/incline-model';
import {
  acceleration,
  force,
  frictionReading,
  frictionTitle,
  holding,
} from '@/core/model/lecture/chalk/incline-report';
import type { CSSProperties, KeyboardEvent, PointerEvent } from '@/views/board/native';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { blue, type Data, green, hot, ink, line, paper, sub } from './incline-drawing';
export const row: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '4px 11px',
  minWidth: 0,
};
export const apart: CSSProperties = { ...row, justifyContent: 'space-between' };
export const hint: CSSProperties = { fontSize: 13, color: sub };
export const rule: CSSProperties = { paddingTop: 8, marginTop: 8, borderTop: '1px solid ' + line };
export const button: CSSProperties = {
  fontFamily: 'inherit',
  fontSize: 13,
  color: blue,
  cursor: 'pointer',
  padding: '5px 8px',
  background: 'transparent',
  borderRadius: 7,
  border: '1px solid ' + line,
  lineHeight: 1.35,
  maxWidth: '100%',
};
function Limits({ d }: { d: Data }) {
  const { ramp: r, zh, width: w } = d,
    z = say(zh);
  const { need, cap } = holding(r);
  const scale = (w - 20) / Math.max(r.sin, r.cap ?? 0, 1e-12);
  const comparison = r.cap === undefined ? undefined : diff(r.cap, r.sin);
  const symbol = comparison === undefined ? '?' : comparison === 0 ? '=' : comparison > 0 ? '<' : '>';
  const a = z('停住需要', 'Needed to hold'),
    b = z('静摩擦上限', 'Static limit');
  return _jsxs('div', {
    'data-chalk-id': r.plane.id,
    children: [
      _jsxs('div', {
        style: { ...apart, gap: '3px 8px' },
        children: [
          _jsxs('span', { style: { color: hot }, children: ['\u25CF ', a, ' \u00B7 ', need] }),
          _jsxs('span', { style: { color: ink }, children: ['\u2502 ', b, ' \u00B7 ', cap] }),
        ],
      }),
      r.cap !== undefined &&
        _jsxs('svg', {
          width: '100%',
          height: '36',
          viewBox: `0 0 ${w} 36`,
          style: { display: 'block' },
          role: 'img',
          'aria-label': `${a} ${need} ${symbol} ${b} ${cap}`,
          children: [
            _jsx('path', { d: `M10 11H${w - 10}M10 25H${w - 10}`, fill: 'none', stroke: line, strokeWidth: '1.25' }),
            _jsx('path', { d: `M10 25h${scale * r.cap}`, stroke: ink, strokeWidth: '3.2', strokeDasharray: '5 2' }),
            _jsx('path', { d: `M${10 + scale * r.cap} 4V32`, stroke: ink, strokeWidth: '1.7' }),
            _jsx('path', { d: `M10 11h${scale * r.sin}`, stroke: hot, strokeWidth: '3' }),
            _jsx('circle', {
              cx: 10 + scale * r.sin,
              cy: '11',
              r: '4.8',
              fill: hot,
              stroke: paper,
              strokeWidth: '1.4',
            }),
          ],
        }),
      r.cap === undefined &&
        _jsxs('div', {
          style: hint,
          children: [z('停住的条件', 'Holding condition'), ' \u00B7 \u03BCs \u2265 tan \u03B8 \u2248 ', num(r.tan, 6)],
        }),
      r.decision === 'open' &&
        r.down !== undefined &&
        _jsxs('div', {
          style: apart,
          children: [
            _jsxs('span', {
              style: { color: hot },
              children: [
                r.kinetic !== 0 && _jsx(Direction, { radians: Math.atan2(r.sin, r.cos), up: true }),
                z('若下滑', 'If sliding down'),
                ' \u00B7 f\u2096 = ',
                force(r, r.kinetic!),
              ],
            }),
            _jsxs('span', { children: ['a = ', acceleration(r, r.down)] }),
          ],
        }),
      d.stage === 'rest' &&
        _jsxs('div', {
          style: apart,
          children: [
            _jsxs('span', {
              children: [z('实际静摩擦力', 'Actual static friction'), ' \u00B7 ', frictionReading(d, zh)],
            }),
            _jsx('b', { style: { color: green }, children: 'a = 0' }),
          ],
        }),
    ],
  });
}
/** A fixed-size direction key stays legible even if the true force is tiny. */
function Direction({ radians, up }: { radians: number; up: boolean }) {
  return _jsx('svg', {
    'aria-hidden': 'true',
    viewBox: '0 0 22 22',
    width: '20',
    height: '20',
    style: { verticalAlign: 'middle' },
    children: _jsx('g', {
      transform: `translate(11 11) rotate(${(up ? 0 : 180) - (radians * 180) / Math.PI})`,
      fill: 'currentColor',
      children: _jsx('path', { d: 'M-9 -1.1H3V-4.3L10 0L3 4.3V1.1H-9Z' }),
    }),
  });
}
export function Forces({ d }: { d: Data }) {
  const { zh, ramp: r, acceleration: a, stage } = d,
    z = say(zh);
  if (stage === 'turn' || stage === 'unknown' || stage === 'rest') return _jsx(Limits, { d: d });
  const radians = Math.atan2(r.sin, r.cos);
  const fact = a === undefined ? z('还缺 μk', 'Need μk') : acceleration(r, a);
  return _jsxs('div', {
    'data-chalk-id': r.block.id,
    children: [
      _jsxs('div', {
        style: { ...apart, color: green },
        children: [
          _jsxs('span', {
            children: [
              r.sin > 0 && _jsx(Direction, { radians: radians, up: false }),
              ' G',
              _jsx('sub', { children: '\u2225' }),
              ' \u00B7 ',
              z('沿面重力分量', 'Weight along slope'),
            ],
          }),
          _jsxs('span', { children: [force(r, r.sin), r.sin > 0 ? z(' 朝下', ' downhill') : ''] }),
        ],
      }),
      _jsxs('div', {
        style: { ...apart, color: hot },
        children: [
          _jsxs('span', {
            children: [
              d.friction !== 0 && _jsx(Direction, { radians: radians, up: stage === 'down' }),
              ' f\u2096 \u00B7 ',
              frictionTitle(d, zh),
            ],
          }),
          _jsx('span', { children: frictionReading(d, zh) }),
        ],
      }),
      _jsxs('div', {
        style: { ...apart, marginTop: 6, paddingTop: 5, borderTop: '1px dashed ' + line },
        children: [
          _jsx('span', { style: hint, children: z('沿坡向上为正', 'Positive uphill') }),
          _jsxs('b', {
            style: { color: ink, fontSize: 14, fontWeight: 610 },
            children: [a !== undefined ? 'a = ' : '', fact],
          }),
        ],
      }),
    ],
  });
}
/** The abscissa is physical time, even though the lecturer dwells equally on
 * going up and coming down. Never create seconds from a normalized stage. */
export function Velocity({ d }: { d: Data }) {
  const { ramp: r, width: w, zh, change, turn } = d,
    z = say(zh);
  if (r.speed === undefined || r.g === undefined || d.hidden) return null;
  const fin = solve({ ...d.scene, at: end });
  const stop = d.stopTime;
  const T = fin.t ?? stop;
  if (!T || d.stage === 'unknown' || (r.state === 'rest' && r.decision !== 'slide')) return null;
  const v0 = r.state === 'down' ? -r.speed : r.speed;
  const v1 = fin.velocity ?? 0;
  const max = Math.max(Math.abs(v0), Math.abs(v1));
  if (!max) return null;
  const both = v0 * v1 < 0,
    negative = v0 < 0 || v1 < 0;
  const h = both ? 111 : 95,
    top = 15,
    bottom = h - 25;
  const a = Math.max(0, v0, v1),
    b = Math.min(0, v0, v1);
  const left = Math.max(38, (Math.max(num(a, 4).length, num(b, 4).length) + 1) * 7);
  const right = w - 14;
  const x = (t: number) => left + ((right - left) * t) / T;
  const y = (v: number) => top + ((bottom - top) * (a - v)) / (a - b);
  const t = d.t ?? stop ?? 0,
    v = d.velocity ?? 0;
  const mark = turn != null && stop != null && stop <= T && stop > 0;
  const path = `M${left} ${y(v0)}` + (mark ? `L${x(stop)} ${y(0)}` : '') + `L${right} ${y(v1)}`;
  const value = `t = ${num(t)} s · v = ${num(v)} m/s`;
  const seek = (fraction: number) => {
    const t = Math.max(0, Math.min(1, fraction)) * T;
    if (turn != null && stop != null && stop > 0) {
      if (t <= stop || T === stop) return change?.({ at: Math.round((turn * t) / stop) });
      return change?.({ at: turn + Math.round(((end - turn) * (t - stop)) / (T - stop)) });
    }
    change?.({ at: Math.round((t / T) * end) });
  };
  function drag(e: PointerEvent<SVGRectElement>) {
    const trans = e.currentTarget.ownerSVGElement?.getScreenCTM();
    if (!trans) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(trans.inverse());
    seek((p.x - left) / (right - left));
  }
  function keyboard(e: KeyboardEvent<SVGSVGElement>) {
    const inc = e.shiftKey ? 10 : 1;
    const at =
      e.key === 'ArrowLeft'
        ? d.at - inc
        : e.key === 'ArrowRight'
          ? d.at + inc
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? end
              : undefined;
    if (at === undefined) return;
    e.stopPropagation();
    e.preventDefault();
    change?.({ at: Math.max(0, Math.min(end, at)) });
  }
  const name = z('沿坡速度与时间', 'Velocity along slope over time');
  return _jsxs('div', {
    style: rule,
    children: [
      _jsxs('div', {
        style: apart,
        children: [
          _jsxs('span', { style: hint, children: [z('沿坡速度', 'Velocity'), ' \u00B7 m/s'] }),
          _jsxs('span', {
            style: { color: blue },
            children: [d.t === undefined ? z('到达零速', 'Reached rest') : '', ' t = ', num(t), ' s'],
          }),
        ],
      }),
      _jsxs('svg', {
        viewBox: `0 0 ${w} ${h}`,
        width: '100%',
        height: h,
        style: { display: 'block' },
        ...(change
          ? {
              role: 'slider',
              tabIndex: 0,
              'aria-label': name,
              'aria-valuenow': t,
              'aria-valuemin': 0,
              'aria-valuemax': T,
              'aria-valuetext': value,
              onKeyDown: keyboard,
            }
          : { role: 'img', 'aria-label': name + ' · ' + value }),
        children: [
          _jsx('path', {
            d: `M${left} ${top - 6}V${bottom + 6} M${left} ${y(0)}H${right}`,
            stroke: line,
            strokeWidth: '1.5',
            fill: 'none',
          }),
          mark &&
            stop < T &&
            _jsx('path', {
              d: `M${x(stop)} ${top - 4}V${bottom + 4}`,
              stroke: sub,
              strokeOpacity: '.7',
              strokeDasharray: '3 3',
            }),
          _jsx('path', { d: path, fill: 'none', stroke: blue, strokeWidth: '2.5', strokeLinejoin: 'round' }),
          _jsx('path', { d: `M${x(t)} ${y(0)}V${y(v)}`, stroke: hot, strokeDasharray: '2 2', strokeWidth: '1.5' }),
          _jsx('circle', { cx: x(t), cy: y(v), r: '4.9', fill: hot, stroke: paper, strokeWidth: '1.8' }),
          _jsxs('g', {
            fill: sub,
            fontSize: '12',
            textAnchor: 'end',
            children: [
              Math.abs(y(a) - y(0)) > 14 && _jsx('text', { x: left - 7, y: y(a) + 4, children: num(a, 4) }),
              negative && Math.abs(y(b) - y(0)) > 14 && _jsx('text', { x: left - 7, y: y(b) + 4, children: num(b, 4) }),
              _jsx('text', { x: left - 7, y: y(0) + 4, children: '0' }),
              _jsxs('text', { x: right, y: h - 3, children: [num(T), ' s'] }),
              _jsx('text', { x: left, y: h - 3, textAnchor: 'start', children: 't = 0' }),
              mark &&
                stop < T &&
                x(stop) > left + 41 &&
                x(stop) < right - 80 &&
                _jsxs('text', { x: x(stop), y: h - 3, textAnchor: 'middle', children: [num(stop, 4), ' s'] }),
            ],
          }),
          change &&
            _jsx('rect', {
              x: left - 10,
              y: 0,
              width: right - left + 20,
              height: h,
              fill: 'transparent',
              style: { cursor: 'ew-resize', touchAction: 'pan-y' },
              onPointerDown: (e) => {
                if (e.button === 0 && e.isPrimary) {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  drag(e);
                }
              },
              onPointerMove: (e) => {
                if (e.currentTarget.hasPointerCapture?.(e.pointerId)) drag(e);
              },
            }),
        ],
      }),
    ],
  });
}
