import { args, firstSample, indexAt, sampleCount } from '@/core/model/lecture/chalk/signal-network';
import { fmt } from '@/core/model/lecture/chalk/signal-read';
import { columnAt } from '@/core/model/lecture/chalk/signal-samples';
import { columns, type Trace } from '@/core/model/lecture/chalk/signal-solve';
import type { Part } from '@/core/model/lecture/chalk/types';
import type { KeyboardEvent } from '@/views/board/native';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useRef } from '@/views/board/native';

import { alias, blue, dim, hot, ink, line, paper } from './signal-diagram';
import { Waves } from './signal-waves';
type Select = (id: string, index?: number) => void;
type Props = {
  t: Trace;
  p: Part;
  width: number;
  zh: boolean;
  hidden: boolean;
  masked?: boolean;
  select: Select;
  seek?: ((frame: number) => void) | undefined;
  selected?:
    | {
        id: string;
        index: number;
      }
    | undefined;
};
const values = (p: Part) => p.values as number[];
const label = (value: number) => fmt(value, 10).replace(/^-/, '−');
const mark = (s: string, index: number) => s + '[' + index + ']';
const factor = (v: number) => (v < 0 ? '(' + label(v) + ')' : label(v));
/** Never derive an axis or a label from the answer in prediction mode. */
function Given({ p, zh, select, shade }: { p: Part; zh: boolean; select: Select; shade: string }) {
  return _jsxs('div', {
    'data-chalk-id': p.id,
    style: { padding: '6px 3px 10px', minWidth: 0 },
    children: [
      _jsxs('div', {
        style: { color: shade, fontWeight: 600, marginBottom: 5, overflowWrap: 'anywhere' },
        children: [
          p.id,
          '[n] ',
          _jsxs('span', {
            style: { color: dim, fontWeight: 400 },
            children: [' \u00B7 ', zh ? '首项下标' : 'First index', ' ', firstSample(p)],
          }),
        ],
      }),
      _jsx('div', {
        style: { display: 'flex', overflowX: 'auto', borderBottom: '1px solid ' + line, paddingBottom: 3 },
        children: values(p).map((value, i) =>
          _jsxs(
            'button',
            {
              type: 'button',
              style: {
                font: 'inherit',
                background: 'transparent',
                border: 0,
                cursor: 'pointer',
                padding: '3px 11px',
                flex: '1 0 auto',
                color: shade,
              },
              onClick: () => select(p.id, firstSample(p) + i),
              'aria-label': mark(p.id, firstSample(p) + i) + ' = ' + value,
              children: [
                _jsxs('span', {
                  style: { display: 'block', fontSize: 12, color: dim },
                  children: ['n = ', firstSample(p) + i],
                }),
                _jsx('b', { style: { fontSize: 15 }, children: label(value) }),
              ],
            },
            i,
          ),
        ),
      }),
    ],
  });
}
/** Fixed k coordinates. The second row really moves one column per output tick.
 * A long pair scrolls as a single sheet; the two rows can never drift apart. */
