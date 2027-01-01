import { energyFacts, focusK, num, pair, unchanged } from '@/core/model/lecture/chalk/catalyst-reading';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useId } from '@/views/board/native';

import type { Props } from './catalyst-style';
import {
  bareDash,
  blue,
  clamp,
  Drag,
  green,
  halo,
  ink,
  line,
  mix,
  object,
  paper,
  quiet,
  row,
  snap,
  sub,
  svg,
} from './catalyst-style';
/** Both paths terminate on the same two plateaus. A cubic ease on each side
 * joins the three energy levels without overshoot; no x here denotes time. */
function path(left: number, start: number, peak: number, right: number, finish: number, x: number, width: number) {
  const u = x + width * 0.5;
  return (
    `M${left} ${start}H${x} C${x + 0.23 * width} ${start} ${u - 0.21 * width} ${peak} ${u} ${peak}` +
    ` C${u + 0.21 * width} ${peak} ${x + 0.77 * width} ${finish} ${x + width} ${finish} H${right}`
  );
}
function arrow(x: number, y0: number, y1: number, c: string) {
  const length = Math.abs(y1 - y0),
    a = Math.min(5, length * 0.3) * Math.sign(y1 - y0);
  return _jsxs('g', {
    stroke: c,
    strokeWidth: 1.6,
    fill: 'none',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    children: [
      _jsx('path', { d: `M${x - 3} ${y0}h6 M${x} ${y0}V${y1}` }),
      length > 3 && _jsx('path', { d: `M${x - Math.abs(a) * 0.65} ${y1 - a}L${x} ${y1}l${Math.abs(a) * 0.65} ${-a}` }),
    ],
  });
}
export function ProfilePlot({ w, s, p }: Props) {
  const unique = useId().replace(/[^a-z0-9]/gi, '') + '-cat';
  const cat = s.cat;
  if (!cat) return null;
  const { zh, hidden, edit } = p;
  const { left, right, peak, via, unit } = s.profile;
  const narrow = w < 370,
    h = narrow ? 232 : Math.min(310, 215 + w * 0.115);
  const x0 = 12,
    x1 = w - 12,
    mid = w / 2,
    base = h - 30,
    span = x1 - x0;
  const shelf = Math.max(39, span * 0.145);
  const x = x0 + shelf,
    width = span - 2 * shelf;
  const low = Math.min(left, right),
    top = 35,
    bottom = base - 29,
    range = peak - low;
  const y = (v: number) => top + ((peak - v) / range) * (bottom - top);
  const a = y(left),
    b = y(right),
    c = y(via);
  const bare = path(x0, a, top, x1, b, x, width);
  const catalyzed = path(x0, a, c, x1, b, x, width);
  const coincident = unchanged(s);
  const label = (name: string, v: number) =>
    ([...name].length <= (narrow ? 5 : 9) ? name : '') + (unit ? ' ' + num(v) : '');
  const legend = (text: string, v: number) => text + (unit ? ' ' + num(v) : '');
  const guide = (reverse: boolean) => {
    const displayed = reverse ? s.side !== 'forward' : s.side !== 'reverse';
    if (!displayed) return null;
    const origin = reverse ? b : a,
      baseX = reverse ? x1 : x0,
      dir = reverse ? -1 : 1;
    const xHigh = baseX + dir * shelf * 0.24,
      xLow = baseX + dir * shelf * 0.72;
    const sideName = reverse ? (zh ? '逆向' : 'Reverse') : zh ? '正向' : 'Forward';
    const edge = reverse ? 'end' : 'start';
    const title = unit
      ? sideName + ' ' + num(peak - (reverse ? right : left)) + ' → ' + num(via - (reverse ? right : left)) + ' ' + unit
      : sideName;
    return _jsxs('g', {
      ...object(p, s.energies?.id ?? cat.id, title),
      children: [
        [top, c].map((height, i) =>
          _jsx(
            'path',
            {
              d: `M${i ? xLow : xHigh} ${height}H${mid}`,
              stroke: mix(i ? blue : sub, 50),
              strokeWidth: 1.15,
              strokeDasharray: '2 4',
            },
            i,
          ),
        ),
        arrow(xHigh, origin, top, sub),
        !coincident && arrow(xLow, origin, c, blue),
        _jsx('text', { x: baseX, y: top - 10, fill: sub, textAnchor: edge, children: sideName }),
      ],
    });
  };
  const canDrag = edit && unit && s.energies && s.factor !== 1 && !hidden;
  const epsilon = range * 1e-6,
    yMin = Math.max(left, right) + epsilon,
    yMax = peak - epsilon;
  const canName = !hidden && !coincident;
  const viaLabel = legend(zh ? '催化后' : 'Catalyzed', via);
  const highName = legend(zh ? '未催化' : 'Uncatalyzed', peak);
  const hugeLabel =
    !hidden && (c - top < (canDrag ? 65 : 43) || highName.length * 8 > w - 146 || viaLabel.length * 8 > w - 146);
  const centerTitle = hugeLabel ? '' : highName;
  const lowerLabelY = c - (canDrag ? 25 : 11);
  const units =
    (zh ? '标准自由能 G°' : 'Standard free energy G°') + (unit ? ' · ' + unit : zh ? ' · 示意' : ' · schematic');
  const foot = zh ? '反应进程' : 'Reaction coordinate';
  return _jsxs('div', {
    style: { minWidth: 0 },
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between', color: sub, fontSize: 13 },
        children: [
          _jsx('span', {
            ...object(p, s.r.id, pair(s)),
            style: { color: ink, fontWeight: 580, overflowWrap: 'anywhere' },
            children: pair(s),
          }),
          _jsx('span', { ...object(p, s.energies?.id ?? s.r.id, units), children: units }),
        ],
      }),
      _jsxs('svg', {
        width: '100%',
        viewBox: `0 0 ${w} ${h}`,
        style: svg,
        'aria-label': zh ? '自由能与反应进程' : 'Free energy along the reaction coordinate',
        children: [
          _jsx('defs', {
            children: _jsxs('pattern', {
              id: unique,
              width: 7,
              height: 7,
              patternUnits: 'userSpaceOnUse',
              patternTransform: 'rotate(30)',
              children: [
                _jsx('rect', { width: '7', height: '7', fill: mix(blue, 5) }),
                _jsx('path', { d: 'M0 0V7', stroke: mix(blue, 22), strokeWidth: 1.6 }),
              ],
            }),
          }),
          !hidden &&
            !coincident &&
            _jsx('path', { d: bare + 'Z ' + catalyzed + 'Z', fillRule: 'evenodd', fill: 'url(#' + unique + ')' }),
          !hidden && _jsxs(_Fragment, { children: [guide(false), guide(true)] }),
          _jsx('path', {
            d: bare,
            fill: 'none',
            stroke: sub,
            strokeWidth: 2.35,
            strokeDasharray: bareDash,
            ...object(p, s.r.id, highName),
          }),
          !hidden &&
            _jsx('path', {
              d: catalyzed,
              fill: 'none',
              stroke: blue,
              strokeWidth: 2.8,
              strokeLinecap: 'round',
              ...object(p, cat.id, viaLabel),
            }),
          centerTitle &&
            _jsx('text', {
              x: mid,
              y: top - 10,
              fill: sub,
              ...halo,
              textAnchor: 'middle',
              children: coincident && !hidden ? (zh ? '路径重合' : 'Same path') : centerTitle,
            }),
          canName &&
            !hugeLabel &&
            _jsx('text', {
              x: mid,
              y: lowerLabelY,
              ...halo,
              fill: blue,
              fontWeight: 550,
              textAnchor: 'middle',
              children: viaLabel,
            }),
          [
            [x0, a],
            [x1, b],
          ].map(([X, Y], i) =>
            _jsxs(
              'g',
              {
                ...object(p, s.r.id, i ? s.to : s.from),
                children: [
                  _jsx('path', {
                    d: `M${X} ${Y}h${i ? -shelf : shelf}`,
                    stroke: ink,
                    strokeLinecap: 'round',
                    strokeWidth: 2.65,
                  }),
                  _jsx('circle', { cx: X, cy: Y, r: 4, fill: paper, stroke: ink, strokeWidth: 2.1 }),
                  _jsx('text', {
                    x: X,
                    y: Y! + 19,
                    fill: ink,
                    textAnchor: i ? 'end' : 'start',
                    ...halo,
                    children:
                      label(i ? s.to : s.from, i ? right : left) ||
                      (i ? (zh ? '产物' : 'Product') : zh ? '反应物' : 'Reactant'),
                  }),
                ],
              },
              i,
            ),
          ),
          !hidden &&
            focusK(s) &&
            Math.abs(a - b) > 24 &&
            Math.min(a, b) - c > 20 &&
            _jsxs('g', {
              ...object(p, s.r.id, zh ? '两端的标准自由能差' : 'Standard free energy difference'),
              children: [
                _jsx('path', {
                  d: `M${x} ${a}H${mid} M${mid} ${b}H${x + width}`,
                  stroke: green,
                  fill: 'none',
                  strokeDasharray: '2 4',
                }),
                arrow(mid, a, b, green),
                _jsx('text', { x: mid + 9, y: (a + b) / 2 + 4, ...halo, fill: green, children: '\u0394G\u00B0' }),
              ],
            }),
          _jsx('path', { d: `M${x0} ${base}H${x1}m-5 -3 5 3-5 3`, fill: 'none', stroke: sub, strokeWidth: 1.2 }),
          _jsx('text', { x: mid, y: base + 19, fill: sub, textAnchor: 'middle', children: foot }),
          canDrag &&
            via >= yMin &&
            via <= yMax &&
            _jsxs(Drag, {
              label: zh ? '催化后的峰顶' : 'Catalyzed peak',
              id: s.energies!.id,
              min: yMin,
              max: yMax,
              step: range / 100,
              value: via,
              coordinate: (_, v) => peak - ((v - top) / (bottom - top)) * range,
              axis: 'vertical',
              cursor: 'ns-resize',
              move: (value) => edit({ set: [{ id: s.energies!.id, via: clamp(snap(value), yMin, yMax) }] }),
              children: [
                _jsx('circle', { cx: mid, cy: c, r: 17, fill: 'transparent' }),
                _jsx('circle', { cx: mid, cy: c, r: 6, fill: paper, stroke: blue, strokeWidth: 2.2 }),
                _jsx('circle', { cx: mid, cy: c, r: 2.7, fill: blue }),
              ],
            }),
        ],
      }),
      hugeLabel &&
        _jsxs('div', {
          style: { ...row, ...quiet },
          children: [
            _jsxs('span', { children: ['\u2504 ', highName] }),
            _jsxs('span', { style: { color: blue }, children: ['\u2501 ', viaLabel] }),
          ],
        }),
      !hidden &&
        unit &&
        _jsxs('div', {
          style: { ...quiet, color: ink, paddingBlock: 4 },
          'data-chalk-id': s.energies!.id,
          children: [
            energyFacts(s, zh),
            s.factor !== undefined &&
              _jsx('div', {
                style: quiet,
                children: zh
                  ? '峰高与共同倍数分别给定，不从图上反推倍数。'
                  : 'Peak heights and the rate multiplier are supplied independently.',
              }),
          ],
        }),
      !hidden &&
        !unit &&
        _jsxs('div', {
          style: { ...row, justifyContent: 'space-between', fontSize: 13, color: sub },
          children: [
            s.illustrated && _jsx('span', { children: zh ? '示意取产物较低' : 'Illustrated with the product lower' }),
            _jsx('span', {
              style: { color: green, fontWeight: 550 },
              children: zh ? '两端高度差 ΔG° 不变' : 'Same endpoint ΔG°',
            }),
          ],
        }),
      !hidden &&
        _jsx('div', {
          style: { ...quiet, borderTop: '1px solid ' + line, paddingTop: 6, marginTop: 5 },
          children: zh
            ? '横轴表示反应进程，不能读出耗时。每条路径简化为 1 个峰，真实反应可能有多步。'
            : 'The horizontal axis shows a path, not elapsed time. One peak per route here. Actual reactions can have several steps.',
        }),
    ],
  });
}
