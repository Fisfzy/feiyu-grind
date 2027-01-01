import { num, percent, rateSuffix } from '@/core/model/lecture/chalk/catalyst-reading';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import type { Props } from './catalyst-style';
import { blue, Drag, green, hot, ink, line, mix, quiet, row, sub, svg } from './catalyst-style';
/** The prediction scale is independent of K and never reads a solved fraction
 * until the reveal. A learner can mark it without seeing a derived endpoint. */
export function BalanceGuess({ p, s, w }: Props) {
  const { zh, hidden, guess, predict } = p;
  if (s.eq === undefined) return null;
  const x = (q: number) => 26 + ((w - 52) * q) / 100;
  const label = zh ? '平衡时的占比' : 'Equilibrium share';
  const tick = (t: number, x0: number) => _jsx('path', { d: `M${x0 - 6} ${t - 10}h12l-6 10Z`, fill: hot });
  return _jsxs('div', {
    style: { ...quiet, overflowWrap: 'anywhere' },
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between' },
        children: [
          _jsx('span', { children: s.to + ' · ' + label }),
          guess !== undefined &&
            _jsxs('span', { style: { color: hot }, children: [zh ? '你的预测 ' : 'Prediction ', num(guess), '%'] }),
          !hidden && _jsxs('span', { style: { color: green }, children: [zh ? '平衡 ' : 'Limit ', percent(s.eq)] }),
        ],
      }),
      _jsxs('svg', {
        viewBox: `0 0 ${w} 70`,
        width: '100%',
        style: svg,
        children: [
          _jsx('path', { d: `M26 28H${w - 26}`, stroke: line, strokeWidth: 3 }),
          [0, 25, 50, 75, 100].map((t) =>
            _jsxs(
              'g',
              {
                children: [
                  _jsx('path', { d: `M${x(t)} 23v11`, stroke: sub }),
                  _jsxs('text', { x: x(t), y: 52, textAnchor: 'middle', fill: sub, children: [t, '%'] }),
                ],
              },
              t,
            ),
          ),
          guess !== undefined && tick(24, x(guess)),
          !hidden && _jsx('circle', { cx: x(s.eq * 100), cy: 28, r: 5, fill: green }),
          hidden &&
            predict &&
            _jsx(Drag, {
              label: s.to + ' · ' + label,
              id: s.r.id,
              min: 0,
              max: 100,
              step: 1,
              value: guess ?? 50,
              coordinate: (u) => (100 * (u - 26)) / (w - 52),
              move: (v) => predict(Math.round(v * 10) / 10),
              children: _jsx('rect', { x: 8, width: w - 16, y: 2, height: 51, fill: 'transparent' }),
            }),
        ],
      }),
    ],
  });
}
/** Flux arrows are lengths on a shared linear scale. They describe fractions
 * of the closed total converted per unit time, not the two populations. */
export function Flux({ s, p, w }: Props) {
  const { zh, hidden } = p;
  if (hidden || !s.now || !s.kf || !s.kr) return null;
  const shown = s.now.faster ?? s.now.regular;
  const eq = ((s.factor ?? 1) * s.kf * s.kr) / (s.kf + s.kr);
  const scale = Math.max(shown.forward, shown.reverse, eq);
  const width = (w - 21) / 2,
    span = width - 14;
  const show = (origin: number, t: string, u: number, v: number) => {
    const arrow = (reverse: boolean, qty: number, y: number) => {
      const length = (span * qty) / scale,
        c = reverse ? green : blue;
      const x = reverse ? width - 7 : 7,
        x2 = x + (reverse ? -length : length);
      const tip = Math.min(length * 0.8, 6);
      return _jsxs('g', {
        children: [
          _jsx('path', { d: `M7 ${y}h${span}`, stroke: mix(line, 74), strokeDasharray: '1 4' }),
          _jsx('path', { d: `M${x} ${y}H${x2}`, stroke: c, strokeWidth: 2 }),
          _jsx('path', { d: `M${x2} ${y}l${reverse ? tip : -tip} ${-tip * 0.6}v${tip * 1.2}Z`, fill: c }),
          _jsx('text', {
            x: reverse ? width - 7 : 7,
            y: y + (reverse ? 17 : -8),
            textAnchor: reverse ? 'end' : 'start',
            fill: c,
            children: (reverse ? (zh ? '逆向 ' : 'Back ') : zh ? '正向 ' : 'Forward ') + num(qty, 4),
          }),
        ],
      });
    };
    return _jsxs('g', {
      transform: `translate(${origin} 0)`,
      children: [
        _jsx('text', { x: width / 2, y: 16, textAnchor: 'middle', fontWeight: 550, fill: ink, children: t }),
        arrow(false, u, 46),
        arrow(true, v, 60),
      ],
    });
  };
  return _jsxs('div', {
    style: { ...quiet, marginTop: 7, paddingTop: 4, borderTop: '1px solid ' + line },
    'data-chalk-id': s.mix!.id,
    children: [
      _jsx('div', {
        children:
          (s.cat
            ? shown === s.now.faster
              ? zh
                ? '催化后 · '
                : 'With catalyst · '
              : zh
                ? '未催化 · '
                : 'Without catalyst · '
            : '') +
          (zh ? '以总量为 1，箭头长短表示转化速率' : 'Fraction of the total converted per unit time') +
          rateSuffix(s, zh),
      }),
      _jsxs('svg', {
        width: '100%',
        viewBox: `0 0 ${w} 83`,
        style: svg,
        'aria-label': zh ? '当前和平衡时的正逆速率' : 'Forward and reverse fluxes now and at equilibrium',
        children: [
          show(0, zh ? '当前' : 'Now', shown.forward, shown.reverse),
          _jsx('path', { d: `M${w / 2} 13V74`, stroke: line, strokeDasharray: '3 4' }),
          show(width + 21, zh ? '平衡时' : 'At equilibrium', eq, eq),
        ],
      }),
    ],
  });
}
