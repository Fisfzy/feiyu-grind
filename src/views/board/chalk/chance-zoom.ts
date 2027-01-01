import { eq, exact, type Mass, numeric, parse, pct, ratio } from '@/core/model/lecture/chalk/chance-mass';
import type { Result } from '@/core/model/lecture/chalk/chance-model';
import { count, independentText, left, notation, right, why } from '@/core/model/lecture/chalk/chance-report';
import { mathRef } from '@/views/board/components';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useId } from '@/views/board/native';

import type { SpaceProps } from './chance-space';
const blue = 'var(--chalk-blue)',
  hot = 'var(--chalk-hot)',
  paper = 'var(--chalk-paper)';
const eqLine = (value: string) =>
  value
    .replace(/%/g, '\\%')
    .replace(/^≈/, '\\approx ')
    .replace(/^<10⁻¹⁰/, '<10^{-10}')
    .replace(/e([+-]?\d+)/g, '\\times10^{$1}');
function plain(q: Mass) {
  if (q.d === 1n) return String(q.n);
  const displayed = String(numeric(q));
  if (displayed.length <= 8 && eq(q, parse(displayed))) return eqLine(displayed);
  if (exact(q).length <= 9) return String(q.n) + '/' + String(q.d);
  return undefined;
}
const formatFraction = (top: string, bottom: string) => '\\dfrac{' + top + '}{' + bottom + '}';
const fraction = (q: Mass) => formatFraction(String(q.n), String(q.d));
/** Terms here come exclusively from reduced rationals, never from labels or request text. */
export function numericSteps(a: Result): string[] {
  if (!a.answer) return [];
  const percent = pct(a.answer);
  const result = eqLine(percent);
  if (a.op === 'independent')
    return [
      eqLine(pct(a.product!)),
      a.independent
        ? '='
        : numeric(a.product!) > numeric(a.answer)
          ? '>'
          : numeric(a.product!) < numeric(a.answer)
            ? '<'
            : '\\ne',
      result,
    ];
  const terms: string[] = [];
  const scale = a.asProbability && !a.expected;
  const top = scale ? pct(a.numer) : plain(a.weight(a.numer)),
    bottom = scale ? pct(a.denom) : plain(a.weight(a.denom));
  if (
    top &&
    bottom &&
    !/[≈</]/.test(top + bottom) &&
    top.length < 12 &&
    bottom.length < 12 &&
    (!scale || a.op === 'conditional')
  )
    terms.push(formatFraction(eqLine(top), eqLine(bottom)));
  const q = a.answer;
  if (q.d !== 1n && exact(q).length < 11 && fraction(q) !== terms[0] && (!terms.length || percent.startsWith('≈')))
    terms.push(fraction(q));
  terms.push(result);
  return terms;
}
function Equation({ a, zh }: SpaceProps) {
  const terms = numericSteps(a);
  if (a.op === 'independent' && !a.independent && pct(a.answer!).replace('≈', '') === pct(a.product!).replace('≈', ''))
    return _jsx('div', { children: independentText(a, zh) });
  if (a.op === 'independent')
    return _jsxs('div', {
      className: 'ch-pair',
      children: [
        _jsxs('span', {
          children: [
            zh ? 'P(交集)' : 'P(both)',
            ' ',
            _jsx('b', { children: pct(a.answer!) }),
            a.independent ? ' = ' : ' ≠ ',
            zh ? '两者乘积' : 'Product',
            ' ',
            pct(a.product!),
          ],
        }),
        _jsx('b', {
          className: 'ch-blue',
          children: a.independent ? (zh ? '独立' : 'Independent') : zh ? '不独立' : 'Dependent',
        }),
      ],
    });
  return _jsxs('div', {
    className: 'ch-equation',
    children: [
      _jsx('b', { children: notation(a) }),
      _jsx('div', {
        className: 'ch-wrap ch-number',
        children: terms.map((part, i) =>
          _jsx(
            'span',
            {
              className: i === terms.length - 1 ? 'ch-blue' : '',
              ref: mathRef((i && !/^(?:\\approx|<)/.test(part) ? '=' : '') + part),
            },
            i,
          ),
        ),
      }),
    ],
  });
}
function Ruler({ p, a }: { p: SpaceProps; a: Result }) {
  const { at, zh, guess } = p;
  const hatch = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!a.answer) return null;
  const conditional = a.op === 'conditional',
    expanded = conditional && at >= 2;
  const k = 1000 * numeric(ratio(a.denom, a.total)),
    h = 1000 * numeric(ratio(a.numer, a.total)),
    v = 1000 * numeric(a.answer);
  const you = guess !== undefined && at >= 3 && a.op !== 'independent' ? guess * 10 : undefined;
  const height = expanded ? 91 : 28;
  const hText =
    a.op === 'joint' || a.op === 'conditional' || a.op === 'independent'
      ? left(a) + ' ∩ ' + right(a)
      : a.op === 'union'
        ? left(a) + ' ∪ ' + right(a)
        : left(a);
  const expected = a.expected && a.mode === 'tree' && zh ? '期望数 ' : '';
  const header = zh ? '全部' : 'All';
  const name = expanded ? (zh ? '只看 ' : 'Within ') + right(a) : header;
  const conditionText = expanded ? name + ' · ' + count(a, a.denom) : '';
  const fill = (y: number, width: number) =>
    _jsxs('g', {
      children: [
        _jsx('rect', { x: '0', y: y, width: width, height: '23', fill: blue }),
        _jsx('rect', { x: '0', y: y, width: width, height: '23', fill: 'url(#' + hatch + ')' }),
      ],
    });
  const tip = (x: number, y: number) =>
    _jsx('line', {
      x1: x,
      x2: x,
      y1: y - 3,
      y2: y + 26,
      stroke: hot,
      strokeWidth: '2',
      vectorEffect: 'non-scaling-stroke',
    });
  return _jsxs('figure', {
    className: 'ch-zoom',
    'aria-label': header + ' ' + count(a, a.total) + ' · ' + hText + ' ' + count(a, a.numer) + ' · ' + conditionText,
    children: [
      _jsxs('figcaption', {
        children: [
          _jsxs('span', { className: 'ch-muted', children: [header, ' ', expected, count(a, a.total)] }),
          _jsxs('strong', { className: 'ch-blue', children: [hText, ' \u00B7 ', count(a, a.numer)] }),
        ],
      }),
      _jsxs('svg', {
        'aria-hidden': 'true',
        viewBox: '0 0 1000 ' + height,
        preserveAspectRatio: 'none',
        style: { height: height + 'px', marginBlock: '5px' },
        children: [
          _jsx('defs', {
            children: _jsx('pattern', {
              id: hatch,
              width: '15',
              height: '8',
              patternUnits: 'userSpaceOnUse',
              children: _jsx('path', {
                d: 'M-3 8L8 0 M12 8L23 0',
                stroke: paper,
                strokeWidth: '1',
                fill: 'none',
                opacity: '.42',
                vectorEffect: 'non-scaling-stroke',
              }),
            }),
          }),
          expanded &&
            _jsxs(_Fragment, {
              children: [
                _jsx('polygon', { points: '0,25 ' + k + ',25 1000,66 0,66', fill: hot, opacity: '.055' }),
                _jsx('polygon', { points: '0,25 ' + h + ',25 ' + v + ',66 0,66', fill: blue, opacity: '.1' }),
                _jsx('path', {
                  d: 'M0 25V66 M' + k + ' 25L1000 66',
                  stroke: hot,
                  strokeDasharray: '4 3',
                  strokeWidth: '1',
                  vectorEffect: 'non-scaling-stroke',
                  fill: 'none',
                }),
                _jsx('path', {
                  d: 'M' + h + ' 25L' + v + ' 66',
                  stroke: blue,
                  fill: 'none',
                  strokeWidth: '1.4',
                  vectorEffect: 'non-scaling-stroke',
                }),
              ],
            }),
          _jsx('rect', { x: '0', y: '2', width: '1000', height: '23', fill: 'var(--ch-faded)' }),
          conditional && _jsx('rect', { x: '0', y: '2', width: k, height: '23', fill: hot, opacity: '.27' }),
          fill(2, h),
          expanded &&
            _jsxs(_Fragment, {
              children: [
                _jsx('rect', { x: '0', y: '66', width: '1000', height: '23', fill: hot, opacity: '.28' }),
                fill(66, v),
              ],
            }),
          a.op === 'independent' && a.product && at >= 2 && tip(1000 * numeric(a.product), 2),
          you !== undefined && tip(you, expanded ? 66 : 2),
        ],
      }),
      _jsx('figcaption', {
        children: expanded
          ? _jsxs(_Fragment, {
              children: [
                _jsx('span', { className: 'ch-red', children: conditionText }),
                _jsx('span', { className: 'ch-muted', children: zh ? '这部分当作 100%' : 'This becomes 100%' }),
              ],
            })
          : a.op === 'independent' && a.product && at >= 2
            ? _jsxs('span', {
                className: 'ch-red',
                children: [zh ? '竖线 · 如果独立' : 'Line · if independent', ' ', pct(a.product)],
              })
            : _jsx('span', {
                className: 'ch-muted',
                children: zh ? '按是否满足条件重新排在一起' : 'Regrouped by event membership',
              }),
      }),
    ],
  });
}
export function Zoom(p: SpaceProps) {
  const { a, zh, at, hidden, guess } = p;
  if (hidden || at === 0) return null;
  if (a.issue)
    return at >= 2 ? _jsx('div', { className: 'ch-slip', 'data-chalk-id': a.askId, children: why(a, zh) }) : null;
  if (at === 2 && a.mode === 'count' && a.op === 'conditional' && a.rows.length === 2 && a.cols.length === 2) {
    const parts = a.atoms.filter((_, i) => a.keep[i]).map((t) => exact(t.mass));
    if (parts.length === 2 && parts.every((t) => t.length < 11)) {
      const label = (zh ? '分母 · ' : 'Denominator · ') + right(a),
        sum = parts.join(' + ') + ' = ' + exact(a.denom);
      return _jsxs('div', {
        className: 'ch-wrap ch-number',
        'data-chalk-id': a.askId,
        'aria-label': label + ' ' + sum,
        children: [_jsx('b', { className: 'ch-red', children: label }), _jsx('span', { ref: mathRef(sum) })],
      });
    }
  }
  return _jsxs('div', {
    'data-chalk-id': a.askId,
    children: [
      _jsx(Ruler, { p: p, a: a }),
      at >= 3 &&
        _jsxs(_Fragment, {
          children: [
            _jsx('div', { className: 'ch-answer', children: _jsx(Equation, { ...p }) }),
            guess !== undefined &&
              a.op !== 'independent' &&
              _jsxs('div', {
                className: 'ch-red ch-clause',
                children: [zh ? '竖线 · 你标的 ' : 'Line · your mark ', guess, '%'],
              }),
            a.op === 'conditional' && _jsx('p', { className: 'ch-clause', children: why(a, zh) }),
          ],
        }),
    ],
  });
}
