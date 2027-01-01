import { direction, electricSelection } from '@/core/model/lecture/chalk/electric-study';
import { coulomb, fmt, mag, n, probeAt } from '@/core/model/lecture/chalk/motion-calc';
import type { ChalkViewProps, Part } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { Arrow, blue, fixed, green, Grip, hot, ink, muted, paper, rule, textBox } from './motion-ink';
const sub = (i: number) =>
  String(i + 1)
    .split('')
    .map((v) => '₀₁₂₃₄₅₆₇₈₉'[Number(v)])
    .join('');
const chargeColor = (p: Part) => (!n(p, 'q') ? muted : n(p, 'q') > 0 ? hot : blue);
export function Constant({ p, zh, axis = false }: { p: Part; zh: boolean; axis?: boolean }) {
  const k = coulomb(p);
  return _jsxs('div', {
    'data-chalk-id': p.id,
    style: { fontSize: 12.5, color: muted, lineHeight: 1.55, textAlign: 'center' },
    children: [
      axis && n(p, 'y') !== 0 && _jsxs('span', { children: ['y = ', fmt(n(p, 'y')), ' m \u00B7 '] }),
      p.k === undefined ? (zh ? '真空近似值  ' : 'Vacuum value  ') : '',
      'k ',
      p.k === undefined ? '≈' : '=',
      ' ',
      k >= 1e8 ? String(k / 1e9) + ' × 10⁹' : String(k),
      ' N\u00B7m\u00B2/C\u00B2',
    ],
  });
}
/** One common distance axis, with all field arrows based at the same probe.
 * Size the vector scale using *only* the readings currently being explained. */
