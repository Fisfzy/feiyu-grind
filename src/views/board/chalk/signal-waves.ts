import { digital, indexAt, sampling, sources } from '@/core/model/lecture/chalk/signal-network';
import { fmt, tag } from '@/core/model/lecture/chalk/signal-read';
import type { Level, Trace } from '@/core/model/lecture/chalk/signal-solve';
import type { Part } from '@/core/model/lecture/chalk/types';
import type { KeyboardEvent, PointerEvent } from '@/views/board/native';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { alias, blue, dim, green, hot, hue, ink, line, paper } from './signal-diagram';
interface Chart {
  net: Trace;
  w: number;
  active: string;
  target: string;
  zh: boolean;
  hidden: boolean;
  lone?: boolean;
  select: (id: string) => void;
  seek?: ((n: number) => void) | undefined;
  guess?: number | undefined;
  predict?: ((v: number) => void) | undefined;
}
const binary = (t: Trace, p: Part): boolean =>
  digital(p) || (p.kind === 'sample' && digital(t.byId.get(p.input as string)!));
const held = (p: Part) => digital(p) || ['delay', 'step', 'sample', 'bipolar'].includes(p.kind);
const stems = (p: Part) => ['seq', 'conv', 'filter'].includes(p.kind);
export function Waves({ net: t, w, active, target, zh, hidden, select, seek, guess, predict, lone }: Chart) {
  const mobile = w < 460;
  const left = mobile ? 49 : 69,
    right = w - (mobile ? 52 : 78);
  const top = 15,
    bottom = 24,
    row = mobile ? 53 : 57;
  const height = t.parts.length * row + top + bottom;
  const gap = (right - left) / (t.end + 1);
  const tx = (n: number) => left + (n + 0.5) * gap;
  const cx = tx(t.at);
  const index = (x: number) => Math.min(t.end, Math.max(0, Math.floor((x - left) / gap)));
  const canMove = !!seek && !hidden;
  const labelSize = Math.max(56, 9 * Math.max(String(t.origin).length, String(indexAt(t, t.end)).length));
  const markers = Math.max(1, Math.floor((right - left) / labelSize));
  const every = Math.max(1, Math.ceil(t.end / markers));
  const ticks = Array.from({ length: t.end + 1 }, (_, i) => i).filter(
    (i) => (i % every === 0 && i <= t.end - every * 0.65) || i === t.end,
  );
  const has = (p: Part) => !hidden || sources.includes(p.kind);
  const canGuess = (p: Part) => !!predict && hidden && p.id === target && binary(t, p);
  const analog = t.parts.filter((p) => has(p) && !binary(t, p));
  const extrema = (p: Part) =>
    t.wire
      .get(p.id)!
      .reduce<[number, number]>(([a, b], v) => (v === null ? [a, b] : [Math.min(a, v), Math.max(b, v)]), [0, 0]);
  const extremaList = analog.map(extrema);
  const total: [number, number] = [
    Math.min(0, ...extremaList.map((x) => x[0])),
    Math.max(0, ...extremaList.map((x) => x[1])),
  ];
  const magnification = new Map<string, number>();
  extremaList.forEach(([min, max], i) => {
    const factor = Math.min(min ? total[0] / min : Infinity, max ? total[1] / max : Infinity);
    if (Number.isFinite(factor) && factor >= 3) {
      const zoom = 2 ** Math.floor(Math.log2(factor));
      if (Number.isFinite(zoom)) magnification.set(analog[i]!.id, zoom);
    }
  });
  const eventRows = new Map<string, Set<number>>();
  for (const p of t.parts.filter(sampling)) {
    const ins = [String(p.clock), String(p.input), p.id];
    for (const ref of ins) {
      if (!eventRows.has(ref)) eventRows.set(ref, new Set());
      for (const n of t.edges.get(p.id)!) eventRows.get(ref)!.add(n);
    }
  }
  function gesture(e: PointerEvent<SVGSVGElement>, start: boolean) {
    const bounds = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - bounds.left) * w) / bounds.width,
      y = ((e.clientY - bounds.top) * height) / bounds.height;
    const i = Math.floor((y - top) / row),
      part = t.parts[i];
    if (start && part && canGuess(part)) {
      predict?.(y - top - i * row < row / 2 ? 1 : 0);
      return;
    }
    if (start && part && x < left) {
      select(part.id);
      return;
    }
    if (!canMove || (x < left && start)) return;
    if (start) e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const n = index(x);
    if (n !== t.at) seek(n);
  }
  function keyboard(e: KeyboardEvent) {
    if (!canMove) return;
    const keys: Record<string, number> = {
      ArrowLeft: t.at - 1,
      ArrowRight: t.at + 1,
      Home: 0,
      End: t.end,
      PageUp: t.at + every,
      PageDown: t.at - every,
    };
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault();
      seek(Math.min(t.end, Math.max(0, keys[e.key]!)));
    }
  }
  return _jsxs(_Fragment, {
    children: [
      _jsxs('svg', {
        width: w,
        height: height,
        style: {
          display: 'block',
          fontFamily: 'inherit',
          touchAction: canMove ? 'pan-y' : 'auto',
          cursor: canMove ? 'ew-resize' : undefined,
          userSelect: 'none',
        },
        ...(canMove
          ? {
              role: 'slider',
              tabIndex: 0,
              'aria-label': zh ? '沿波形移动时间' : 'Scrub signals',
              'aria-valuemin': t.origin,
              'aria-valuemax': indexAt(t, t.end),
              'aria-valuenow': indexAt(t),
            }
          : { role: 'group', 'aria-label': zh ? '同步波形' : 'Aligned waveforms' }),
        onPointerDown: (e) => gesture(e, true),
        onPointerMove: (e) => gesture(e, false),
        onKeyDown: keyboard,
        children: [
          ticks.map((n) =>
            _jsxs(
              'g',
              {
                children: [
                  _jsx('path', {
                    d: `M${tx(n)} ${top}V${height - bottom}`,
                    stroke: line,
                    strokeWidth: '1',
                    strokeDasharray: '2 4',
                  }),
                  _jsx('text', {
                    x: tx(n),
                    y: height - 7,
                    fill: dim,
                    textAnchor: 'middle',
                    fontSize: '12',
                    children: indexAt(t, n),
                  }),
                ],
              },
              n,
            ),
          ),
          _jsx('text', {
            x: left - 10,
            y: height - 7,
            fill: dim,
            textAnchor: 'end',
            fontSize: '12',
            fontStyle: 'italic',
            children: 'n',
          }),
          _jsx('path', { d: `M${cx} 11V${height - bottom}`, stroke: hot, strokeWidth: '1.5', opacity: '.72' }),
          _jsx('path', { d: `M${cx - 5} 5h10l-5 7Z`, fill: hot }),
          t.parts.map((p, i) => {
            const y = top + row * (i + 0.5),
              span = row * 0.27;
            const binaryRow = binary(t, p);
            const [lo, hi] = binaryRow ? [0, 1] : total;
            const zoom = magnification.get(p.id);
            const scale = (v: number) => y + span - (2 * span * (v * (zoom ?? 1) - lo)) / (hi - lo || 1);
            const data = has(p) ? t.wire.get(p.id)! : [];
            const selected = p.id === active,
              color = hue(p);
            const val = data[t.at],
              text = val === undefined ? '?' : fmt(val, mobile ? 4 : 6);
            const bitTag = zoom ? '×' + fmt(zoom, 2) : tag(p, t.at);
            const events = eventRows.get(p.id);
            const points = has(p) ? Array.from(events ?? []) : [];
            const dots = points.filter((n) => data[n] !== null);
            const d: string[] = [],
              unknown: string[] = [];
            let prev: Level | undefined;
            for (let j = 0; j < data.length; j++) {
              const v = data[j]!,
                x = tx(j);
              if (v === null) {
                const end = j !== t.end ? tx(j + 1) : right;
                unknown.push(`M${x} ${y}H${end}`);
              } else {
                const py = scale(v);
                if (stems(p)) {
                  d.push(`M${x} ${scale(0)}V${py}`);
                } else if (held(p)) {
                  if (prev !== undefined && prev !== null) d.push(`V${py}`);
                  else d.push(`M${x} ${py}`);
                  d.push(`H${j === t.end ? right : tx(j + 1)}`);
                } else d.push(`${prev === undefined || prev === null ? 'M' : 'L'}${x} ${py}`);
              }
              prev = v;
            }
            const claim = guess !== undefined && p.id === target && binaryRow;
            const choose = canGuess(p);
            return _jsxs(
              'g',
              {
                'data-chalk-id': p.id,
                'aria-label': `${p.id}${bitTag ? ' · ' + bitTag : ''} · n = ${indexAt(t)} · ${text}`,
                children: [
                  selected &&
                    _jsx('rect', {
                      x: '1',
                      y: y - row * 0.47,
                      width: w - 2,
                      height: row * 0.94,
                      rx: '7',
                      fill: blue,
                      opacity: '.049',
                    }),
                  _jsx('path', { d: `M${left} ${scale(0)}H${right}`, stroke: line, strokeWidth: '1' }),
                  _jsx('text', {
                    x: '5',
                    y: y + (bitTag ? -2 : 5),
                    fontSize: mobile ? '12' : '13',
                    fontWeight: '600',
                    fill: color,
                    style: { cursor: 'pointer' },
                    children: alias(p, t, mobile ? 5 : 7),
                  }),
                  bitTag &&
                    _jsx('text', {
                      x: '5',
                      y: y + 13,
                      fill: dim,
                      fontSize: '12',
                      children: bitTag.length > 6 ? bitTag.slice(0, 5) + '…' : bitTag,
                    }),
                  has(p) &&
                    _jsxs(_Fragment, {
                      children: [
                        _jsx('path', {
                          d: d.join(''),
                          stroke: color,
                          strokeWidth: selected ? 2.45 : 1.85,
                          strokeLinecap: 'round',
                          strokeLinejoin: 'round',
                          fill: 'none',
                          opacity: selected ? 1 : 0.83,
                        }),
                        stems(p) &&
                          data.map(
                            (v, j) =>
                              v !== null &&
                              _jsx(
                                'circle',
                                { cx: tx(j), cy: scale(v), r: Math.min(3.3, Math.max(1.3, gap * 0.23)), fill: color },
                                j,
                              ),
                          ),
                        unknown.length > 0 &&
                          _jsx('path', {
                            d: unknown.join(''),
                            strokeWidth: '2',
                            fill: 'none',
                            stroke: hot,
                            strokeDasharray: '3 3',
                          }),
                        data.map(
                          (v, j) =>
                            v === null &&
                            (j === 0 || data[j - 1] !== null) &&
                            _jsx(
                              'text',
                              { x: tx(j), y: y - 5, textAnchor: 'middle', fill: hot, fontSize: '12', children: 'X' },
                              j,
                            ),
                        ),
                        dots.map((j) =>
                          _jsx(
                            'circle',
                            {
                              cx: tx(j),
                              cy: scale(data[j] as number),
                              r: j === t.at ? 5 : 3.2,
                              fill: paper,
                              stroke: green,
                              strokeWidth: '1.7',
                            },
                            j,
                          ),
                        ),
                        val !== null &&
                          val !== undefined &&
                          _jsx('circle', {
                            cx: cx,
                            cy: scale(val),
                            r: '4.4',
                            stroke: paper,
                            strokeWidth: '1.5',
                            fill: hot,
                          }),
                      ],
                    }),
                  !has(p) &&
                    _jsx('g', {
                      children:
                        binaryRow &&
                        [1, 0].map((v) =>
                          _jsxs(
                            'g',
                            {
                              style: { cursor: choose ? 'pointer' : 'default' },
                              children: [
                                _jsx('path', {
                                  d: `M${left} ${scale(v)}H${right}`,
                                  stroke: dim,
                                  fill: 'none',
                                  opacity: '.5',
                                  strokeDasharray: '4 4',
                                }),
                                _jsx('text', { x: left - 1, y: scale(v) - 3, fontSize: '12', fill: dim, children: v }),
                                choose &&
                                  _jsx('circle', {
                                    cx: cx,
                                    cy: scale(v),
                                    r: '7',
                                    stroke: blue,
                                    fill: paper,
                                    strokeWidth: '1.5',
                                  }),
                              ],
                            },
                            v,
                          ),
                        ),
                    }),
                  claim &&
                    _jsx('rect', {
                      x: cx - 7,
                      y: scale(guess) - 7,
                      width: '14',
                      height: '14',
                      fill: 'none',
                      stroke: hot,
                      strokeDasharray: '3 2',
                      strokeWidth: '2',
                      transform: `rotate(45 ${cx} ${scale(guess)})`,
                    }),
                  !lone &&
                    _jsx('text', {
                      x: w - 4,
                      y: y + 5,
                      textAnchor: 'end',
                      fontWeight: '600',
                      fill: selected ? blue : ink,
                      fontSize: mobile ? 12 : 14,
                      ...(text.length > 7 && mobile ? { textLength: 45, lengthAdjust: 'spacingAndGlyphs' } : {}),
                      children: text,
                    }),
                ],
              },
              p.id,
            );
          }),
        ],
      }),
      !lone &&
        (analog.length > 0 || eventRows.size > 0 || guess !== undefined) &&
        _jsxs('div', {
          style: {
            display: 'flex',
            flexWrap: 'wrap',
            gap: '3px 15px',
            alignItems: 'center',
            fontSize: 12,
            color: dim,
            margin: '3px 4px 6px',
          },
          children: [
            analog.length > 0 &&
              _jsxs('span', {
                children: [
                  magnification.size ? (zh ? '纵轴基准' : 'Base range') : zh ? '模拟量同刻度' : 'Shared analog scale',
                  ' \u00B7 ',
                  fmt(total[0]),
                  ' \u2026 ',
                  fmt(total[1]),
                ],
              }),
            magnification.size > 0 &&
              _jsx('span', { children: zh ? '× 为纵向放大倍数，读数不变' : '× magnifies height only' }),
            eventRows.size > 0 &&
              _jsxs('span', {
                children: [_jsx('b', { style: { color: green }, children: '\u25CB' }), ' ', zh ? '取样时刻' : 'Sample'],
              }),
            guess !== undefined &&
              _jsxs('span', {
                children: [
                  _jsx('b', { style: { color: hot }, children: '\u25C7' }),
                  ' ',
                  zh ? '你的预测' : 'Your prediction',
                ],
              }),
          ],
        }),
    ],
  });
}