export function Overlap({ t, p, width: w, zh, hidden, masked, select, seek, selected }: Props) {
  const z = (cn: string, en: string) => (zh ? cn : en);
  const ids = args(p),
    x = t.byId.get(ids[0]!)!,
    h = t.byId.get(ids[1]!)!;
  const n = indexAt(t),
    x0 = firstSample(x),
    h0 = firstSample(h);
  const vx = values(x),
    vh = values(h);
  const box = useRef<HTMLDivElement>(null);
  const plain = hidden && !masked;
  const pairs = plain ? [] : columns(t, p);
  const spot = plain ? undefined : columnAt(p, n);
  const byK = new Map(pairs.map((a) => [a.k, a]));
  const count = sampleCount(x) + 2 * (sampleCount(h) - 1);
  const first = x0 - vh.length + 1;
  const letter = (s: Part) => alias(s, t, 5);
  const maxLabel = (s: Part) =>
    Math.max(...[firstSample(s), firstSample(s) + sampleCount(s) - 1].map((i) => mark(letter(s), i).length));
  // Tabulate the widest possible input labels, including both padded ends.
  // Neither the hidden result nor the current frame changes the column pitch.
  const digits = Math.max(
    maxLabel(x),
    maxLabel(h),
    mark(letter(h), h0 - vx.length + 1).length,
    mark(letter(h), h0 + vh.length + vx.length - 2).length,
  );
  const longest = (vs: number[]) => Math.max(...vs.map((v) => factor(v).length));
  const formula = longest(vx) + 1 + longest(vh);
  const cell = Math.max(52, Math.ceil(digits * 6.8 + 9), Math.ceil(formula * 6.8 + 16), Math.min(110, (w - 6) / count));
  const span = Math.ceil(cell * count + 4);
  const pos = (k: number) => 2 + (k - first + 0.5) * cell;
  const lo = Math.max(x0, n - h0 - vh.length + 1),
    hi = Math.min(x0 + vx.length - 1, n - h0);
  const center = pos(spot ?? (cell * vx.length <= w - 4 ? x0 + (vx.length - 1) / 2 : (lo + hi) / 2));
  const extent = Math.max(0, ...vx.concat(vh).map(Math.abs)) || 1;
  const over = span > w + 1;
  useEffect(() => {
    if (!box.current || !over) return;
    box.current.scrollLeft = Math.max(0, Math.round(center - w / 2));
  }, [center, hidden, over, plain, w]);
  if (plain)
    return _jsxs('div', {
      style: { display: 'grid', gap: 3, minWidth: 0, paddingTop: 2 },
      children: [
        _jsxs('div', {
          style: { display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
          children: [
            _jsxs('strong', {
              style: { fontSize: 16, color: blue },
              'data-chalk-id': p.id,
              children: [mark(p.id, n), ' = ?'],
            }),
            _jsx('span', { style: { color: dim }, children: z('两列范围外都取 0', 'Zero outside both sequences') }),
          ],
        }),
        _jsx(Given, { p: x, zh: zh, select: select, shade: ink }),
        _jsx(Given, { p: h, zh: zh, select: select, shade: blue }),
      ],
    });
  const sized = (s: string) =>
    s.length * 8 > cell - 6 ? { textLength: cell - 6, lengthAdjust: 'spacingAndGlyphs' as const } : {};
  const stem = (s: Part, i: number, base: number, k: number) => {
    const index = i + firstSample(s),
      v = values(s)[i]!,
      u = pos(k),
      b = base - (15 * v) / extent;
    const upper = s === x && base < 100;
    const pair = byK.get(k);
    const shade = pair && (spot === undefined || spot === k) ? (upper ? ink : blue) : dim;
    const name = mark(letter(s), index),
      amount = label(v);
    const chosen = selected?.id === s.id && selected.index === index;
    const choose = () => select(s.id, index);
    const keydown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        choose();
      }
    };
    return _jsxs(
      'g',
      {
        transform: 'translate(' + u + ' 0)',
        'data-chalk-id': s.id,
        'data-sample': index,
        'data-k': k,
        tabIndex: seek ? 0 : undefined,
        role: 'button',
        onKeyDown: keydown,
        onClick: choose,
        'aria-label': mark(s.id, index) + ' = ' + fmt(v, 12),
        style: { cursor: 'pointer' },
        children: [
          _jsx('rect', {
            x: -cell * 0.48,
            y: base - 39,
            width: cell * 0.96,
            height: 78,
            rx: 5,
            fill: 'transparent',
            stroke: chosen ? blue : 'none',
            strokeDasharray: '3 2',
          }),
          _jsx('text', {
            y: base - 25,
            textAnchor: 'middle',
            fontSize: '12',
            fill: shade,
            ...sized(name),
            children: name,
          }),
          _jsx('path', { d: 'M0 ' + base + 'V' + b, stroke: shade, strokeWidth: '2.5', strokeLinecap: 'round' }),
          upper
            ? _jsx('circle', { cy: b, r: 3.45, fill: shade })
            : _jsx('rect', { x: -3.2, y: b - 3.2, width: 6.4, height: 6.4, fill: shade, rx: 1 }),
          _jsx('text', {
            y: base + 35,
            textAnchor: 'middle',
            fontSize: '14',
            fontWeight: pair ? 600 : 400,
            fill: shade,
            ...sized(amount),
            children: amount,
          }),
        ],
      },
      i,
    );
  };
  const padding = (k: number, j: number) => {
    const name = mark(letter(h), j);
    const cue = z('补零', 'pad');
    return _jsxs('g', {
      transform: 'translate(' + pos(k) + ' 0)',
      'data-chalk-id': h.id,
      'data-padding': j,
      'data-k': k,
      role: 'img',
      'aria-label': mark(h.id, j) + ' = 0 · ' + z('超出范围，补零', 'outside range, zero padded'),
      children: [
        _jsx('text', { y: '110', textAnchor: 'middle', fontSize: '12', fill: dim, ...sized(name), children: name }),
        _jsx('rect', {
          x: -4,
          y: 131,
          width: 8,
          height: 8,
          rx: 1,
          fill: paper,
          stroke: dim,
          strokeWidth: 1.35,
          strokeDasharray: '2 1',
        }),
        _jsxs('text', {
          y: '170',
          textAnchor: 'middle',
          fontSize: '14',
          fill: dim,
          children: ['0', _jsx('tspan', { dx: 4, fontSize: '11', children: cue })],
        }),
      ],
    });
  };
  const result = hidden ? '?' : label(t.atWire(p.id)!);
  const visibleWidth = Math.min(span, w);
  return _jsxs('div', {
    style: { minWidth: 0, maxWidth: '100%', padding: '4px 0 1px', overflowWrap: 'anywhere' },
    children: [
      _jsxs('div', {
        style: {
          padding: '0 4px 7px',
          display: 'flex',
          justifyContent: 'space-between',
          gap: '3px 9px',
          flexWrap: 'wrap',
          alignItems: 'baseline',
        },
        children: [
          _jsxs('b', {
            style: { fontSize: 15, color: ink },
            children: [
              letter(x),
              '[k] ',
              _jsx('span', { style: { color: dim }, children: '\u00D7' }),
              ' ',
              _jsxs('span', { style: { color: blue }, children: [letter(h), '[', n, '\u2212k]'] }),
            ],
          }),
          _jsxs('span', {
            style: { color: dim },
            children: [
              spot === undefined
                ? z('下标之和', 'Indices add to')
                : spot + (n - spot < 0 ? ' − ' + (spot - n) : ' + ' + (n - spot)) + ' =',
              ' ',
              _jsx('b', { style: { color: blue }, children: n }),
            ],
          }),
        ],
      }),
      _jsxs('div', {
        style: {
          display: 'flex',
          gap: 7,
          padding: '0 4px 6px',
          alignItems: 'baseline',
          color: dim,
          whiteSpace: 'nowrap',
          overflowX: 'auto',
        },
        children: [
          _jsxs('span', {
            children: [z('翻转前', 'Original'), ' \u00B7 ', h.id, '[', h0, '\u2026', h0 + vh.length - 1, ']'],
          }),
          _jsx('span', { style: { color: blue }, children: vh.map(label).join('\u2003') }),
        ],
      }),
      _jsx('div', {
        ref: box,
        style: { maxWidth: '100%', overflowX: 'auto', margin: '0 auto', width: visibleWidth },
        children: _jsxs('svg', {
          width: span,
          height: '235',
          'data-overlap': n,
          role: 'group',
          'aria-label': z('按下标翻转、平移和配对', 'Reverse, shift and pair by index'),
          style: { display: 'block', maxWidth: 'none', fontFamily: 'inherit', userSelect: 'none' },
          children: [
            [41, 135].map((j) => _jsx('path', { d: 'M3 ' + j + 'H' + (span - 3), stroke: line, strokeWidth: 1 }, j)),
            vh.map((_, i) => (byK.has(n - h0 - i) ? null : stem(h, i, 135, n - h0 - i))),
            pairs.map(({ k, j, left, right, term, padded }, i) => {
              const here = spot === k,
                active = spot === undefined || here,
                u = pos(k);
              const expression = factor(left) + '×' + factor(right);
              const amount = hidden ? '?' : i && term < 0 ? '(' + label(term) + ')' : label(term);
              const name = mark(x.id, k) + ' × ' + mark(h.id, j);
              return _jsxs(
                'g',
                {
                  'data-pair': k + ',' + j,
                  'data-current-pair': here ? true : undefined,
                  'data-padded': padded ? true : undefined,
                  children: [
                    _jsx('rect', {
                      x: u - cell * 0.47,
                      y: '1',
                      rx: '7',
                      width: cell * 0.94,
                      height: '231',
                      fill: blue,
                      fillOpacity: here ? 0.095 : !active ? 0.018 : padded ? 0.027 : 0.06,
                      stroke: here ? blue : padded ? line : 'none',
                      strokeDasharray: padded ? '4 3' : undefined,
                      strokeWidth: here ? 1.5 : 1,
                    }),
                    stem(x, k - x0, 41, k),
                    _jsx('text', {
                      x: u,
                      y: '93',
                      textAnchor: 'middle',
                      fill: dim,
                      fontSize: '14',
                      children: '\u00D7',
                    }),
                    padded ? padding(k, j) : stem(h, j - h0, 135, k),
                    _jsxs('g', {
                      'data-chalk-id': p.id,
                      'aria-label': hidden ? name : name + ' = ' + fmt(term, 12),
                      children: [
                        _jsx('path', {
                          d: 'M' + (u - cell * 0.36) + ' 181h' + cell * 0.72,
                          stroke: padded ? dim : blue,
                          opacity: '.4',
                        }),
                        _jsx('text', {
                          x: u,
                          y: '199',
                          textAnchor: 'middle',
                          fill: active && (!padded || here) ? ink : dim,
                          fontSize: '13',
                          ...sized(expression),
                          children: expression,
                        }),
                        _jsx('text', {
                          x: u,
                          y: '224',
                          fill: hidden || !active || (padded && !here) ? dim : hot,
                          fontWeight: hidden ? 400 : 600,
                          fontSize: '15',
                          textAnchor: 'middle',
                          ...sized(amount),
                          children: amount,
                        }),
                        i > 0 &&
                          _jsx('text', {
                            x: u - cell / 2,
                            y: '224',
                            textAnchor: 'middle',
                            fill: dim,
                            stroke: paper,
                            strokeWidth: 3,
                            paintOrder: 'stroke',
                            fontSize: '12',
                            children: '+',
                          }),
                      ],
                    }),
                  ],
                },
                k,
              );
            }),
          ],
        }),
      }),
      _jsxs('div', {
        style: {
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: '3px 8px',
          flexWrap: 'wrap',
          padding: '9px 4px 0',
        },
        children: [
          _jsxs('span', {
            style: { color: dim, fontSize: 12 },
            children: [
              z('同列相乘，底行相加', 'Multiply down, then sum across'),
              over && z(' · 左右滑动', ' · Scroll for more'),
            ],
          }),
          _jsxs('strong', {
            style: { fontSize: 16, color: hot },
            'data-chalk-id': p.id,
            children: [mark(p.id, n), ' = ', result],
          }),
        ],
      }),
      !hidden &&
        _jsx(Waves, {
          net: { ...t, parts: [p] },
          lone: true,
          active: p.id,
          target: p.id,
          w: w,
          zh: zh,
          hidden: false,
          select: select,
          seek: seek,
        }),
      seek &&
        _jsx('div', {
          style: { color: dim, padding: '1px 4px 6px', fontSize: 12 },
          children: z(
            '拖动下方竖线换下标。点上方样值可改数。',
            'Drag the output cursor. Select an input sample to edit its value.',
          ),
        }),
    ],
  });
}
