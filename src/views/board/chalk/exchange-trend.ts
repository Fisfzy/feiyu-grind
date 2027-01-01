import { share } from '@/core/model/lecture/chalk/exchange-model';
import { show } from '@/core/model/lecture/chalk/exchange-number';
import { period } from '@/core/model/lecture/chalk/exchange-report';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { color, dim, hair, ink, paper, type Props, shortName, slider } from './exchange-shared';
const patterns = ['', '7 3', '2 3', '8 3 2 3', '4 2', '9 3 1 2', '3 2 3 6', '12 4'];
function separate(ys: number[], gap: number, top: number, bottom: number) {
  const order = ys.map((y, i) => ({ y, i })).toSorted((a, b) => a.y - b.y || a.i - b.i);
  const fixed: number[] = [];
  let next = top;
  for (const { i, y } of order) {
    const t = Math.max(y, next);
    fixed[i] = t;
    next = t + gap;
  }
  next = bottom;
  for (const { i } of order.reverse()) {
    const t = Math.min(fixed[i]!, next);
    fixed[i] = t;
    next = t - gap;
  }
  return fixed;
}
export function Trend(p: Props) {
  const { a, f, width: w, selected, zh, edit, apply, choose } = p;
  if (a.onlySteady || a.steps < 1) return null;
  const at = f.at,
    now = f.shown,
    all = a.steps;
  const left = Math.max(26, Math.min(86, show(a.total).length * 7 + 14));
  const right = w - (w < 430 ? 60 : 94);
  const top = 23,
    bottom = top + Math.max(87, a.states.length * 16),
    height = bottom + 27;
  const x = (k: number) => left + ((right - left) * k) / all;
  const y = (v: number) => bottom - v * (bottom - top);
  const pos = (i: number, k: number) => y(share(a.history[k]![i]!, a.total));
  const last = a.states.map((s) => pos(s.index, now));
  const rows = separate(last, 15.5, top, bottom);
  const seek = (v: number) => apply({ at: Math.round(v) });
  const read = period(a, now, zh) + (f.phase === 'depart' ? ' → ' + (now + 1) : '');
  const editAxis = edit
    ? slider(0, a.end, at, 1, zh ? '查看期数' : 'Inspect a period', read, seek, left, right, w)
    : { role: 'img', 'aria-label': read };
  const longRun = a.ask === 'limit' && a.end === at;
  const mean = a.result.mean[selected]!;
  const meanY = y(share(mean, a.total));
  const indices = a.states.map((s) => s.index).toSorted((i, j) => Number(i === selected) - Number(j === selected));
  const pointer = x(now);
  const tickCount = Math.min(all, Math.max(1, Math.floor((right - left) / 45)));
  return _jsxs('div', {
    children: [
      _jsxs('svg', {
        width: w,
        height: height,
        viewBox: '0 0 ' + w + ' ' + height,
        ...editAxis,
        children: [
          _jsx('text', {
            x: left - 6,
            y: top + 4,
            textAnchor: 'end',
            style: { fill: dim, fontSize: 12 },
            children: show(a.total),
          }),
          _jsx('text', {
            x: left - 6,
            y: bottom + 4,
            textAnchor: 'end',
            style: { fill: dim, fontSize: 12 },
            children: '0',
          }),
          _jsx('path', {
            d: 'M' + left + ' ' + top + 'H' + right + ' M' + left + ' ' + bottom + 'H' + right,
            stroke: hair,
            fill: 'none',
          }),
          _jsx('path', {
            d: 'M' + left + ' ' + y(0.5) + 'H' + right,
            stroke: hair,
            fill: 'none',
            strokeDasharray: '2 4',
          }),
          Array.from({ length: tickCount + 1 }, (_, i) => Math.round((i * all) / tickCount)).map((k) =>
            _jsxs(
              'g',
              {
                children: [
                  _jsx('path', { d: 'M' + x(k) + ' ' + bottom + 'v4', stroke: hair }),
                  _jsx('text', {
                    x: x(k),
                    y: bottom + 18,
                    textAnchor: 'middle',
                    style: { fill: dim, fontSize: 12 },
                    children: k,
                  }),
                ],
              },
              k,
            ),
          ),
          longRun &&
            _jsx('path', {
              d: 'M' + left + ' ' + meanY + 'H' + right,
              stroke: ink,
              strokeWidth: '1.1',
              strokeDasharray: '3 5',
              opacity: '.55',
            }),
          _jsx('path', { d: 'M' + pointer + ' ' + (top - 5) + 'V' + bottom, fill: 'none', stroke: dim, opacity: '.5' }),
          _jsx('text', {
            x: Math.max(left + 18, Math.min(right - 15, pointer)),
            y: 13,
            textAnchor: 'middle',
            style: { fontSize: 12, fill: dim, fontWeight: 600 },
            children: read,
          }),
          indices.map((i) => {
            const active = i === selected,
              tone = color(i),
              s = a.states[i]!;
            const d = a.history
              .slice(0, now + 1)
              .map((_, k) => (k ? 'L' : 'M') + x(k) + ' ' + pos(i, k))
              .join(' ');
            const ly = last[i]!;
            return _jsxs(
              'g',
              {
                children: [
                  _jsx('path', {
                    d: d,
                    stroke: tone,
                    strokeWidth: active ? 2.7 : 1.8,
                    strokeLinejoin: 'round',
                    strokeDasharray: patterns[i],
                    opacity: active ? 1 : 0.75,
                    fill: 'none',
                  }),
                  all <= 20 &&
                    a.history
                      .slice(0, now)
                      .map((_, k) => _jsx('circle', { cx: x(k), cy: pos(i, k), r: active ? 2.4 : 1.8, fill: tone }, k)),
                  _jsx('path', {
                    d: 'M' + pointer + ' ' + ly + 'H' + (right + 3) + 'L' + (right + 10) + ' ' + rows[i]!,
                    stroke: tone,
                    opacity: '.52',
                    strokeWidth: '1',
                    strokeDasharray: '2 3',
                    fill: 'none',
                  }),
                  _jsx('circle', {
                    cx: pointer,
                    cy: ly,
                    r: active ? 4 : 3,
                    fill: tone,
                    stroke: paper,
                    strokeWidth: '1.2',
                  }),
                  _jsx('text', {
                    x: right + 13,
                    y: rows[i]! + 4,
                    style: { fontSize: 12, fill: tone, fontWeight: active ? 690 : 540 },
                    children: shortName(s.name, w - right - 12, 12),
                  }),
                ],
              },
              s.id,
            );
          }),
        ],
      }),
      longRun &&
        _jsxs('div', {
          className: 'ex-label',
          children: [
            zh ? '虚线标出 ' : 'Guide for ',
            a.states[selected]!.name,
            a.result.period > 1 ? (zh ? ' 的长期平均 ' : ' · time average ') : zh ? ' 的极限 ' : ' · limit ',
            show(mean),
          ],
        }),
      !!edit &&
        _jsxs('div', {
          className: 'ex-row ex-advance',
          children: [
            _jsx('button', { type: 'button', onClick: () => seek(0), disabled: !at, children: zh ? '起点' : 'Start' }),
            _jsx('button', {
              type: 'button',
              onClick: () => seek(at - 1),
              disabled: !at,
              children: zh ? '上一步' : 'Back',
            }),
            _jsx('strong', { children: read }),
            _jsx('button', {
              type: 'button',
              onClick: () => seek(at + 1),
              disabled: at === a.end,
              children: zh ? '下一步' : 'Next',
            }),
            _jsx('button', {
              type: 'button',
              onClick: () => seek(a.end),
              disabled: at === a.end,
              children: zh ? '期末' : 'End',
            }),
          ],
        }),
      !!edit &&
        a.states.length > 2 &&
        _jsx('div', {
          className: 'ex-filter',
          children: a.states.map(({ id, index: i, name }) =>
            _jsx(
              'button',
              {
                type: 'button',
                style: { color: color(i) },
                className: 'ex-select',
                'aria-pressed': i === selected,
                onClick: () => choose(i),
                children: name,
              },
              id,
            ),
          ),
        }),
    ],
  });
}
