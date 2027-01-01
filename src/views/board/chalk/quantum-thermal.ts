import { energy, energyLabel, fmt, pair, thermalLabel } from '@/core/model/lecture/chalk/quantum-base';
import { chance, partition, type Thermal } from '@/core/model/lecture/chalk/quantum-thermal';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import {
  blue,
  Curve,
  Diamond,
  green,
  Guess,
  hint,
  hot,
  hr,
  ink,
  line,
  paper,
  type Props,
  row,
  scrub,
  sub,
  target,
  textButton,
} from './quantum-ui';
export function Ladder({
  t,
  w,
  scene,
  zh,
  hidden,
  apply,
  select,
  selected,
  predict,
  guess,
}: Props & {
  t: Thermal;
}) {
  const [chart, mode] = useState<'mean' | 'heat' | 'chance'>('mean');
  const z = pair(zh),
    active = hidden ? t.selected : (t.levels.find((l) => l.id === selected.id) ?? t.selected);
  const rows = [...t.levels].sort((a, b) => b.energy - a.energy);
  const min = rows.at(-1)!.energy,
    max = rows[0]!.energy;
  const dy = w < 440 ? 49 : 54,
    header = 35,
    h = header + rows.length * dy + 5;
  const x0 = w < 440 ? 14 : 26,
    x1 = w < 440 ? 36 : 61;
  const left = w < 440 ? 65 : 105,
    right = w - (w < 440 ? 66 : 79),
    span = right - left;
  const baseline = (i: number) => header + dy * i + 25;
  const y = (value: number) =>
    min === max
      ? (baseline(0) + baseline(rows.length - 1)) / 2
      : baseline(0) + ((max - value) / (max - min)) * (rows.length - 1) * dy;
  const highlight = active.id;
  const interactive = hidden ? predict : undefined;
  const sweep = t.end > 0 && t.from !== t.to;
  const seek = apply ? (at: number) => apply({ at }) : undefined;
  const trend =
    hidden || !sweep
      ? []
      : Array.from({ length: t.end + 1 }, (_, i) => {
          const state = t.sample(i);
          return chart === 'mean'
            ? state.mean
            : chart === 'heat'
              ? state.heat
              : 100 * state.levels.find((l) => l.id === highlight)!.p;
        });
  const options = [
    ['mean', z('平均能量', 'Mean energy')],
    ['chance', z('这层的概率', 'Level probability')],
    ['heat', z('热容', 'Heat capacity')],
  ] as const;
  const unit = t.unit === 'ε' ? '' : ' K';
  const label =
    chart === 'mean'
      ? energy(t.mean, t.unit, true)
      : chart === 'heat'
        ? `${t.unit.endsWith('/mol') ? 'C/R' : 'C/k_B'} = ${fmt(t.heat)}`
        : `P(${highlight}) = ${chance(t, active)}`;
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between', padding: '5px 3px 4px' },
        children: [
          _jsx('b', {
            'data-chalk-id': t.bath.id,
            style: { color: ink },
            children: thermalLabel(t.unit, t.temperature),
          }),
          !hidden && _jsx('span', { style: { color: sub }, children: partition(t) }),
        ],
      }),
      _jsxs('svg', {
        width: w,
        height: h,
        style: { display: 'block', fontFamily: 'inherit' },
        role: 'group',
        'aria-label': z('能级和各层概率', 'Energy levels and populations'),
        children: [
          _jsx('text', { x: x0, y: '18', fill: ink, fontSize: '12', children: energyLabel(t.unit) }),
          _jsx('text', {
            x: w - 5,
            y: '18',
            fill: sub,
            fontSize: '12',
            textAnchor: 'end',
            children: z('整层占比', 'Share per level'),
          }),
          _jsx('path', {
            d: `M${x0} ${h - 10}V${header}m-3 5l3 -5 3 5`,
            stroke: sub,
            fill: 'none',
            strokeWidth: '1.2',
          }),
          rows.map((l, i) => {
            const y0 = baseline(i),
              ey = y(l.energy),
              lit = l.id === highlight,
              c = lit ? blue : ink;
            const p = scene.parts.find((o) => o.id === l.id)!;
            const description =
              `${l.id} · ${energy(l.energy, t.unit)} · g=${l.g}` + (hidden ? '' : ' · ' + chance(t, l));
            const width = hidden ? 0 : span * l.p;
            const label = l.id.length > 10 ? l.id.slice(0, 5) + '…' + i : l.id;
            const showGuess = t.selected.id === l.id;
            return _jsxs(
              'g',
              {
                ...target(p, description, select),
                children: [
                  lit &&
                    _jsx('rect', {
                      x: left - 7,
                      y: y0 - 26,
                      width: w - left + 5,
                      height: dy - 3,
                      rx: '6',
                      fill: blue,
                      opacity: '.045',
                    }),
                  _jsx('path', {
                    d: `M${x0} ${ey}H${x1}L${left - 8} ${y0}`,
                    fill: 'none',
                    stroke: lit ? blue : sub,
                    opacity: lit ? 1 : 0.66,
                    strokeWidth: lit ? 1.5 : 1,
                    strokeDasharray: '3 3',
                  }),
                  _jsx('path', { d: `M${x0} ${ey}H${x1}`, stroke: c, strokeWidth: '2.5', strokeLinecap: 'round' }),
                  _jsxs('text', {
                    x: left,
                    y: y0 - 10,
                    fontSize: '12.5',
                    fill: c,
                    fontWeight: lit ? 650 : 500,
                    children: [label, ' \u00B7 ', fmt(l.energy, w < 440 ? 4 : 6)],
                  }),
                  _jsxs('text', {
                    x: w - 5,
                    y: y0 - 10,
                    fontSize: '12',
                    fill: sub,
                    textAnchor: 'end',
                    children: ['g = ', l.g],
                  }),
                  _jsx('rect', { x: left, y: y0 - 3, width: span, height: 12, rx: '3', fill: line, opacity: '.65' }),
                  !hidden &&
                    _jsxs(_Fragment, {
                      children: [
                        _jsx('rect', {
                          x: left,
                          y: y0 - 3,
                          width: width,
                          height: 12,
                          rx: '2',
                          fill: lit ? blue : sub,
                          opacity: '.5',
                        }),
                        _jsx('rect', { x: left, y: y0 - 3, width: width / l.g, height: 12, rx: '2', fill: c }),
                        l.g <= 16 &&
                          width / l.g >= 3 &&
                          Array.from({ length: l.g - 1 }, (_, j) =>
                            _jsx(
                              'path',
                              {
                                d: `M${left + (width * (j + 1)) / l.g} ${y0 - 3}v12`,
                                stroke: paper,
                                strokeWidth: '1.2',
                              },
                              j,
                            ),
                          ),
                      ],
                    }),
                  _jsx('text', {
                    x: w - 5,
                    y: y0 + 8,
                    fontSize: '12.5',
                    fontWeight: lit ? 650 : 500,
                    textAnchor: 'end',
                    fill: c,
                    children: hidden ? '?' : chance(t, l),
                  }),
                  showGuess && guess !== undefined && _jsx(Diamond, { x: left + (span * guess) / 100, y: y0 + 3 }),
                  showGuess &&
                    hidden &&
                    _jsx('rect', {
                      x: left,
                      y: y0 - 14,
                      width: span,
                      height: '34',
                      fill: 'transparent',
                      ...scrub(w, left, span, 100, interactive),
                    }),
                ],
              },
              l.id,
            );
          }),
          !hidden &&
            _jsxs('g', {
              'aria-label': energy(t.mean, t.unit, true),
              children: [
                _jsx('path', {
                  d: `M${x0 - 6} ${y(t.mean)}H${x1}`,
                  stroke: hot,
                  strokeWidth: '2',
                  strokeDasharray: '3 2',
                }),
                _jsx('circle', { cx: x0, cy: y(t.mean), r: '4.7', fill: hot, stroke: paper, strokeWidth: '1.4' }),
              ],
            }),
        ],
      }),
      (hidden || guess !== undefined) && _jsx(Guess, { hidden: hidden, guess: guess, predict: predict, zh: zh }),
      hidden
        ? _jsxs('div', {
            style: hint,
            children: [
              z('g 是同一能量上的状态数。', 'g counts equal-energy states.'),
              predict && z('把标记放在整层的概率条上。', ' Mark the share of the whole level.'),
            ],
          })
        : _jsxs(_Fragment, {
            children: [
              _jsxs('div', {
                style: { ...row, ...hint },
                children: [
                  _jsxs('span', {
                    children: [
                      _jsx('b', { style: { color: blue }, children: '\u25B0' }),
                      ' ',
                      z('深色是一个态', 'Dark segment = one state'),
                    ],
                  }),
                  _jsxs('span', {
                    children: [
                      _jsx('b', { style: { color: hot }, children: '\u25CF' }),
                      ' ',
                      z('平均能量', 'Mean energy'),
                    ],
                  }),
                  _jsx('span', { children: z('g 是简并度', 'g = degeneracy') }),
                ],
              }),
              _jsx('div', {
                style: { ...row, ...hr },
                children: options.map(([id, name]) =>
                  _jsx(
                    'button',
                    {
                      type: 'button',
                      'aria-pressed': chart === id,
                      style: {
                        ...textButton,
                        ...(chart === id ? { fontWeight: 600, color: blue, borderBottomColor: blue } : {}),
                      },
                      onClick: () => mode(id),
                      children: name,
                    },
                    id,
                  ),
                ),
              }),
              _jsxs('div', {
                style: { ...row, justifyContent: 'space-between', marginTop: 5 },
                children: [
                  _jsx('strong', { style: { fontWeight: 600, color: ink }, children: label }),
                  seek && sweep && _jsx('span', { style: hint, children: z('拖动曲线上的竖线', 'Drag the cursor') }),
                ],
              }),
              sweep &&
                _jsx(Curve, {
                  w: w,
                  series: trend,
                  at: t.at,
                  name: z('改变平衡温度', 'Sweep equilibrium temperature'),
                  first: fmt(t.from) + unit,
                  last: fmt(t.to) + unit,
                  color: chart === 'heat' ? green : blue,
                  set: seek,
                  ...(chart === 'chance' ? { min: 0, max: 100 } : chart === 'heat' ? { min: 0 } : {}),
                }),
              _jsxs('div', {
                style: hint,
                children: [
                  sweep && t.unit === 'ε' ? 'k_B T/ε · ' : '',
                  sweep
                    ? z(
                        '横轴扫过不同温度的平衡态，不表示加热用时。',
                        'Each point is equilibrium at one temperature. The axis is not elapsed time.',
                      )
                    : z('每个能级都按列出的简并度计数。', 'Each level counts the stated degeneracy.'),
                ],
              }),
            ],
          }),
    ],
  });
}
