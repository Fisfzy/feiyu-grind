import { measured, num, percent, timeLabel, unitName } from '@/core/model/lecture/chalk/catalyst-reading';
import type { Scene } from '@/core/model/lecture/chalk/catalyst-state';
import { instant, times } from '@/core/model/lecture/chalk/catalyst-state';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import type { Props } from './catalyst-style';
import {
  bareDash,
  blue,
  clamp,
  Drag,
  green,
  halo,
  hot,
  ink,
  Key,
  line,
  mix,
  object,
  paper,
  quiet,
  row,
  sub,
  svg,
} from './catalyst-style';
/** Uniform x scale for the shared clock. Densify near zero in both natural
 * time scales so a rapid transient isn't drawn as a long linear ramp. */
function samples(s: Scene) {
  const duration = s.duration!,
    at = s.now!.time;
  const rate = ((s.kf! + s.kr!) * (s.clock ? times[s.clock] : 1)) / (s.unit ? times[s.unit] : 1);
  const instants = new Set<number>([0, at, duration]);
  for (let i = 1; i < 100; i++) instants.add((duration * i) / 100);
  for (const m of [1, s.factor ?? 1])
    for (let i = 1; i < 75; i++) {
      const t = (i * i) / (360 * m * rate);
      if (t < duration) instants.add(t);
    }
  return [...instants].sort((a, b) => a - b).map((t) => instant(s, t)!);
}
export function ClockPlot({ w, p, s }: Props) {
  const { zh, hidden, predict, edit } = p;
  const { duration, now, eq, end, initial, mix: mixture, to } = s;
  if (!now || !duration || !mixture || !end || eq === undefined || initial === undefined) return null;
  const h = w < 370 ? 232 : Math.min(310, 215 + w * 0.115);
  const left = 48,
    right = w - 22,
    top = 26,
    base = h - 43,
    width = right - left,
    height = base - top;
  const x = (t: number) => left + (width * t) / duration;
  const y = (v: number) => base - height * v;
  const here = x(now.time),
    current = timeLabel(s, now.time, zh);
  const predicted = s.final?.faster ?? (!s.cat ? s.final?.regular : undefined);
  const value = measured(s) && typeof p.guess === 'number' && predicted ? p.guess : undefined;
  const canGuess = !!predicted && hidden && predict && measured(s);
  const data = hidden ? [] : samples(s);
  const currentLabel = s.clock ? current : num(now.time);
  const draw = (cat: boolean) => {
    const point = cat ? now.faster : now.regular;
    if (!point) return null;
    const c = cat || !s.cat ? blue : sub;
    const path = data.map((a, i) => (i ? 'L' : 'M') + x(a.time) + ' ' + y((cat ? a.faster! : a.regular).b)).join('');
    const label =
      (s.cat ? (cat ? (zh ? '催化后 ' : 'With ') : zh ? '未催化 ' : 'Without ') : '') + to + ' ' + percent(point.b);
    return _jsxs('g', {
      ...object(p, cat && s.cat ? s.cat.id : mixture.id, label),
      children: [
        _jsx('path', {
          d: path,
          fill: 'none',
          stroke: c,
          strokeWidth: cat ? 2.65 : 2.2,
          strokeDasharray: cat || !s.cat ? undefined : bareDash,
        }),
        cat
          ? _jsx('path', { d: `M${here} ${y(point.b) - 5}l5 5-5 5-5-5Z`, fill: c, stroke: paper, strokeWidth: 1.2 })
          : _jsx('circle', { cx: here, cy: y(point.b), r: 6, fill: paper, stroke: c, strokeWidth: 2 }),
      ],
    });
  };
  const guessY = y(clamp((value ?? 50) / 100, 0, 1));
  const guessLabel = zh ? '你的预测' : 'Your prediction';
  const ends = Math.min(width / 2, currentLabel.length * 4.25 + 6);
  const timeX = clamp(here, left + ends, right - ends);
  const crowded = unitName(s.clock, zh).length > 6 || num(duration).length > 7;
  return _jsxs('div', {
    style: { minWidth: 0 },
    children: [
      _jsxs('div', {
        style: { ...row, justifyContent: 'space-between', fontSize: 13, color: sub },
        children: [
          _jsxs('span', {
            style: { color: ink, fontWeight: 580, overflowWrap: 'anywhere' },
            children: [to, zh ? ' 占总量的比例' : ' fraction'],
          }),
          _jsx('span', { children: (zh ? '起初 ' : 'Initial ') + percent(initial) }),
        ],
      }),
      _jsxs('svg', {
        width: '100%',
        viewBox: `0 0 ${w} ${h}`,
        style: svg,
        'aria-label': zh ? '产物占比随时间变化' : 'Product fraction over time',
        children: [
          [0, 0.5, 1].map((yv) =>
            _jsxs(
              'g',
              {
                children: [
                  _jsx('path', {
                    d: `M${left} ${y(yv)}H${right}`,
                    stroke: yv ? line : sub,
                    strokeDasharray: yv === 0.5 ? '2 4' : undefined,
                  }),
                  _jsxs('text', { x: left - 7, y: y(yv) + 4, fill: sub, textAnchor: 'end', children: [yv * 100, '%'] }),
                ],
              },
              yv,
            ),
          ),
          _jsx('path', {
            d: `M${left} ${top}V${base}H${right}m-4 -3 4 3-4 3`,
            stroke: sub,
            fill: 'none',
            strokeWidth: 1.3,
          }),
          _jsx('text', { x: left, y: base + 20, fill: sub, textAnchor: 'middle', children: '0' }),
          _jsx('text', { x: right, y: base + 20, fill: sub, textAnchor: 'end', children: num(duration) }),
          _jsx('text', {
            x: (left + right) * 0.5,
            y: base + (crowded ? 38 : 20),
            fill: sub,
            textAnchor: 'middle',
            children: (zh ? '时间' : 'Time') + ' · ' + unitName(s.clock, zh),
          }),
          !hidden
            ? _jsxs('g', {
                children: [
                  _jsx('path', {
                    d: `M${left} ${y(eq)}H${right}`,
                    fill: 'none',
                    strokeWidth: 2,
                    strokeDasharray: '2 4',
                    stroke: green,
                    ...object(p, s.r.id, (zh ? '平衡时 ' : 'At equilibrium ') + to + ' ' + percent(eq)),
                  }),
                  _jsx('rect', {
                    x: here,
                    width: Math.max(0, right - here),
                    y: top,
                    height: height,
                    fill: mix(paper, 32),
                  }),
                  _jsx('path', { d: `M${here} ${top - 3}V${base + 4}`, stroke: ink, strokeWidth: 1, opacity: 0.73 }),
                  draw(false),
                  draw(true),
                  here < right &&
                    _jsx('rect', {
                      pointerEvents: 'none',
                      x: here + 7,
                      width: Math.max(0, right - here - 7),
                      y: top - 1,
                      height: height + 2,
                      fill: mix(paper, 53),
                    }),
                  _jsx('text', {
                    x: timeX,
                    y: top - 10,
                    fill: sub,
                    textAnchor: 'middle',
                    ...halo,
                    children: currentLabel,
                  }),
                ],
              })
            : _jsx('circle', { cx: left, cy: y(initial), r: 4.5, stroke: sub, fill: paper, strokeWidth: 2 }),
          value !== undefined &&
            _jsxs('g', {
              'aria-label': guessLabel + ' ' + num(value) + '%',
              children: [
                !hidden &&
                  _jsx('path', {
                    d: `M${right + 9} ${guessY}V${y(predicted!.b)}`,
                    stroke: hot,
                    strokeDasharray: '3 3',
                    strokeWidth: 1.6,
                  }),
                _jsx('path', {
                  d: `M${right} ${guessY - 8}l8 14h-16Z`,
                  stroke: hot,
                  fill: mix(paper, 72),
                  strokeWidth: 2.1,
                }),
              ],
            }),
          canGuess &&
            _jsx(Drag, {
              label: guessLabel,
              id: mixture.id,
              min: 0,
              max: 100,
              step: 1,
              value: value ?? 50,
              axis: 'vertical',
              cursor: 'ns-resize',
              move: (v) => predict(Math.round(v * 10) / 10),
              coordinate: (_, v) => (100 * (base - v)) / height,
              children: _jsx('rect', {
                x: left - 4,
                width: width + 22,
                y: top - 8,
                height: height + 16,
                fill: 'transparent',
              }),
            }),
          !hidden &&
            edit &&
            _jsxs(Drag, {
              label: zh ? '沿时间轴移动' : 'Move along the time axis',
              id: mixture.id,
              min: 0,
              max: end,
              step: 1,
              value: s.at,
              move: (at) => edit({ at: Math.round(at) }),
              coordinate: (u) => ((u - left) * end) / width,
              children: [
                _jsx('rect', {
                  x: Math.max(left - 12, here - 23),
                  y: top - 2,
                  width: 46,
                  height: height + 13,
                  fill: 'transparent',
                }),
                _jsx('path', { d: `M${here - 5} ${base + 5}l5-7 5 7Z`, fill: ink }),
              ],
            }),
        ],
      }),
      hidden
        ? _jsxs('div', {
            style: { ...quiet, color: hot },
            children: [
              canGuess && (zh ? '上下拖动，标出到时的占比。' : 'Drag up or down to mark the final fraction.'),
              value !== undefined ? ' ' + num(value) + '%' : '',
            ],
          })
        : _jsxs('div', {
            style: { ...row, ...quiet },
            'data-chalk-id': mixture.id,
            children: [
              s.cat
                ? _jsxs(Key, { tone: 'before', children: [zh ? '未催化' : 'Without', ' ', percent(now.regular.b)] })
                : _jsxs('span', { style: { color: blue }, children: ['\u25CB ', to, ' ', percent(now.regular.b)] }),
              now.faster &&
                _jsxs(Key, { tone: 'after', children: [zh ? '催化后' : 'With', ' ', percent(now.faster.b)] }),
              _jsxs(Key, { tone: 'end', children: [zh ? '平衡' : 'Limit', ' ', percent(eq)] }),
              value !== undefined &&
                _jsxs('span', { style: { color: hot }, children: ['\u25B3 ', guessLabel, ' ', num(value), '%'] }),
            ],
          }),
      !hidden &&
        s.cat &&
        _jsx('div', {
          style: { ...quiet, borderTop: '1px solid ' + line, paddingTop: 6, marginTop: 5 },
          children: !now.faster
            ? zh
              ? '未给正逆共同倍数，只画未催化的时间曲线。'
              : 'The multiplier is missing. Only the uncatalyzed course is determined.'
            : zh
              ? '沿时间轴比较同一时刻。两种状态的占比加起来始终是 100%。'
              : 'Compare at the same instant. The two fractions always sum to 100%.',
        }),
    ],
  });
}
