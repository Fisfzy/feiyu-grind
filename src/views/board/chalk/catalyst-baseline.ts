import {
  changeReason,
  focusK,
  measured,
  num,
  pair,
  percent,
  rateSuffix,
  timeLabel,
} from '@/core/model/lecture/chalk/catalyst-reading';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { BalanceGuess, Flux } from './catalyst-balance';
import { ClockPlot } from './catalyst-clock';
import type { Props } from './catalyst-style';
import { blue, green, ink, line, MathLine, mix, object, quiet, row, sub, svg } from './catalyst-style';
/** The pair of arrows denotes direction only. Length encodes a rate only in
 * the flux comparison below, where the mixture fixes both populations. */
function Pair({ p, s }: Props) {
  const { zh } = p;
  const label = (direction: string, k: number | undefined) =>
    direction + (k === undefined ? '' : ' = ' + num(k) + (s.unit ? rateSuffix(s, zh) : ''));
  const f = label('k₊', s.kf),
    r = label('k₋', s.kr);
  const side = { fontSize: 18, fontWeight: 570, textAlign: 'center', overflowWrap: 'anywhere' } as const;
  return _jsxs('div', {
    ...object(p, s.r.id, pair(s) + ' · ' + f + ' · ' + r),
    style: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0,1fr) minmax(128px,44%) minmax(0,1fr)',
      alignItems: 'center',
      gap: 8,
      paddingBlock: 9,
    },
    children: [
      _jsx('span', { style: side, children: s.from }),
      _jsxs('div', {
        style: { textAlign: 'center' },
        children: [
          _jsx('div', { style: { color: blue }, children: f }),
          _jsxs('svg', {
            viewBox: '0 0 120 24',
            preserveAspectRatio: 'none',
            width: '100%',
            height: 24,
            style: svg,
            'aria-hidden': true,
            children: [
              _jsx('path', {
                d: 'M2 7H117L110 2',
                fill: 'none',
                stroke: blue,
                strokeWidth: 1.8,
                strokeLinejoin: 'round',
              }),
              _jsx('path', {
                d: 'M118 17H3L10 22',
                fill: 'none',
                stroke: green,
                strokeWidth: 1.8,
                strokeLinejoin: 'round',
              }),
            ],
          }),
          _jsx('div', { style: { color: green }, children: r }),
        ],
      }),
      _jsx('span', { style: side, children: s.to }),
    ],
  });
}
function Composition({ s, p }: Props) {
  if (!s.mix || s.initial === undefined || (p.hidden && s.end)) return null;
  const a = p.hidden ? 1 - s.initial : (s.now?.regular.a ?? 1 - s.initial);
  const b = p.hidden ? s.initial : (s.now?.regular.b ?? s.initial);
  const left = s.from + ' ' + percent(a),
    right = s.to + ' ' + percent(b);
  const when = s.now && !p.hidden ? timeLabel(s, s.now.time, p.zh) : p.zh ? '起初' : 'Initially';
  return _jsxs('div', {
    style: { ...quiet, paddingBlock: 6 },
    ...object(p, s.mix.id, when + ' · ' + left + ' · ' + right),
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between' },
        children: [
          _jsx('span', { style: { color: ink }, children: left }),
          _jsx('span', { children: when }),
          _jsx('span', { style: { color: blue }, children: right }),
        ],
      }),
      _jsxs('div', {
        style: {
          height: 9,
          background: mix(sub, 27),
          borderRadius: 3,
          display: 'flex',
          overflow: 'hidden',
          marginTop: 4,
        },
        'aria-hidden': true,
        children: [
          _jsx('span', { style: { width: 100 * a + '%' } }),
          _jsx('span', { style: { width: 100 * b + '%', background: blue } }),
        ],
      }),
    ],
  });
}
export function Baseline({ p, s, w }: Props) {
  const { zh, hidden } = p;
  const quiz = focusK(s) && s.eq !== undefined && (hidden || p.guess !== undefined);
  const showClock = s.end > 0 && (!hidden || measured(s));
  const split = showClock && !hidden && w >= 620;
  const col = split ? Math.floor((w - 24) / 2) : w;
  const actual = { s, p, w: col };
  const knownK = s.r.K !== undefined;
  const rateData = s.kf !== undefined && s.kr !== undefined;
  return _jsxs('div', {
    'data-kinetics': 'baseline',
    children: [
      _jsxs('div', {
        style: { ...row, ...quiet },
        children: [
          _jsx('span', {
            children: zh ? '同温 · 封闭 · 双向一级' : 'Fixed temperature · closed · first order both ways',
          }),
          knownK && _jsxs('span', { children: ['K = ', num(s.K!)] }),
        ],
      }),
      quiz && _jsx(BalanceGuess, { w: w, s: s, p: p }),
      _jsxs('div', {
        style: {
          display: 'grid',
          gridTemplateColumns: split ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,1fr)',
          columnGap: 24,
        },
        children: [
          _jsxs('div', {
            style: { minWidth: 0 },
            children: [
              _jsx(Pair, { ...actual }),
              !showClock && _jsx(Composition, { ...actual }),
              !hidden && (!showClock || split) && _jsx(Flux, { ...actual }),
              !hidden &&
                !showClock &&
                s.eq !== undefined &&
                _jsxs('div', {
                  style: { ...row, ...quiet },
                  children: [
                    rateData && _jsx(MathLine, { body: 'K = k_+ / k_-' }),
                    !knownK && _jsxs('span', { children: ['K \u2248 ', num(s.K!)] }),
                    !quiz &&
                      _jsx('span', {
                        style: { color: green },
                        children: (zh ? '平衡时 ' : 'At equilibrium ') + s.to + ' ≈ ' + percent(s.eq),
                      }),
                  ],
                }),
              !s.now &&
                s.duration !== undefined &&
                _jsxs('div', {
                  style: quiet,
                  children: [zh ? '观察到 ' : 'Observe through ', timeLabel(s, s.duration, zh)],
                }),
            ],
          }),
          showClock && _jsx(ClockPlot, { ...actual }),
          showClock && !split && !hidden && _jsx(Flux, { ...actual }),
        ],
      }),
      !hidden &&
        _jsxs('div', {
          style: { ...quiet, borderTop: '1px solid ' + line, paddingTop: 6, marginTop: 6 },
          children: [
            s.mix && !s.now
              ? zh
                ? '要画随时间变化的曲线，还需给全两个速率常数、初始占比和时间。'
                : 'A time course requires both rates, the initial fraction and a duration.'
              : changeReason(s, zh),
            showClock &&
              _jsxs('details', {
                children: [
                  _jsx('summary', {
                    style: { cursor: 'pointer', color: blue, paddingTop: 5 },
                    children: zh ? '这个占比怎么算？' : 'How is this fraction calculated?',
                  }),
                  _jsx('div', {
                    children:
                      (zh ? '用 b 表示 ' : 'Let b be the fraction of ') +
                      s.to +
                      (zh ? ' 的占比，时间和速率常数使用同一时间单位。' : '. Use the time unit of the rate constants.'),
                  }),
                  _jsx(MathLine, { body: 'b_\\infty = k_+/(k_+ + k_-)' }),
                  _jsx('div', { children: _jsx(MathLine, { body: 'b(t)=b_\\infty+(b_0-b_\\infty)e^{-(k_++k_-)t}' }) }),
                ],
              }),
          ],
        }),
    ],
  });
}
