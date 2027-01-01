import { balance, type Row, rowText, type Species } from '@/core/model/lecture/chalk/matter-balance';
import { signed } from '@/core/model/lecture/chalk/matter-formula';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import { Name, type Props, Scalar } from './matter-common';
/** Common unit width on both sides. At large counts the bars encode magnitude; signs stay explicit. */
function Amount({ n, max, right, charge }: { n: number; max: number; right: boolean; charge: boolean }) {
  return _jsxs('span', {
    className: 'me-amount' + (right ? ' is-right' : ''),
    children: [
      _jsx('b', {
        style: { flex: '0 0 ' + (String(max).length + (charge ? 1 : 0)) * 0.69 + 'em' },
        children: charge ? signed(n) : n,
      }),
      _jsx('span', {
        'aria-hidden': 'true',
        className: 'me-dots',
        children:
          max <= 10
            ? Array.from({ length: max }, (_, i) => _jsx('i', { className: i < Math.abs(n) ? 'full' : '' }, i))
            : _jsx('span', { style: { width: (Math.abs(n) / max) * 100 + '%' } }),
      }),
    ],
  });
}
function countText(s: Species, r: Row) {
  const k = r.symbol === 'q' ? s.formula.charge : (s.formula.atoms.get(r.symbol) ?? 0);
  return k === 0 ? '' : s.n + ' × ' + (k < 0 ? '(' + k + ')' : k);
}
export function Equation({ scene, edit, pick, zh, hidden }: Props) {
  const b = balance(scene);
  const [active, setActive] = useState<string>();
  const chosen =
    (edit && b.species.find((s) => s.id === active)) ||
    b.species.find((s) => scene.focus?.includes(s.id)) ||
    b.species[0]!;
  const select = (id: string) => {
    setActive(id);
    pick?.(id);
  };
  const highlight = hidden ? undefined : b.selected;
  const change = (n: number) => edit?.({ set: [{ id: chosen.id, n }], focus: [chosen.id], at: b.end });
  const sideLabel = (side: string) => (side === 'left' ? (zh ? '左边' : 'Left') : zh ? '右边' : 'Right');
  const same = zh ? '相同' : 'equal',
    diff = zh ? '相差' : 'difference';
  const term = (side: Species['side']) => {
    const terms = b.species.filter((x) => x.side === side);
    return _jsxs('div', {
      className: 'me-side',
      children: [
        !terms.length && _jsx('span', { children: '\u2026' }),
        terms.map((s, i) => {
          const label = sideLabel(side) + ' ' + s.formula.text + (zh ? ' 系数 ' : ' coefficient ') + s.n;
          const count = highlight && countText(s, highlight);
          const isCurrent = edit ? chosen.id === s.id : !hidden && scene.focus?.includes(s.id);
          return _jsxs(
            'span',
            {
              className: 'me-unit',
              children: [
                !!i && _jsx('span', { className: 'me-plus', children: '+' }),
                _jsxs('button', {
                  type: 'button',
                  'data-chalk-id': s.id,
                  'aria-label': label,
                  'aria-pressed': !!isCurrent,
                  className: 'me-term' + (highlight && !count ? ' no-atom' : ''),
                  onClick: () => select(s.id),
                  children: [
                    _jsxs('span', { children: [(s.n !== 1 || edit) && _jsx('b', { children: s.n }), s.formula.text] }),
                    count && !single && _jsx('small', { children: count }),
                  ],
                }),
              ],
            },
            s.id,
          );
        }),
      ],
    });
  };
  const coefficient = zh ? '系数' : 'coefficient';
  const single = b.species.length === 1;
  return _jsxs(_Fragment, {
    children: [
      _jsx('div', {
        className: 'me-equation' + (single ? ' me-single' : ''),
        children: single
          ? term(chosen.side)
          : _jsxs(_Fragment, {
              children: [term('left'), _jsx('span', { className: 'me-direction', children: b.arrow }), term('right')],
            }),
      }),
      hidden
        ? _jsx('div', {
            className: 'mat-note',
            children: zh
              ? '先看化学式里的下标，前面没写系数按 1 算。'
              : 'Keep subscripts fixed. An omitted coefficient means 1.',
          })
        : b.at > 0 &&
          _jsxs(_Fragment, {
            children: [
              single
                ? _jsx('div', {
                    className: 'me-inventory',
                    children: b.rows.map((r) =>
                      _jsxs(
                        'div',
                        {
                          className: highlight === r ? 'current' : '',
                          children: [
                            _jsx('b', { children: r.symbol === 'q' ? (zh ? '净电荷' : 'Charge') : r.symbol }),
                            _jsxs('span', {
                              children: [countText(chosen, r), ' = ', _jsx('strong', { children: r.contributions[0] })],
                            }),
                          ],
                        },
                        r.symbol,
                      ),
                    ),
                  })
                : _jsxs('div', {
                    className: 'me-rows',
                    children: [
                      _jsxs('div', {
                        className: 'me-header',
                        children: [
                          _jsx('span', { children: sideLabel('left') }),
                          _jsx('span', { children: _jsx(Name, { zh: zh, cn: '\u8BA1\u6570', en: 'Counts' }) }),
                          _jsx('span', { children: sideLabel('right') }),
                        ],
                      }),
                      b.rows.map((r, i) => {
                        const max = Math.max(Math.abs(r.left), Math.abs(r.right), 1);
                        const charge = r.symbol === 'q';
                        const isCurrent = highlight === r;
                        const label =
                          rowText(r, zh) + (r.delta === 0 ? ' ' + same : ' ' + diff + ' ' + signed(r.delta));
                        const row = _jsxs(_Fragment, {
                          children: [
                            _jsx(Amount, { n: r.left, max: max, right: false, charge: charge }),
                            _jsxs('span', {
                              className: 'me-element',
                              children: [
                                _jsx('b', { children: charge ? (zh ? '净电荷' : 'Charge') : r.symbol }),
                                _jsx('span', { children: !b.both ? '…' : r.delta === 0 ? '=' : '≠' }),
                              ],
                            }),
                            _jsx(Amount, { n: r.right, max: max, right: true, charge: charge }),
                          ],
                        });
                        const cls =
                          'me-row' +
                          (b.both && r.delta !== 0 ? ' me-unbalanced' : '') +
                          (isCurrent ? ' current' : '') +
                          (highlight && !isCurrent ? ' other' : '');
                        if (!edit) return _jsx('div', { className: cls, 'aria-label': label, children: row }, r.symbol);
                        return _jsx(
                          'button',
                          {
                            type: 'button',
                            className: cls,
                            'aria-label': label,
                            onClick: () => edit({ at: isCurrent ? b.end : i + 1, focus: [] }),
                            children: row,
                          },
                          r.symbol,
                        );
                      }),
                    ],
                  }),
              !single &&
                b.rows.some((r) => Math.max(Math.abs(r.left), Math.abs(r.right)) > 10) &&
                _jsx('div', {
                  className: 'mat-note',
                  children: zh
                    ? '同一行用同一把尺。条长按数量的绝对值画。'
                    : 'Within each row, bars show magnitudes on the same scale.',
                }),
            ],
          }),
      edit &&
        !hidden &&
        _jsxs('div', {
          className: 'mat-editor',
          children: [
            _jsxs('label', {
              children: [
                chosen.formula.text,
                ' ',
                coefficient,
                _jsx(
                  Scalar,
                  {
                    zh: zh,
                    label: chosen.formula.text + ' ' + coefficient,
                    value: chosen.n,
                    min: 1,
                    max: 1e6,
                    change: change,
                  },
                  chosen.id,
                ),
              ],
            }),
            !single &&
              _jsx('small', {
                children: zh
                  ? '点化学式换物质，点一行看每份贡献。'
                  : 'Select a formula to edit it or a row to see each contribution.',
              }),
          ],
        }),
    ],
  });
}
