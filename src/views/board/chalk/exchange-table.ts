import { key } from '@/core/model/lecture/chalk/exchange-input';
import { show, value } from '@/core/model/lecture/chalk/exchange-number';
import { forecast } from '@/core/model/lecture/chalk/exchange-report';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { blue, color, dim, hair, ink, orange, paper, type Props, slider } from './exchange-shared';
export function Matrix(p: Props) {
  const { a, src, dst, zh, hidden, f, choose, select, guess, predict, edit } = p;
  const all = a.states;
  const chooseWinner = !!(hidden && a.ask === 'largest' && predict);
  function pick(i: number, j: number) {
    if (chooseWinner) {
      predict(i);
      return;
    }
    if (i === j) choose(i);
    else select(i, j);
  }
  return _jsxs(_Fragment, {
    children: [
      _jsx('div', {
        className: 'ex-strip',
        children: _jsxs('table', {
          'aria-label': zh
            ? '转移矩阵，行是起点，列是终点'
            : 'Transition matrix. Rows are sources, columns are destinations.',
          children: [
            _jsx('thead', {
              children: _jsxs('tr', {
                children: [
                  _jsx('th', { style: { color: dim }, children: zh ? '从 ↓ 到 →' : 'From ↓ To →' }),
                  all.map(({ name, id, index: i }) =>
                    _jsx(
                      'th',
                      {
                        scope: 'col',
                        children: _jsx('button', {
                          type: 'button',
                          onClick: () => pick(i, i),
                          style: { color: color(i), fontWeight: 620 },
                          children: name,
                        }),
                      },
                      id,
                    ),
                  ),
                ],
              }),
            }),
            _jsx('tbody', {
              children: all.map(({ name, id, index: i }) => {
                const qty = a.onlySteady && (hidden || f.phase === 'inputs') ? undefined : f.src[i];
                return _jsxs(
                  'tr',
                  {
                    children: [
                      _jsx('th', {
                        scope: 'row',
                        children: _jsxs('button', {
                          type: 'button',
                          onClick: () => pick(i, i),
                          'data-chalk-id': id,
                          'aria-pressed': chooseWinner && guess === i,
                          style: { color: color(i) },
                          children: [
                            _jsx('span', { style: { fontWeight: 650 }, children: name }),
                            qty && ' · ' + show(qty),
                          ],
                        }),
                      }),
                      all.map(({ id: to, index: j, name: dest }) => {
                        const m = a.byPair.get(key(i, j)),
                          r = a.matrix[i]![j]!;
                        const label =
                          hidden && i === j
                            ? zh
                              ? '余量'
                              : 'rest'
                            : !r.n && i !== j && !m
                              ? edit
                                ? '+'
                                : '—'
                              : show(r, true);
                        const focus = !hidden && i === src && j === dst;
                        const aria = name + ' → ' + dest + ' ' + (label === '+' ? (zh ? '添加' : 'add') : label);
                        return _jsx(
                          'td',
                          {
                            children: _jsx('button', {
                              type: 'button',
                              'aria-label': aria,
                              'data-chalk-id': m?.id,
                              'aria-pressed': focus,
                              disabled: i !== j && !m && !edit,
                              className: i === j ? 'ex-self' : '',
                              onClick: () => pick(i, j),
                              children: label,
                            }),
                          },
                          to,
                        );
                      }),
                    ],
                  },
                  id,
                );
              }),
            }),
          ],
        }),
      }),
      _jsx('div', {
        className: 'ex-label',
        children: zh
          ? '从左边出发，横着读一行。未转出的留在原处。'
          : 'Each row starts on the left. Unsent shares stay at the source.',
      }),
      chooseWinner &&
        _jsx('button', {
          type: 'button',
          className: 'ex-link',
          onClick: () => predict(all.length),
          'aria-pressed': guess === all.length,
          children: zh ? '并列' : 'Tie',
        }),
    ],
  });
}
const asNum = (x: number) => String(Number(x.toPrecision(6)));
export function Prediction(p: Props) {
  const { a, f, zh, width: w, guess, hidden, predict } = p;
  const reading = forecast(a, zh);
  if (!reading || reading.choices || (hidden && !predict) || (!hidden && (f.at !== a.end || guess === undefined)))
    return null;
  const total = value(a.total);
  const x0 = 24,
    x1 = w - 24,
    y = 29;
  const clamp = (q: number) => Math.min(total, Math.max(0, q));
  const x = (q: number) => x0 + ((x1 - x0) * clamp(q)) / total;
  const request = (v: number) => predict?.(Number(v.toPrecision(6)));
  const name = a.states[a.target]!.name;
  const announce = zh ? '拖动标出 ' + name + ' 的预测值' : 'Drag to predict the value for ' + name;
  const step = a.probability ? 0.01 : total / 100;
  const marker = guess ?? total / 2;
  const target = reading.value;
  const delta = guess === undefined ? undefined : guess - target;
  const words = guess === undefined ? announce : (zh ? '预测 ' : 'Prediction ') + asNum(guess);
  return _jsxs('div', {
    style: { marginTop: 8 },
    children: [
      _jsxs('svg', {
        width: w,
        height: 61,
        viewBox: '0 0 ' + w + ' 61',
        ...(hidden
          ? slider(0, total, clamp(marker), step, announce, words, request, x0, x1, w)
          : { role: 'img', 'aria-label': words }),
        children: [
          _jsx('text', {
            x: w / 2,
            y: '15',
            textAnchor: 'middle',
            style: { fill: ink, fontSize: 13, fontWeight: 570 },
            children: words,
          }),
          _jsx('path', { d: 'M' + x0 + ' ' + y + 'H' + x1, stroke: hair, strokeWidth: 4, strokeLinecap: 'round' }),
          Array.from({ length: 11 }, (_, i) =>
            _jsx(
              'line',
              {
                x1: x0 + ((x1 - x0) * i) / 10,
                x2: x0 + ((x1 - x0) * i) / 10,
                y1: y - 3,
                y2: y + 3,
                stroke: dim,
                opacity: 0.6,
              },
              i,
            ),
          ),
          _jsx('text', { x: '8', y: '54', style: { fill: dim, fontSize: 12 }, children: '0' }),
          _jsx('text', {
            x: w - 8,
            y: '54',
            textAnchor: 'end',
            style: { fill: dim, fontSize: 12 },
            children: show(a.total),
          }),
          guess !== undefined &&
            _jsx('path', {
              transform: 'translate(' + x(guess) + ' ' + y + ')',
              d: 'M-7 -8 L7 -8 L0 4 Z',
              fill: paper,
              stroke: orange,
              strokeWidth: '2',
            }),
          !hidden && _jsx('circle', { cx: x(target), cy: y, r: '5', fill: blue, stroke: paper, strokeWidth: '1.5' }),
        ],
      }),
      !hidden &&
        delta !== undefined &&
        _jsxs('div', {
          className: 'ex-label',
          children: [
            zh
              ? '实际 ' +
                asNum(target) +
                '，' +
                (delta === 0 ? '两点重合。' : '预测' + (delta > 0 ? '偏高 ' : '偏低 ') + asNum(Math.abs(delta)) + '。')
              : 'Actual ' +
                asNum(target) +
                '. ' +
                (delta === 0
                  ? 'The points coincide.'
                  : 'Prediction is ' + asNum(Math.abs(delta)) + (delta > 0 ? ' high.' : ' low.')),
            delta !== 0 &&
              (zh ? ' 刚转来的份额要等到下一期才能再转。' : ' New arrivals move again only in the next period.'),
          ],
        }),
    ],
  });
}
