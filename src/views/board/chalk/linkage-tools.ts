import { deg, type Machine, sub, tau, type Vec } from '@/core/model/lecture/chalk/linkage-machine';
import type { Path } from '@/core/model/lecture/chalk/linkage-path';
import { labelOf, type Pose } from '@/core/model/lecture/chalk/linkage-solve';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { type KeyboardEvent, type PointerEvent, type ReactNode, useRef } from '@/views/board/native';
export type Drawing = ChalkViewProps & {
  m: Machine;
  p: Pose;
  route: Path;
  uid: string;
  active: string | undefined;
  select: (id: string) => void;
};
export const ink = '#183575',
  accent = '#4D6BFE',
  ruby = '#C76136',
  teal = '#147D78';
export const blue = 'var(--chalk-blue)',
  soft = 'var(--chalk-sub)',
  paper = 'var(--chalk-paper)',
  line = 'var(--chalk-line)';
export const text = 'var(--chalk-ink)',
  hot = 'var(--chalk-hot)',
  green = 'var(--chalk-green)';
export const tones = ['blue', 'gold', 'green', 'steel'] as const;
export type Tone = (typeof tones)[number];
export const short = (s: string, n = 6) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
export const p2 = (p: Vec) => `${+p.x.toFixed(3)},${+p.y.toFixed(3)}`;
export const dir = (p: Vec, q: Vec) => `M${p2(p)}L${p2(q)}`;
export const fill = (uid: string, n: Tone) => `url(#${uid}-${n})`;
export const halo = { stroke: paper, strokeWidth: 4, paintOrder: 'stroke' } as const;
export function Prints({ uid }: { uid: string }) {
  return _jsxs('defs', {
    children: [
      tones.map((n, i) => {
        const base = ['#8dafff', '#ffca79', '#76d9c4', '#d4e3fa'][i],
          shade = ['#4778d3', '#e99a45', '#38a594', '#8cadde'][i];
        const high = ['#d6e5ff', '#ffe8ae', '#c6f4dc', '#f5f8ff'][i];
        return _jsxs(
          'g',
          {
            children: [
              _jsxs('linearGradient', {
                id: uid + n,
                x1: '20%',
                y1: '0',
                x2: '40%',
                y2: '100%',
                children: [
                  _jsx('stop', { stopColor: high }),
                  _jsx('stop', { offset: '.47', stopColor: base }),
                  _jsx('stop', { offset: '1', stopColor: shade }),
                ],
              }),
              _jsxs('pattern', {
                id: uid + '-' + n,
                width: '3.8',
                height: '3.8',
                patternUnits: 'userSpaceOnUse',
                children: [
                  _jsx('rect', { width: '3.8', height: '3.8', fill: base }),
                  _jsx('circle', { r: '.7', cx: '1.6', cy: '1.6', fill: ink, opacity: '.28' }),
                ],
              }),
            ],
          },
          n,
        );
      }),
      _jsx('pattern', {
        id: uid + '-hatch',
        width: '6',
        height: '6',
        patternUnits: 'userSpaceOnUse',
        children: _jsx('path', { d: 'M-1 5L5-1M1 7L7 1', stroke: soft, strokeWidth: 1.25 }),
      }),
    ],
  });
}
export function Tip({ a, b, c, width = 2 }: { a: Vec; b: Vec; c: string; width?: number }) {
  const d = sub(b, a),
    length = Math.hypot(d.x, d.y);
  if (length < 1) return null;
  const r = Math.min(7, length * 0.55);
  return _jsxs('g', {
    transform: `translate(${p2(a)}) rotate(${Math.atan2(d.y, d.x) / deg})`,
    children: [
      _jsx('line', { x2: length - r * 0.55, stroke: c, strokeWidth: width, strokeLinecap: 'round' }),
      _jsx('path', { d: `M${length} 0l${-r} ${-0.6 * r}v${r * 1.2}Z`, fill: c }),
    ],
  });
}
/** Convert a drag on a pin or wheel to the nearest point on the *same*
 * input interval. Use the nearest revolution if a sweep covers several. */
