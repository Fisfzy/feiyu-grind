import { snapshotWindow } from '@/core/model/lecture/chalk/wave-edits';
import { timeAt } from '@/core/model/lecture/chalk/wave-field';
import { pointName } from '@/core/model/lecture/chalk/wave-report';
import { extrema, peaks, sample } from '@/core/model/lecture/chalk/wave-solve';
import {
  axisUnit,
  factor,
  length,
  num,
  say,
  scaled,
  seconds,
  tau,
  yValue,
} from '@/core/model/lecture/chalk/wave-units';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import {
  apart,
  arrow,
  arrowDot,
  band,
  blue,
  chart,
  diamond,
  drag,
  green,
  hint,
  hot,
  ink,
  line,
  paper,
  row,
  type Shared,
  styleOf,
  sub,
} from './wave-ui';
function curve(from: number, to: number, marker: number, count: number) {
  const points = Array.from({ length: count + 1 }, (_, i) => (i === count ? to : from + (to - from) * (i / count)));
  if (!points.includes(marker)) points.push(marker);
  return points.sort((a, b) => a - b);
}
export function Plot({ d, space }: { d: Shared; space: boolean }) {
  const { field: n, reading: r, pattern: p, zh, w, extent, edit } = d,
    z = say(zh);
  const height = w < 305 ? 166 : w <= 510 ? 182 : 206;
  const labelWidth = num(-extent / factor(n.unit), 3).length * 7 + 10;
  const left = Math.max(Math.min(labelWidth, 82), w < 270 ? 41 : 54),
    right = w - 13,
    width = right - left;
  const cy = Math.round((height - 15) * 0.5),
    radius = cy - 21;
  const a = space ? n.from : n.start,
    b = space ? n.to : timeAt(n, n.end);
  const marker = space ? r.x : r.t;
  const fraction = space ? (marker - a) / (b - a) : n.at / n.end;
  const screen = (value: number) => left + (width * (value - a)) / (b - a);
  const y = (value: number) => cy - (radius * value) / extent;
  const speedCeiling = n.sources.reduce((s, v) => s + v.amplitude * tau * v.hz, 0);
  const mx = left + width * fraction,
    my = y(r.y);
  const move =
    edit && (!space || !n.local)
      ? (v: number) => edit(space ? snapshotWindow(n, a + (b - a) * v) : { at: Math.round(v * n.end) })
      : undefined;
  const count = Math.ceil(
    Math.max(170, Math.min(480, width * 0.83), 72 * (space ? (b - a) / n.shortest : n.duration * n.fastest)),
  );
  const dots = curve(a, b, marker, count).map((v) => ({
    x: screen(v),
    r: sample(n, space ? v : r.x, space ? r.t : v),
  }));
  function path(f: (v: (typeof dots)[number]['r']) => number) {
    return dots.map((v, i) => `${i ? 'L' : 'M'}${v.x.toFixed(2)} ${y(f(v.r)).toFixed(2)}`).join('');
  }
  const label = space
    ? z('波形图 · 同一时刻', 'Shape at one instant')
    : z(n.unit === 'relative' ? '时间图 · 同一测点' : '振动图 · 同一测点', 'Trace at one point');
  const pin = space || n.local ? `t = ${seconds(r.t)}` : pointName(n, zh);
  const format = (v: number) => (space ? length(v, 4) : seconds(v, 4));
  const name = space ? z('移动测点 x', 'Slide probe x') : z('移动时刻 t', 'Scrub time t');
  const marks = space ? p.envelope : undefined;
  const nodeList = marks ? extrema(a, b, marks.node, marks.spacing) : [];
  const peakList = marks ? extrema(a, b, marks.peak, marks.spacing) : [];
  const outline = space ? !!marks : !!p.beats;
  const single = n.sources.length === 1;
  const layer = n.sources
    .map((w, i) => ({ w, i }))
    .filter((item) => {
      if (single) return false;
      if (marks || (!space && p.beats && n.duration * n.fastest > 3)) return item.w.id === d.inspectId;
      return n.sources.length <= 3 || item.w === n.selected;
    });
  const primary = n.selected,
    peaksOfOne = space && primary.amplitude && single ? peaks(n, primary) : [];
  const beads =
    space && single && n.unit !== 'relative' && width > 170
      ? Array.from({ length: width >= 410 ? 21 : 13 }, (_, i) => a + ((b - a) * (i + 0.5)) / (width >= 410 ? 21 : 13))
          .filter((t) => Math.abs(screen(t) - mx) > 9)
          .map((t) => ({ x: screen(t), v: y(sample(n, t, r.t).y) }))
      : [];
  const crests = peaksOfOne
    .map(screen)
    .filter((x) => x + 24 * primary.sign < right + 2 && x + 24 * primary.sign > left - 2);
  const before = space ? d.guess : !n.local ? undefined : d.guess;
  const guessed = before === undefined ? undefined : y(before * factor(n.unit));
  const unit = axisUnit(n.unit, zh);
  const index = space ? n.point.id : n.medium?.id;
  const attrs = band(
    move ? name : label,
    `${pin} · ${format(marker)} · y = ${yValue(r.y, n.unit, zh)}`,
    fraction,
    move,
    space ? 200 : n.end,
  );
  const showCenter = width > 220 && a < 0 && b > 0 && Math.min(screen(0) - left, right - screen(0)) > 77;
  const valueAt = space ? 'x' : 't';
  return _jsxs('div', {
    style: { minWidth: 0, overflowWrap: 'anywhere' },
    children: [
      _jsxs('div', {
        style: apart,
        children: [
          _jsx('b', { style: { fontWeight: 580 }, children: label }),
          _jsx('span', { style: { color: sub }, children: pin }),
        ],
      }),
      _jsxs('svg', {
        width: w,
        height: height,
        style: chart,
        ...attrs,
        'data-chalk-id': index || undefined,
        children: [
          _jsxs('g', {
            fill: 'none',
            stroke: line,
            children: [
              _jsx('path', {
                d: `M${left} ${cy - radius - 7}V${cy + radius + 8}M${left} ${cy}H${right}`,
                strokeWidth: '1.25',
              }),
              _jsx('path', {
                d: `M${left} ${cy - radius}H${right}M${left} ${cy + radius}H${right}`,
                strokeDasharray: '3 4',
              }),
              showCenter && _jsx('path', { d: `M${screen(0)} ${cy - radius}V${cy + radius}`, strokeDasharray: '3 3' }),
            ],
          }),
          _jsxs('g', {
            fontSize: '12',
            fill: sub,
            textAnchor: 'end',
            children: [
              _jsx('text', { x: left - 6, y: cy - radius + 4, children: num(extent / factor(n.unit), 3) }),
              _jsx('text', { x: left - 6, y: cy + 4, children: '0' }),
              _jsx('text', { x: left - 6, y: cy + radius + 4, children: num(-extent / factor(n.unit), 3) }),
              _jsxs('text', { x: left, y: height - 4, textAnchor: 'start', children: [valueAt, ' = ', format(a)] }),
              showCenter && _jsx('text', { x: screen(0), y: height - 4, textAnchor: 'middle', children: '0' }),
              _jsx('text', { x: right, y: height - 4, children: format(b) }),
            ],
          }),
          outline &&
            _jsxs(_Fragment, {
              children: [
                _jsx('path', {
                  fill: green,
                  fillOpacity: '.055',
                  d:
                    path((q) => q.size) +
                    [...dots]
                      .reverse()
                      .map((v) => `L${v.x.toFixed(2)} ${y(-v.r.size).toFixed(2)}`)
                      .join('') +
                    'Z',
                }),
                _jsx('path', {
                  d: path((q) => q.size) + path((q) => -q.size),
                  stroke: green,
                  strokeDasharray: '3 3',
                  strokeOpacity: '.7',
                  strokeWidth: '1.4',
                  fill: 'none',
                }),
              ],
            }),
          marks &&
            peakList.map((v) =>
              _jsx(
                'path',
                {
                  d: `M${screen(v)} ${y(marks.high)}V${y(-marks.high)}`,
                  stroke: green,
                  strokeOpacity: '.45',
                  strokeWidth: '1',
                  strokeDasharray: '2 3',
                },
                v,
              ),
            ),
          layer.map(({ w: wave, i }) => {
            const st = styleOf(i);
            return _jsx(
              'path',
              {
                'data-chalk-id': wave.id,
                d: path((q) => q.waves[i]!.y),
                stroke: st.color,
                fill: 'none',
                strokeDasharray: st.dash,
                strokeWidth: wave === primary ? 1.8 : 1.25,
                strokeOpacity: wave === primary ? 0.85 : 0.58,
              },
              wave.id,
            );
          }),
          _jsx('path', {
            d: path((v) => v.y),
            stroke: blue,
            strokeWidth: '2.6',
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            fill: 'none',
          }),
          beads.map((dot) =>
            _jsxs(
              'g',
              {
                children: [
                  _jsx('path', {
                    d: `M${dot.x} ${cy}V${dot.v}`,
                    stroke: blue,
                    strokeOpacity: '.28',
                    strokeDasharray: '2 3',
                  }),
                  _jsx('circle', { cx: dot.x, cy: dot.v, r: '2.65', fill: paper, stroke: blue, strokeWidth: '1.5' }),
                ],
              },
              dot.x,
            ),
          ),
          crests.map((x) =>
            _jsxs(
              'g',
              {
                'data-chalk-id': primary.id,
                children: [
                  _jsx('path', {
                    d: `M${x} ${y(primary.amplitude) - 3}v-5h${24 * primary.sign}`,
                    fill: 'none',
                    stroke: blue,
                    strokeWidth: '1.9',
                    strokeLinejoin: 'round',
                  }),
                  arrow(x + 24 * primary.sign, y(primary.amplitude) - 8, primary.sign === 1 ? 0 : 180, blue, 7),
                ],
              },
              x,
            ),
          ),
          nodeList.map((v) =>
            p.kind === 'standing'
              ? _jsx('circle', { cx: screen(v), cy: cy, r: '4.25', fill: paper, stroke: green, strokeWidth: '1.8' }, v)
              : _jsxs(
                  'g',
                  {
                    fill: green,
                    children: [
                      _jsx('circle', { cx: screen(v), cy: y(marks!.low), r: '2.25' }),
                      _jsx('circle', { cx: screen(v), cy: y(-marks!.low), r: '2.25' }),
                    ],
                  },
                  v,
                ),
          ),
          space &&
            n.probes
              .filter((t) => t.id !== n.point.id && t.x >= a && t.x <= b)
              .map((t) => {
                const x = screen(t.x),
                  heightAt = y(sample(n, t.x, r.t).y);
                return _jsxs(
                  'g',
                  {
                    'data-chalk-id': t.id,
                    'aria-label': t.id + ' · ' + length(t.x),
                    children: [
                      _jsx('path', { d: `M${x} ${cy}V${heightAt}`, stroke: ink, strokeDasharray: '3 2' }),
                      _jsx('rect', {
                        x: x - 3.3,
                        y: heightAt - 3.3,
                        width: '6.6',
                        height: '6.6',
                        fill: paper,
                        stroke: ink,
                        strokeWidth: '1.6',
                      }),
                    ],
                  },
                  t.id,
                );
              }),
          Math.abs(my - cy) > 4 &&
            _jsx('path', { d: `M${left} ${my}H${right}`, stroke: hot, strokeOpacity: '.68', strokeDasharray: '1.7 3' }),
          layer.map(({ w: wave, i }) => {
            const yy = y(r.waves[i]!.y);
            if (Math.abs(yy - my) < 8) return null;
            return _jsx(
              'g',
              {
                'data-chalk-id': wave.id,
                fill: styleOf(i).color,
                stroke: paper,
                strokeWidth: '1.2',
                children:
                  i % 2 === 0
                    ? _jsx('circle', { cx: mx, cy: yy, r: '3.3' })
                    : _jsx('rect', { x: mx - 3, y: yy - 3, width: '6', height: '6' }),
              },
              wave.id,
            );
          }),
          _jsxs('g', {
            'data-chalk-id': n.point.id || undefined,
            children: [
              _jsx('path', {
                d: `M${mx} ${cy - radius - 8}V${cy + radius + 7}`,
                stroke: hot,
                opacity: '.83',
                strokeWidth: '1.35',
                strokeDasharray: '3 3',
              }),
              _jsx('path', { d: `M${mx} ${cy}V${my}`, stroke: hot, strokeWidth: '2.25' }),
              guessed !== undefined && guessed >= 5 && guessed <= height - 18 && diamond(mx, guessed, hot, 7.8),
              arrowDot(mx, my, space && speedCeiling ? r.rate / speedCeiling : 0),
            ],
          }),
          _jsx('rect', {
            x: left - 8,
            y: 0,
            width: width + 16,
            height: height,
            fill: 'transparent',
            ...drag(left, right, move),
          }),
        ],
      }),
      _jsxs('div', {
        style: { ...row, ...hint, justifyContent: 'space-between', rowGap: 1 },
        children: [
          (space || n.unit !== 'relative') && _jsxs('span', { children: [z('纵轴', 'Vertical'), ' \u00B7 ', unit] }),
          space && single && n.bound > 0
            ? _jsxs('span', {
                style: { color: blue },
                children: [z('波峰', 'Crest'), ' ', primary.sign === 1 ? '→' : '←', ' ', scaled(primary.speed, 'm/s')],
              })
            : space && p.kind === 'standing'
              ? _jsxs('span', {
                  style: { color: green },
                  children: ['\u25CB ', z('波节', 'Node'), ' \u00B7 ', length(marks!.spacing), ' ', z('间隔', 'apart')],
                })
              : space && p.kind === 'partial'
                ? _jsxs('span', {
                    style: { color: green },
                    children: [z('最小振幅', 'Minimum'), ' ', yValue(marks!.low, n.unit, zh)],
                  })
                : outline
                  ? _jsx('span', { style: { color: green }, children: z('细点线 · 包络', 'Dotted · envelope') })
                  : null,
          move && _jsx('span', { children: space ? z('左右拖测点', 'Drag probe') : z('左右拖时间', 'Drag time') }),
        ],
      }),
    ],
  });
}
