import { fmt, rad, type XY } from '@/core/model/lecture/chalk/motion-calc';
import { type Path, traceView } from '@/core/model/lecture/chalk/sightline-path';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import type { PointerEvent } from '@/labs/runtime';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { Numeric } from './controls';
import { Arrow, blue, green, Grip, hot, ink, muted, paper, rule } from './motion-ink';
function Coin({ x, y, out = false }: { x: number; y: number; out?: boolean }) {
  if (out)
    return _jsx('ellipse', {
      cx: x,
      cy: y,
      rx: 16,
      ry: 5.5,
      fill: paper,
      stroke: green,
      strokeWidth: 2,
      strokeDasharray: '4 2',
    });
  return _jsxs('g', {
    transform: 'translate(' + x + ' ' + y + ')',
    stroke: '#483e58',
    strokeWidth: 1.35,
    children: [
      _jsx('path', { d: 'M-16 0 v3 a16 6 0 0 0 32 0 V0', fill: '#e09641' }),
      [-13, -10, -7, -4, -1, 2, 5, 8, 11, 14].map((a) =>
        _jsx('path', { d: 'M' + a + ' ' + 6 * Math.sqrt(1 - (a * a) / 256) + ' v2.5', strokeWidth: 0.8 }, a),
      ),
      _jsx('ellipse', { rx: 16, ry: 6, fill: '#ffcf69' }),
      _jsx('ellipse', { rx: 12, ry: 4, strokeWidth: 0.8, fill: 'none' }),
      _jsx('path', { d: 'M-9 -1 Q-5 -4 4 -3 M8 2 l2 -1', fill: 'none', stroke: '#fff6de', strokeLinecap: 'round' }),
      _jsx('path', { d: 'M-4 1 0 -2 4 1 0 2Z', fill: '#bc722d', strokeWidth: 0.6 }),
    ],
  });
}
function Eye({ pt, angle, active }: { pt: XY; angle: number; active: boolean }) {
  return _jsxs('g', {
    transform: 'translate(' + pt.x + ' ' + pt.y + ') rotate(' + angle + ')',
    children: [
      _jsx('circle', { r: 19, fill: paper, stroke: active ? blue : rule, strokeWidth: active ? 1.6 : 1 }),
      _jsx('path', { d: 'M-13 0 Q0 -13 13 0 Q0 14 -13 0Z', fill: paper, stroke: ink, strokeWidth: 1.6 }),
      _jsx('circle', { cy: 1, r: 5.4, fill: blue }),
      _jsx('circle', { cy: 2, r: 3.2, fill: ink }),
      _jsx('circle', { cx: 1.5, cy: 0.5, r: 1.4, fill: paper }),
      _jsx('path', { d: 'M-10 -6 Q0 -14 10 -6', stroke: muted, fill: 'none', strokeLinecap: 'round' }),
    ],
  });
}
function Ray({ a, b }: { a: XY; b: XY }) {
  return _jsxs('g', {
    children: [
      _jsx('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: hot, strokeWidth: 2.3, strokeLinecap: 'round' }),
      Math.hypot(b.x - a.x, b.y - a.y) > 20 &&
        _jsx(Arrow, { a: a, b: { x: 0.41 * a.x + 0.59 * b.x, y: 0.41 * a.y + 0.59 * b.y }, c: hot, weight: 2.55 }),
    ],
  });
}
const txt = (n: number, u: string) => fmt(n) + ' ' + u;
const clamp = (v: number, l: number, h: number) => Math.min(h, Math.max(l, v));
const cap = (p: Path) => Math.min(89.5, p.limit - 0.01);
function Controls({ p, t }: { p: ChalkViewProps; t: Path }) {
  const { edit, zh } = p;
  if (!edit) return null;
  const label = zh ? '观察角' : 'Viewing angle';
  const turn = (angle: number) => edit({ set: [{ id: t.eye.id, angle, sample: false }] });
  const nEntry = (id: string, n: number) =>
    _jsxs('span', {
      children: ['n ', _jsx(Numeric, { label: id + ' · n', value: n, change: (n) => edit({ set: [{ id, n }] }) })],
    });
  const row = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 } as const;
  const last = t.slabs.at(-1)!;
  return _jsxs('div', {
    style: { display: 'grid', gap: 7, fontSize: 13 },
    children: [
      _jsxs('div', {
        style: row,
        children: [
          _jsx('span', { children: label }),
          _jsx('input', {
            type: 'range',
            step: 'any',
            'aria-label': label,
            min: 0,
            max: cap(t),
            style: { minWidth: 72, width: 90, flex: 1 },
            value: t.angle,
            onChange: (e) => turn(+e.currentTarget.value),
          }),
          _jsx(Numeric, { label: label, unit: '\u00B0', value: t.angle, change: turn }),
        ],
      }),
      _jsx('div', {
        style: row,
        children: _jsx('button', {
          type: 'button',
          className: 'dt2-chalk-op',
          'aria-pressed': !!t.eye.pair,
          onClick: () => edit({ set: [{ id: t.eye.id, pair: !t.eye.pair }] }),
          children: t.eye.pair
            ? zh
              ? '改看物体竖线上的截距'
              : 'Use the vertical intercept'
            : zh
              ? '再引一条相近的光线'
              : 'Use a neighboring ray',
        }),
      }),
      _jsxs('div', { style: row, children: [zh ? '观察侧' : 'Observer', nEntry(t.eye.id, t.observer)] }),
      t.slabs
        .slice()
        .reverse()
        .map(({ part, n, depth }) =>
          _jsxs(
            'div',
            {
              style: row,
              children: [
                _jsx('span', { children: String(part.label ?? part.id) }),
                nEntry(part.id, n),
                _jsxs('span', {
                  children: [
                    zh ? '厚' : 'depth',
                    ' ',
                    _jsx(Numeric, {
                      label: part.id + (zh ? ' 厚度' : ' depth'),
                      unit: t.unit,
                      value: depth,
                      change: (depth) => edit({ set: [{ id: part.id, depth }] }),
                    }),
                  ],
                }),
              ],
            },
            part.id,
          ),
        ),
      _jsxs('div', {
        style: row,
        children: [
          t.slabs.length < 5 &&
            _jsx('button', {
              type: 'button',
              className: 'dt2-chalk-op',
              onClick: () => {
                const id = Array.from({ length: 7 }, (_, i) => 'L' + (i + 1)).find(
                  (k) => !p.scene.parts.some((r) => r.id === k),
                )!;
                edit({ add: [{ kind: 'slab', id, n: last.n, depth: last.depth }] });
              },
              children: zh ? '在上面叠一层相同介质' : 'Duplicate top layer',
            }),
          t.slabs.length > 1 &&
            _jsx('button', {
              type: 'button',
              className: 'dt2-chalk-op',
              onClick: () => edit({ drop: [last.part.id] }),
              children: zh ? '取下最上层' : 'Remove top layer',
            }),
        ],
      }),
    ],
  });
}
export function View(p: ChalkViewProps) {
  const { scene, narrow, zh, hidden, guess, predict, edit } = p,
    t = traceView(scene);
  const stage = hidden ? -1 : (scene.at ?? 2),
    seen = stage === 2;
  const w = narrow ? 346 : 568,
    h = narrow ? 302 : 318,
    top = 102,
    base = narrow ? 116 : 178;
  const len = narrow ? 79 : 84;
  const maxDepth = h - top - 32,
    maxOffset = w - base - len - 36;
  const scale = (v: Path) =>
    Math.min(
      maxDepth / Math.max(v.depth, v.apparent),
      maxOffset / (v.x || 1e-30),
      v.pair && v.pair.intercept < 0 ? 36 / -v.pair.intercept : Infinity,
    );
  const z = hidden ? maxDepth / t.depth : scale(t);
  const at = (x: number, y: number) => ({ x: base + x * z, y: top + (t.depth - y) * z });
  const surface = at(t.x, t.depth),
    a = t.angle * rad;
  const observer = (point: XY) => ({ x: point.x + Math.sin(a) * len, y: point.y - Math.cos(a) * len });
  const view = observer(surface);
  const obj = at(0, 0),
    ap = top + t.apparent * z;
  const slope = hidden ? 0 : surface.x;
  const ax = base + (t.pair?.intercept ?? 0) * z;
  const other = t.pair?.second;
  const title = zh ? '视深与折射光路' : 'Apparent depth and refraction';
  const label = (pos: number, to: number, value: string, c: string, id: string, toward = base) =>
    _jsxs('g', {
      'data-chalk-id': id,
      'aria-label': value,
      fill: c,
      children: [
        _jsx('path', {
          d: 'M9 ' + (pos + 5) + ' H' + (base - 39) + ' L' + (toward - 20) + ' ' + to,
          fill: 'none',
          stroke: c,
          strokeWidth: 1,
          opacity: 0.65,
        }),
        _jsx('text', { x: 10, y: pos, fontSize: narrow ? 13 : 14, fontWeight: 550, children: value }),
      ],
    });
  const near = Math.abs(ap - obj.y) < 33;
  const msg = zh ? '正对界面取近轴极限' : 'Near-normal limit';
  const viewLabel =
    (t.eye.sample ? (zh ? '举例 ' : 'Example ') : '') + (zh ? '与法线夹角 ' : 'From normal ') + fmt(t.angle) + '°';
  const turn =
    edit && !hidden
      ? (pos: XY) => {
          // Invert the horizontal position of the eye on the same optical path.
          let lo = 0,
            hi = cap(t);
          for (let i = 0; i < 17; i++) {
            const angle = (lo + hi) / 2;
            try {
              const v = traceView({
                ...scene,
                parts: scene.parts.map((k) => (k.id === t.eye.id ? { ...k, angle } : k)),
              });
              const x = base + scale(v) * v.x + Math.sin(angle * rad) * len;
              if (x < pos.x) lo = angle;
              else hi = angle;
            } catch {
              hi = angle;
            }
          }
          edit({ set: [{ id: t.eye.id, angle: Math.floor(lo * 10 + 0.5) / 10, sample: false }] });
        }
      : undefined;
  const read = (v: number, tip: string) => tip + ' ' + txt(v, t.unit);
  const setGuess = (e: PointerEvent<SVGRectElement>) => {
    const inv = e.currentTarget.getScreenCTM()?.inverse();
    if (!inv || !predict) return;
    const y = new DOMPoint(e.clientX, e.clientY).matrixTransform(inv).y;
    predict(Number(Math.max(0, (y - top) / z).toPrecision(4)));
  };
  return _jsxs('div', {
    style: { lineHeight: 1.5 },
    children: [
      _jsxs('svg', {
        viewBox: '0 0 ' + w + ' ' + h,
        width: '100%',
        role: 'img',
        'aria-label': title,
        style: { display: 'block', maxHeight: 364 },
        children: [
          t.slabs.map(({ part, n, y, afterY, angle, x, afterX }, i) => {
            const start = at(x, y),
              finish = at(afterX, afterY),
              upper = finish.y;
            const height = (i === 0 ? h : start.y) - upper;
            return _jsxs(
              'g',
              {
                'data-chalk-id': part.id,
                'aria-label':
                  String(part.label ?? part.id) + ' · n=' + fmt(n) + (stage >= 0 ? ' · ' + fmt(angle) + '°' : ''),
                children: [
                  _jsx('rect', {
                    x: 3,
                    y: upper,
                    width: w - 6,
                    height: height,
                    fill: i % 2 ? green : blue,
                    opacity: i % 2 ? 0.09 : 0.095,
                  }),
                  _jsx('path', {
                    d: 'M3 ' + upper + ' H' + (w - 3),
                    stroke: i === t.slabs.length - 1 ? blue : muted,
                    strokeWidth: 1.65,
                  }),
                  height >= 25 &&
                    _jsxs('text', {
                      x: w - 10,
                      y: upper + 19,
                      textAnchor: 'end',
                      fill: muted,
                      fontSize: 13,
                      stroke: paper,
                      strokeWidth: 3,
                      paintOrder: 'stroke',
                      children: ['n = ', fmt(n)],
                    }),
                  stage >= 0 && _jsx(Ray, { a: start, b: finish }),
                ],
              },
              part.id,
            );
          }),
          _jsx('path', {
            d: 'M' + base + ' ' + top + ' V' + (h - 7),
            stroke: muted,
            opacity: '.62',
            strokeDasharray: '2 4',
          }),
          !hidden &&
            _jsxs('g', {
              children: [
                other &&
                  _jsxs('g', {
                    opacity: 0.75,
                    'data-chalk-id': t.eye.id,
                    'aria-label': (zh ? '邻近光线 ' : 'Neighboring ray ') + fmt(other.angle) + '°',
                    children: [
                      other.slabs.map((r) =>
                        _jsx(
                          'line',
                          {
                            x1: base + r.x * z,
                            y1: top + (other.depth - r.y) * z,
                            x2: base + r.afterX * z,
                            y2: top + (other.depth - r.afterY) * z,
                            stroke: hot,
                            strokeWidth: 1.5,
                          },
                          r.part.id,
                        ),
                      ),
                      stage >= 1 &&
                        _jsx('line', {
                          x1: base + other.x * z,
                          y1: top,
                          x2: base + other.x * z + Math.sin(other.angle * rad) * len,
                          y2: top - Math.cos(other.angle * rad) * len,
                          stroke: hot,
                          strokeWidth: 1.5,
                        }),
                      seen &&
                        _jsx('line', {
                          x1: base + other.x * z,
                          y1: top,
                          x2: ax,
                          y2: ap,
                          stroke: green,
                          strokeWidth: 1.6,
                          strokeDasharray: '4 3',
                        }),
                    ],
                  }),
                _jsx('path', {
                  d: 'M' + slope + ' ' + (top - 65) + ' v116',
                  stroke: muted,
                  strokeDasharray: '5 4',
                  strokeWidth: 1.1,
                }),
                stage >= 1 && _jsx(Ray, { a: surface, b: view }),
                _jsx('circle', { cx: slope, cy: top, r: 3.1, fill: ink }),
                stage >= 1 &&
                  t.angle > 0 &&
                  _jsx('path', {
                    d:
                      'M' +
                      slope +
                      ' ' +
                      (top - 29) +
                      'a29 29 0 0 1 ' +
                      29 * Math.sin(a) +
                      ' ' +
                      29 * (1 - Math.cos(a)),
                    fill: 'none',
                    stroke: blue,
                    strokeWidth: 1.5,
                  }),
                seen &&
                  _jsx('line', {
                    x1: surface.x,
                    y1: top,
                    x2: ax,
                    y2: ap,
                    stroke: green,
                    strokeDasharray: '6 3.5',
                    strokeWidth: 2.2,
                  }),
                seen && _jsx(Coin, { x: ax, y: ap, out: true }),
              ],
            }),
          _jsx(Coin, { x: base, y: obj.y }),
          _jsxs('text', {
            x: 9,
            y: 21,
            fill: ink,
            fontWeight: 550,
            fontSize: 13,
            children: [zh ? '观察侧' : 'Observer', ' \u00B7 n = ', fmt(t.observer)],
          }),
          _jsx('text', { x: 9, y: 44, fill: muted, fontSize: 13, children: viewLabel }),
          !hidden &&
            _jsx('text', {
              x: slope - 8,
              y: top - 12,
              fill: muted,
              textAnchor: 'end',
              fontSize: 13,
              stroke: paper,
              strokeWidth: 3,
              paintOrder: 'stroke',
              children: zh ? '法线' : 'Normal',
            }),
          label(
            clamp(obj.y + (seen && near ? (ap <= obj.y ? 16 : -16) : 0), top + 14, h - 8),
            obj.y,
            read(t.depth, zh ? '实深' : 'Real'),
            ink,
            t.slabs[0]!.part.id,
          ),
          seen &&
            label(
              clamp(ap + (near ? (ap <= obj.y ? -17 : 17) : 0), top - 3, h - 7),
              ap,
              read(t.apparent, zh ? '视深' : 'Seen'),
              green,
              t.eye.id,
              ax,
            ),
          guess !== undefined &&
            guess >= 0 &&
            top + guess * z < h - 3 &&
            _jsxs('g', {
              transform: 'translate(' + base + ' ' + (top + guess * z) + ')',
              fill: blue,
              children: [
                _jsx('path', { d: 'M19 -1 h38', stroke: blue, strokeDasharray: '2 2', strokeWidth: 1.8 }),
                _jsx('path', { d: 'M8 0 l10 -6 v12Z' }),
                _jsx('text', {
                  x: 60,
                  y: 5,
                  fontSize: 12,
                  stroke: paper,
                  strokeWidth: 3,
                  paintOrder: 'stroke',
                  children: zh ? '我猜' : 'Guess',
                }),
              ],
            }),
          !hidden &&
            _jsx(Grip, {
              id: t.eye.id,
              position: view,
              title: viewLabel,
              drag: turn,
              children: _jsx(Eye, { pt: view, angle: t.angle, active: !!edit }),
            }),
          hidden &&
            predict &&
            _jsx('rect', {
              x: 3,
              y: top,
              width: w - 6,
              height: h - top,
              fill: 'transparent',
              style: { cursor: 'crosshair', touchAction: 'none' },
              onPointerDown: (e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setGuess(e);
              },
              onPointerMove: (e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) setGuess(e);
              },
            }),
        ],
      }),
      _jsxs('div', {
        style: { fontSize: 13, color: muted, display: 'flex', flexWrap: 'wrap', gap: '3px 14px', padding: '3px 0 6px' },
        children: [
          hidden && predict && _jsx('span', { children: zh ? '点出你认为看到的深度。' : 'Mark the apparent depth.' }),
          edit && _jsx('span', { children: zh ? '左右拖动眼睛改变观察角。' : 'Drag the eye sideways.' }),
          !hidden &&
            _jsx('span', {
              children: !t.angle
                ? msg
                : other
                  ? zh
                    ? '两条出射光线分别与法线成 ' + fmt(t.angle) + '°、' + fmt(other.angle) + '°。'
                    : 'Emergent rays at ' + fmt(t.angle) + '° and ' + fmt(other.angle) + '° to the normal.'
                  : zh
                    ? '斜看取这条视线与物体竖线的交点。'
                    : 'Oblique view uses one line of sight at the object’s vertical.',
            }),
          t.unit === 'D' && _jsx('span', { children: zh ? '实深记作 D。' : 'D is the true depth.' }),
          t.eye.approx && _jsx('span', { children: zh ? '折射率取近似值。' : 'Approximate indices.' }),
        ],
      }),
      !hidden && _jsx(Controls, { p: p, t: t }),
    ],
  });
}
