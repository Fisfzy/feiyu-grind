import { direction, electricSelection, heading, pureElectric } from '@/core/model/lecture/chalk/electric-study';
import type { XY } from '@/core/model/lecture/chalk/motion-calc';
import { fieldAt, fmt, mag, n, plus, pos, probeAt, scale, trace } from '@/core/model/lecture/chalk/motion-calc';
import type { ChalkViewProps, Part } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { AxisField, Constant } from './motion-electric';
import { Arrow, blue, fixed, green, Grip, hot, ink, labels, limits, muted, paper, point, rule } from './motion-ink';
export function Field(props: ChalkViewProps) {
  const { scene: s, zh, narrow, pick, hidden } = props;
  const edit = hidden ? undefined : props.edit;
  const w = narrow ? 354 : 560,
    h = narrow ? 298 : 328;
  const probe = s.parts.find((p) => p.kind === 'probe')!;
  const sources = s.parts.filter((p) => p.kind === 'charge');
  const pure = pureElectric(s, probe);
  if (pure && sources.every((p) => p.y === probe.y)) return _jsx(AxisField, { ...props });
  const map = limits([...sources, probe].map(pos), w, h, narrow ? 72 : 120, 86);
  const f = probeAt(s, probe),
    centre = map.screen(f.position);
  const { visible, net, directions } = electricSelection(s, probe, f.fields, hidden);
  const top = Math.max(1e-25, ...visible.map(mag), net ? mag(f.E) : 0);
  const magnetic = !!f.B && probe.q !== undefined;
  const total = mag(f.total);
  const label = labels(w, h, [
    { ...centre, w: 30, h: 32 },
    ...sources.map((q) => ({ ...map.screen(pos(q)), w: 32, h: 34 })),
  ]);
  const vector = (v: XY, norm: number) =>
    plus(centre, { x: (v.x / norm) * (narrow ? 61 : 86), y: (-v.y / norm) * (narrow ? 61 : 86) });
  const handle = (q: Part, p: XY) => {
    const t = map.world(p);
    edit?.({
      set: [{ id: q.id, x: fixed(t.x), y: fixed(t.y) }],
      ...(probe.stage === 1 && q === probe ? {} : { focus: [q.id] }),
    });
  };
  const background = [];
  // Unit-length field marks encode direction only. No sampled point at a singularity.
  if (net)
    for (let x = 25; x < w - 14; x += 34)
      for (let y = 36; y < h - 20; y += 31) {
        if (
          [...sources, probe].some((p) => {
            const pt = map.screen(pos(p));
            return Math.hypot(pt.x - x, pt.y - y) < 30;
          })
        )
          continue;
        if (magnetic)
          background.push(
            _jsx(
              'text',
              { x: x, y: y, fontSize: '14', opacity: '.24', fill: muted, children: f.B > 0 ? '⊙' : '⊗' },
              x + '-' + y,
            ),
          );
        else {
          let field: XY = { x: 0, y: 0 };
          try {
            for (const component of fieldAt(s, map.world({ x, y }))) field = plus(field, component);
          } catch {
            continue;
          }
          if (!mag(field)) continue;
          const d = scale({ x: field.x, y: -field.y }, 8 / mag(field));
          background.push(
            _jsx(
              Arrow,
              { a: { x: x - d.x, y: y - d.y }, b: { x: x + d.x, y: y + d.y }, c: blue, weight: 1.15, alpha: 0.34 },
              x + '-' + y,
            ),
          );
        }
      }
  const main = magnetic ? f.total : f.E;
  const tip = vector(main, magnetic ? Math.max(1e-25, total, mag(f.magnetic), mag(f.electric)) : top);
  const name = magnetic ? 'F = ' + fmt(total) + ' nN' : 'E = ' + fmt(mag(f.E)) + ' N/C';
  return _jsxs(_Fragment, {
    children: [
      _jsxs('svg', {
        role: 'img',
        'aria-label': zh ? '测点和场源' : 'Field sources and probe',
        viewBox: '0 0 ' + w + ' ' + h,
        style: { width: '100%', maxHeight: 408 },
        children: [
          _jsxs('g', {
            stroke: rule,
            strokeDasharray: '3 5',
            fill: 'none',
            children: [
              _jsx('path', { d: 'M10 ' + centre.y + 'H' + (w - 10) + 'M' + centre.x + ' 30V' + (h - 20) }),
              sources.map((q) => _jsx('path', { d: 'M' + point(map.screen(pos(q))) + 'L' + point(centre) }, q.id)),
            ],
          }),
          background,
          _jsx('text', { x: '11', y: '17', fontSize: '12.5', fill: muted, children: 'x \u2192\u3000y \u2191' }),
          _jsx('text', {
            x: w - 9,
            y: '17',
            fontSize: '12.5',
            textAnchor: 'end',
            fill: muted,
            children: magnetic
              ? (f.B > 0 ? '⊙ ' : '⊗ ') + 'B = ' + fmt(Math.abs(f.B)) + ' T'
              : directions
                ? zh
                  ? '箭头只标方向'
                  : 'Direction only'
                : !net
                  ? ''
                  : zh
                    ? '淡箭头只表方向'
                    : 'Pale marks show direction only',
          }),
          !magnetic &&
            (!net || f.fields.length > 1) &&
            visible.map((v) => {
              const i = f.fields.indexOf(v),
                end = vector(v, directions ? mag(v) || 1 : top);
              return _jsxs(
                'g',
                {
                  'data-chalk-id': v.id,
                  'aria-label': v.id + ' · ' + (directions ? heading(v, zh) : fmt(mag(v)) + ' N/C'),
                  children: [
                    _jsx(Arrow, { a: centre, b: end, c: i % 2 ? green : blue, weight: 2.4, dash: '5 2' }),
                    label(end, 'E' + (i + 1), i % 2 ? green : blue, Math.atan2(-v.y, v.x), v.id),
                  ],
                },
                i,
              );
            }),
          magnetic && mag(f.v) > 0 && _jsx(Arrow, { a: centre, b: vector(f.v, mag(f.v)), c: blue, weight: 2.4 }),
          net &&
            _jsxs(_Fragment, {
              children: [
                _jsx(Arrow, { a: centre, b: tip, c: hot, weight: 3 }),
                label(tip, name, hot, Math.atan2(-main.y, main.x), probe.id),
              ],
            }),
          [...sources, probe].map((q) => {
            const p = map.screen(pos(q));
            const isProbe = q === probe;
            const c = isProbe ? green : n(q, 'q') > 0 ? hot : blue;
            const title =
              q.id +
              (q.q !== undefined ? ' ' + fmt(n(q, 'q')) + ' nC' : '') +
              '  (' +
              fmt(n(q, 'x')) +
              ', ' +
              fmt(n(q, 'y')) +
              ') m';
            return _jsxs(
              'g',
              {
                children: [
                  _jsxs(Grip, {
                    id: q.id,
                    title: title,
                    position: p,
                    drag: edit ? (pt) => handle(q, pt) : undefined,
                    focus: pick ? () => pick(q.id) : undefined,
                    children: [
                      _jsx('circle', { cx: p.x, cy: p.y, r: isProbe ? 6 : 14, fill: paper, stroke: c, strokeWidth: 2 }),
                      _jsx('circle', { cx: p.x, cy: p.y, r: isProbe ? 2 : 12, fill: c, opacity: isProbe ? 1 : 0.1 }),
                      !isProbe &&
                        _jsx('text', {
                          x: p.x,
                          y: p.y + 5.6,
                          fill: c,
                          textAnchor: 'middle',
                          fontWeight: '650',
                          fontSize: '19',
                          children: n(q, 'q') === 0 ? '0' : n(q, 'q') > 0 ? '+' : '−',
                        }),
                    ],
                  }),
                  label(
                    p,
                    isProbe
                      ? q.id + (pure && q.q !== undefined ? ' +' + fmt(n(q, 'q')) + ' nC' : '')
                      : q.id + ' ' + fmt(n(q, 'q')) + ' nC',
                    c,
                    Math.PI / 2,
                    q.id,
                  ),
                ],
              },
              q.id,
            );
          }),
          _jsxs('text', {
            x: w / 2,
            y: h - 9,
            fontSize: '12.5',
            fill: ink,
            textAnchor: 'middle',
            children: [
              probe.id + ' (' + fmt(f.position.x) + ', ' + fmt(f.position.y) + ') m',
              magnetic
                ? '　v = (' + fmt(f.v.x) + ', ' + fmt(f.v.y) + ') m/s'
                : !pure && probe.q !== undefined && !hidden
                  ? '　F = ' + fmt(total) + ' nN'
                  : '',
            ],
          }),
        ],
      }),
      pure &&
        _jsxs(_Fragment, {
          children: [
            visible.length > 0 &&
              (!net || visible.length > 1) &&
              _jsx('div', {
                style: { display: 'flex', justifyContent: 'center', gap: '4px 14px', flexWrap: 'wrap', fontSize: 13 },
                children: visible.map((v) =>
                  _jsxs(
                    'span',
                    {
                      'data-chalk-id': v.id,
                      style: { color: f.fields.indexOf(v) % 2 ? green : blue },
                      children: [
                        'E',
                        f.fields.indexOf(v) + 1,
                        ' \u00B7 ',
                        directions ? heading(v, zh) : fmt(mag(v)) + ' N/C · ' + direction(v, zh),
                      ],
                    },
                    v.id,
                  ),
                ),
              }),
            !directions && probe.stage !== 0 && !hidden && _jsx(Constant, { p: probe, zh: zh }),
          ],
        }),
    ],
  });
}
export function Optics({ scene: s, zh, narrow, hidden, preview, edit }: ChalkViewProps) {
  const w = narrow ? 354 : 575,
    h = narrow ? 333 : 372;
  const ray = s.parts.find((p) => p.kind === 'ray')!,
    layers = s.parts.filter((p) => p.kind === 'layer');
  const all = trace(s);
  const legs = hidden && preview !== 'firstFace' ? all.slice(0, 1) : all.slice(0, 1 + (s.at ?? all.length - 1));
  const n0 = n(ray, 'n');
  const span = 1 + layers.reduce((v, p) => v + n(p, 'depth', 1), 0);
  const depths = [1];
  for (const layer of layers) depths.push(depths.at(-1)! + n(layer, 'depth', 1));
  const left = narrow ? 82 : 108;
  // Near critical incidence the outgoing beam may be very long. Keep angles exact, clip only its far end.
  const xs = legs.flatMap((l) => [l.start.x, l.stop.x]);
  const z = Math.max(
    ((h - 60) / span) * 0.64,
    Math.min((h - 46) / span, (w - left - 41) / Math.max(0.01, Math.max(...xs) - Math.min(...xs))),
  );
  const lo = Math.max((-w * 0.36) / z, Math.min(...xs)),
    hi = Math.min((w * 0.36) / z, Math.max(...xs));
  const cx = (left + w) / 2 - ((lo + hi) * z) / 2,
    cy = 18 + (h - 45 - span * z) / 2;
  const xy = (p: XY): XY => ({ x: cx + z * p.x, y: cy + (1 - p.y) * z });
  const normal = xy({ x: 0, y: 0 });
  const angle = n(ray, 'angle');
  const alpha = (angle * Math.PI) / 180;
  const handle = {
    x: normal.x - Math.sin(alpha) * Math.min(z * 0.86, 79),
    y: normal.y - Math.cos(alpha) * Math.min(z * 0.86, 79),
  };
  const last = legs.at(-1)!;
  const current = xy(last.start);
  return _jsxs('svg', {
    role: 'img',
    'aria-label': zh ? '平行分界面与法线' : 'Parallel interfaces and normals',
    viewBox: '0 0 ' + w + ' ' + h,
    style: { width: '100%', maxHeight: 450, overflow: 'hidden' },
    children: [
      layers.map((p, i) => {
        const y = cy + depths[i]! * z;
        return _jsxs(
          'g',
          {
            'data-chalk-id': p.id,
            'aria-label': p.id + ' n=' + String(p.n),
            children: [
              _jsx('rect', {
                x: '0',
                y: y,
                width: w,
                height: n(p, 'depth', 1) * z,
                fill: i % 2 ? green : blue,
                opacity: 0.04 + 0.07 * Math.min(2, n(p, 'n')),
              }),
              _jsx('path', { d: 'M0 ' + y + 'H' + w, stroke: muted, strokeWidth: '1.2' }),
              _jsxs('text', {
                x: 10,
                y: y + Math.min(n(p, 'depth', 1) * z * 0.5 + 4, 23),
                fill: ink,
                fontSize: '13',
                children: ['n = ', fmt(n(p, 'n'))],
              }),
            ],
          },
          p.id,
        );
      }),
      _jsxs('text', { x: '10', y: cy + 13, fontSize: '13', fill: ink, children: ['n = ', fmt(n0)] }),
      legs.map((l, i) => {
        const p = xy(l.start),
          q = xy(l.stop);
        const dist = mag({ x: p.x - q.x, y: p.y - q.y });
        const c = i === 0 ? blue : l.mode === 'reflect' ? hot : green;
        const shown = l.mode === 'incoming' ? q : p;
        const mid = plus(
          shown,
          scale({ x: (i ? q : p).x - shown.x, y: (i ? q : p).y - shown.y }, Math.min(0.58, 58 / Math.max(1, dist))),
        );
        return _jsxs(
          'g',
          {
            'data-chalk-id': l.id,
            'aria-label': l.id + ' ' + fmt(Math.abs(l.angle)) + '°',
            children: [
              i > 0 &&
                _jsx('path', {
                  d: 'M' + p.x + ' ' + (p.y - 41) + 'v82',
                  stroke: muted,
                  strokeDasharray: '4 4',
                  fill: 'none',
                }),
              _jsx('path', { d: 'M' + point(p) + 'L' + point(q), fill: 'none', stroke: c, strokeWidth: 2.4 }),
              _jsx(Arrow, { a: p, b: mid, c: c, weight: 2.6 }),
              _jsx('circle', { cx: shown.x, cy: shown.y, r: 3.1, fill: c }),
            ],
          },
          i,
        );
      }),
      _jsx('path', { d: 'M' + normal.x + ' ' + (normal.y - 63) + 'v116', stroke: ink, strokeDasharray: '4 4' }),
      _jsx('path', {
        d:
          'M' +
          normal.x +
          ' ' +
          (normal.y - 32) +
          ' A32 32 0 0 ' +
          (angle >= 0 ? '0' : '1') +
          ' ' +
          (normal.x - Math.sin(alpha) * 32) +
          ' ' +
          (normal.y - Math.cos(alpha) * 32),
        stroke: blue,
        strokeWidth: '2.2',
        fill: 'none',
      }),
      _jsxs('text', {
        x: normal.x + (angle < 0 ? -9 : 9),
        y: normal.y - 31,
        textAnchor: angle < 0 ? 'end' : 'start',
        fontSize: 14,
        fill: blue,
        children: [fmt(Math.abs(angle)), '\u00B0'],
      }),
      edit &&
        _jsx(Grip, {
          id: ray.id,
          title: zh ? '拖动入射角' : 'Drag incidence angle',
          position: handle,
          drag: (p) =>
            edit({
              set: [
                { id: ray.id, angle: fixed((Math.atan2(normal.x - p.x, Math.max(1, normal.y - p.y)) * 180) / Math.PI) },
              ],
            }),
          children: _jsx('circle', { cx: handle.x, cy: handle.y, r: '7', fill: paper, stroke: blue, strokeWidth: '2' }),
        }),
      legs.length > 1 &&
        _jsxs('text', {
          x: Math.max(left + 10, Math.min(w - 47, current.x + (last.angle >= 0 ? -14 : 14))),
          y: current.y + (last.mode === 'reflect' ? -14 : 23),
          fontSize: '14',
          fontWeight: '550',
          fill: last.mode === 'reflect' ? hot : green,
          stroke: paper,
          paintOrder: 'stroke',
          strokeWidth: 4,
          textAnchor: last.angle >= 0 ? 'end' : 'start',
          children: [fmt(Math.abs(last.angle)), '\u00B0'],
        }),
      _jsx('text', {
        x: w / 2,
        y: h - 7,
        fontSize: '12.5',
        fill: muted,
        textAnchor: 'middle',
        children: zh ? '虚线为法线 · 不表示光强' : 'Dashed normals · intensity omitted',
      }),
    ],
  });
}