export function frameFor(m: Machine, angle: number, gain = 1, phase = 0) {
  const current = m.start + (m.sweep * m.at) / (m.end || 1);
  const delta = angle - (current * gain + phase);
  let target = current + Math.atan2(Math.sin(delta), Math.cos(delta)) / gain;
  if (m.end && Math.abs(m.sweep * gain) >= tau - 1e-12) {
    const step = tau / Math.abs(gain),
      end = m.start + m.sweep;
    if (target < Math.min(m.start, end) - 1e-9) target += step;
    if (target > Math.max(m.start, end) + 1e-9) target -= step;
  }
  return !m.end ? 0 : Math.max(0, Math.min(m.end, Math.round(((target - m.start) / m.sweep) * m.end)));
}
export function Scrub({
  cfg,
  id,
  c,
  gain = 1,
  phase = 0,
  children,
}: {
  cfg: Drawing;
  id: string;
  c: Vec;
  gain?: number;
  phase?: number;
  children: ReactNode;
}) {
  const { edit, zh, m, hidden } = cfg;
  return _jsx(Touch, {
    id: id,
    name: (zh ? '转动 ' : 'Turn ') + labelOf(m.byId.get(id)!),
    active: !hidden && !!edit && m.end > 0,
    value: m.at,
    min: 0,
    max: m.end,
    step: (k) => edit?.({ at: k }),
    select: () => cfg.select(id),
    at: (v) => {
      if (Math.hypot(v.x - c.x, v.y - c.y) > 6)
        edit?.({ at: frameFor(m, Math.atan2(c.y - v.y, v.x - c.x), gain, phase) });
    },
    children: children,
  });
}
interface TouchProps {
  id: string;
  name: string;
  active: boolean;
  children: ReactNode;
  min: number;
  max: number;
  value: number;
  select?: () => void;
  tap?: boolean;
  step: (k: number) => void;
  at: (v: Vec) => void;
  increment?: number;
}
export function Touch({
  id,
  name,
  active,
  children,
  min,
  max,
  value,
  step,
  at,
  increment = 1,
  select,
  tap,
}: TouchProps) {
  const down = useRef<{
    id: number;
    x: number;
    y: number;
    drag: boolean;
  }>();
  function move(e: PointerEvent<SVGGElement>) {
    const old = down.current,
      svg = e.currentTarget.ownerSVGElement,
      mat = svg?.getScreenCTM();
    if (!active || !old || old.id !== e.pointerId || !mat) return;
    if (!old.drag && Math.hypot(old.x - e.clientX, old.y - e.clientY) < 2.5) return;
    old.drag = true;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(mat.inverse());
    at({ x: p.x, y: p.y });
  }
  function key(e: KeyboardEvent<SVGGElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select?.();
      return;
    }
    if (!active) return;
    const change =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
    if (!change && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    e.stopPropagation();
    const n = e.key === 'Home' ? min : e.key === 'End' ? max : value + change * increment * (e.shiftKey ? 5 : 1);
    step(Math.max(min, Math.min(max, n)));
  }
  const range = active ? { 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': value } : {};
  return _jsx('g', {
    'data-chalk-id': id,
    role: active ? 'slider' : 'button',
    tabIndex: active || select ? 0 : undefined,
    'aria-label': name,
    ...range,
    style: { touchAction: active ? 'none' : 'pan-y', cursor: active ? 'grab' : 'pointer' },
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      down.current = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false };
      if (active) e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: move,
    onPointerCancel: () => {
      down.current = undefined;
    },
    onPointerUp: (e) => {
      const d = down.current;
      if (d && d.id === e.pointerId && !d.drag && Math.hypot(d.x - e.clientX, d.y - e.clientY) < 5) {
        if (tap && active) {
          const mat = e.currentTarget.ownerSVGElement?.getScreenCTM();
          if (mat) at(new DOMPoint(e.clientX, e.clientY).matrixTransform(mat.inverse()));
        } else select?.();
      }
      down.current = undefined;
    },
    onKeyDown: key,
    children: children,
  });
}