export function AxisField({ scene: s, zh, narrow, hidden, edit, pick }: ChalkViewProps) {
  const w = narrow ? 336 : 552,
    probe = s.parts.find((p) => p.kind === 'probe')!;
  const cs = s.parts.filter((p) => p.kind === 'charge');
  const parts = [...cs, probe],
    xs = parts.map((p) => n(p, 'x'));
  const left = Math.min(...xs),
    right = Math.max(...xs),
    extent = right - left;
  const unit = Math.max(...xs.map(Math.abs)) < 1 ? 'cm' : 'm';
  const ratio = unit === 'cm' ? 100 : 1;
  const pos = (p: Part) => 48 + ((n(p, 'x') - left) / extent) * (w - 106);
  const at = pos(probe);
  const f = probeAt(s, probe),
    { visible, net, directions } = electricSelection(s, probe, f.fields, hidden);
  const rows = visible.map((v) => {
    const i = cs.findIndex((a) => a.id === v.id);
    return {
      id: v.id,
      text: 'E' + sub(i),
      v: directions ? { x: Math.sign(v.x), y: 0 } : { x: v.x, y: v.y },
      color: chargeColor(cs[i]!),
      net: false,
    };
  });
  if (net && cs.length === 1) rows[0]!.text = 'E = E₁';
  else if (net) rows.push({ id: probe.id, text: zh ? '合场' : 'Net', v: f.E, color: green, net: true });
  const sorted = [...parts].sort((a, b) => pos(a) - pos(b));
  const gap = Math.min(...sorted.slice(1).map((p, i) => pos(p) - pos(sorted[i]!)));
  const bracket =
    cs.length <= 2 &&
    cs.every(
      (c) => textBox(fmt(Math.abs(n(c, 'x') - f.position.x) * ratio) + ' ' + unit, 13) + 5 < Math.abs(at - pos(c)),
    ) &&
    gap > 58 &&
    (cs.length === 1 || pos(sorted[1]!) === at);
  const levels: number[] = [];
  const tags = sorted.map((p) => {
    const isP = p === probe,
      x = pos(p);
    const charge = isP && p.q === undefined ? '' : (n(p, 'q') > 0 ? ' +' : ' ') + fmt(n(p, 'q')) + ' nC';
    const r = fmt(Math.abs(n(p, 'x') - f.position.x) * ratio) + ' ' + unit;
    const title = p.id + charge;
    const coord = 'x = ' + fmt(n(p, 'x') * ratio) + ' ' + unit;
    const detail = !isP && !bracket ? 'r = ' + r : '';
    const size = Math.min(w - 12, Math.max(textBox(title, 14), textBox(coord, 13), textBox(detail, 13)));
    const tx = Math.min(w - size / 2 - 5, Math.max(size / 2 + 5, x));
    let lane = levels.findIndex((e) => e < tx - size / 2 - 6);
    if (lane < 0) lane = levels.length;
    levels[lane] = tx + size / 2;
    return { p, x, isP, tx, lane, title, coord, detail, size, color: isP ? green : chargeColor(p) };
  });
  const block = bracket ? 39 : 54,
    y = levels.length * block + 21;
  const first = y + (bracket ? 74 : 44),
    h = rows.length ? first + 43 * rows.length - 12 : y + (bracket ? 56 : 24);
  const plus = rows.some((row) => row.v.x > 0),
    minus = rows.some((row) => row.v.x < 0);
  const space = Math.min(plus ? w - 15 - at : Infinity, minus ? at - 15 : Infinity);
  const scale = directions ? 27 : Number.isFinite(space) ? space / Math.max(...rows.map((row) => mag(row.v))) : 0;
  const radius = Math.max(5, Math.min(13, gap * 0.44));
  return _jsxs('div', {
    style: { maxWidth: w + 50, margin: '0 auto' },
    children: [
      _jsxs('svg', {
        role: 'img',
        'aria-label': zh ? '同一直线上的电荷和测点' : 'Charges and probe on a line',
        viewBox: '0 0 ' + w + ' ' + h,
        style: { width: '100%', display: 'block', fontVariantNumeric: 'tabular-nums' },
        children: [
          _jsx(Arrow, { a: { x: 9, y }, b: { x: w - 22, y }, c: muted, weight: 1.4 }),
          _jsx('text', { x: w - 14, y: y + 4, fill: ink, fontSize: '15', fontStyle: 'italic', children: 'x' }),
          tags.map(({ p, x, tx, lane }) =>
            _jsx(
              'path',
              {
                d: 'M' + tx + ' ' + (block * (lane + 1) - 1) + 'L' + x + ' ' + (y - 11),
                fill: 'none',
                stroke: muted,
                opacity: '.52',
                strokeDasharray: '2 3',
              },
              p.id,
            ),
          ),
          tags.map(({ p, x, tx, title, coord, lane, detail, color, isP, size }) => {
            const center = { x, y },
              r = isP ? Math.min(8, radius) : radius;
            const label = title + ' · ' + coord + (detail ? ' · ' + detail : '');
            const move =
              edit && !hidden
                ? (pt: { x: number }) =>
                    edit({
                      set: [{ id: p.id, x: fixed(left + ((pt.x - 48) / (w - 106)) * extent) }],
                      ...(probe.stage === 1 && isP ? {} : { focus: [p.id] }),
                    })
                : undefined;
            return _jsxs(
              'g',
              {
                children: [
                  _jsxs('g', {
                    'data-chalk-id': p.id,
                    'aria-label': label,
                    transform: 'translate(' + tx + ',' + (lane * block + 16) + ')',
                    onClick: () => pick?.(p.id),
                    textAnchor: 'middle',
                    style: { cursor: pick ? 'pointer' : undefined },
                    children: [
                      _jsx('rect', {
                        x: -size / 2 - 2,
                        y: '-14',
                        width: size + 4,
                        height: detail ? 51 : 35,
                        fill: paper,
                      }),
                      _jsx('text', {
                        fontSize: '14',
                        fontWeight: 610,
                        fill: color,
                        ...(textBox(title, 14) > size ? { textLength: size, lengthAdjust: 'spacingAndGlyphs' } : {}),
                        children: title,
                      }),
                      _jsx('text', { y: '16', fontSize: '13', fill: ink, children: coord }),
                      detail && _jsx('text', { y: '32', fontSize: '13', fill: muted, children: detail }),
                    ],
                  }),
                  _jsxs(Grip, {
                    id: p.id,
                    title: label,
                    position: center,
                    drag: move,
                    focus: () => pick?.(p.id),
                    children: [
                      _jsx('circle', { cx: x, cy: y, r: r, fill: paper, stroke: color, strokeWidth: '2.2' }),
                      isP
                        ? _jsx('circle', { cx: x, cy: y, r: '3.1', fill: green })
                        : _jsxs(_Fragment, {
                            children: [
                              _jsx('circle', { cx: x, cy: y, r: r - 1, fill: color, opacity: '.1' }),
                              _jsx('text', {
                                x: x,
                                y: y + r * 0.4,
                                textAnchor: 'middle',
                                fill: color,
                                fontWeight: '650',
                                fontSize: 1.42 * r,
                                children: n(p, 'q') > 0 ? '+' : n(p, 'q') < 0 ? '−' : '0',
                              }),
                            ],
                          }),
                    ],
                  }),
                ],
              },
              p.id,
            );
          }),
          bracket &&
            cs.map((c) => {
              const x = pos(c),
                value = fmt(Math.abs(n(c, 'x') - f.position.x) * ratio) + ' ' + unit;
              return _jsxs(
                'g',
                {
                  'data-chalk-id': c.id,
                  'aria-label': c.id + ' ↔ ' + probe.id + ' · ' + value,
                  children: [
                    _jsx('path', {
                      d: 'M' + x + ' ' + (y + 19) + 'v6H' + at + 'v-6',
                      fill: 'none',
                      stroke: muted,
                      opacity: '.8',
                    }),
                    _jsx('text', {
                      x: (x + at) / 2,
                      y: y + 42,
                      fontSize: '13',
                      textAnchor: 'middle',
                      fill: ink,
                      children: value,
                    }),
                  ],
                },
                c.id,
              );
            }),
          !!rows.length &&
            _jsx('path', {
              d: 'M' + at + ' ' + (y + 12) + 'V' + (h - 4),
              stroke: muted,
              strokeDasharray: '2 4',
              opacity: '.53',
            }),
          rows.map((r, i) => {
            const cy = first + i * 43,
              reading = directions ? direction(r.v, zh) : fmt(mag(r.v)) + ' N/C · ' + direction(r.v, zh);
            const a = { x: at, y: cy + 15 },
              b = { x: at + r.v.x * scale, y: a.y };
            return _jsxs(
              'g',
              {
                'data-chalk-id': r.id,
                'aria-label': r.text + ' · ' + reading,
                children: [
                  r.net && _jsx('line', { x1: '9', x2: w - 9, y1: cy - 17, y2: cy - 17, stroke: rule }),
                  _jsx('text', { x: '10', y: cy, fontSize: '15', fill: r.color, fontWeight: 620, children: r.text }),
                  ((directions && i === 0) || (rows.length === 1 && !net)) &&
                    _jsx('text', {
                      x: '43',
                      y: cy,
                      fontSize: '12.5',
                      fill: muted,
                      children: zh ? '箭头只表方向' : 'Direction only',
                    }),
                  _jsx('text', {
                    x: w - 9,
                    y: cy,
                    textAnchor: 'end',
                    fontSize: '14.5',
                    fontWeight: r.net ? 620 : 500,
                    fill: r.net ? green : ink,
                    children: reading,
                  }),
                  _jsx('circle', { cx: at, cy: a.y, r: '2.2', fill: r.color }),
                  _jsx(Arrow, { a: a, b: b, c: r.color, weight: r.net ? 3 : 2.25 }),
                ],
              },
              r.id,
            );
          }),
        ],
      }),
      !directions && probe.stage !== 0 && !hidden && _jsx(Constant, { p: probe, zh: zh, axis: true }),
    ],
  });
}
