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
export const equationStyle = `
.dsh-grind-root .dt2-matter .me-equation{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);
 gap:clamp(5px,1.4cqi,13px);align-items:center;margin:7px auto clamp(13px,3cqi,25px);text-align:center;
 font-size:clamp(18px,4.35cqi,28px);font-weight:500;line-height:1.3}
.dsh-grind-root .dt2-matter .me-equation.me-single{display:flex;justify-content:center}
.dsh-grind-root .dt2-matter .me-inventory{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;align-items:baseline}
.dsh-grind-root .dt2-matter .me-inventory>div{display:flex;flex-direction:column;text-align:center;padding:6px 12px;border-radius:7px;gap:4px}
.dsh-grind-root .dt2-matter .me-inventory .current{background:var(--m-sky)}
.dsh-grind-root .dt2-matter .me-inventory b{font-size:22px}
.dsh-grind-root .dt2-matter .me-inventory strong{color:var(--m-blue)}
.dsh-grind-root .dt2-matter .me-unit{display:flex;align-items:center;justify-content:center;max-width:100%}
.dsh-grind-root .dt2-matter .me-side{display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:3px 0}
.dsh-grind-root .dt2-matter .me-side:first-child{justify-content:flex-end}
.dsh-grind-root .dt2-matter .me-side .me-term{display:flex;flex-direction:column;align-items:center;justify-content:center;
 padding:.15em .21em;font-family:inherit;max-width:100%;min-height:38px;overflow-wrap:anywhere}
.dsh-grind-root .dt2-matter .me-term b{font-weight:700;color:var(--m-blue);padding-inline-end:.05em}
.dsh-grind-root .dt2-matter .me-side .me-term small{margin-top:3px;color:var(--m-blue)}
.dsh-grind-root .dt2-matter .me-side .me-term.no-atom,.dsh-grind-root .dt2-matter .me-plus{color:var(--m-dim)}
.dsh-grind-root .dt2-matter .me-plus{font-size:.85em;font-weight:400}
.dsh-grind-root .dt2-matter .me-direction{font-size:1.34em;font-weight:400}
.dsh-grind-root .dt2-matter .me-rows{max-width:650px;margin:auto;display:grid;gap:4px}
.dsh-grind-root .dt2-matter .me-header,.dsh-grind-root .dt2-matter .me-row{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) clamp(80px,14cqi,102px) minmax(0,1fr);width:100%}
.dsh-grind-root .dt2-matter .me-header{padding:0 9px 5px;font-size:12px;color:var(--m-dim);border-bottom:1px solid var(--m-line)}
.dsh-grind-root .dt2-matter .me-header>span:nth-child(2){text-align:center;white-space:nowrap}
.dsh-grind-root .dt2-matter .me-header>span:last-child{text-align:right}
.dsh-grind-root .dt2-matter .me-row{--tone:var(--m-blue);padding:6px 8px;font-size:clamp(15px,3.5cqi,18px);border:1px solid transparent;border-radius:8px;
 background:transparent;min-height:40px}
.dsh-grind-root .dt2-matter .me-row.current{background:var(--m-sky)}
.dsh-grind-root .dt2-matter .me-row.other{color:var(--m-dim);--tone:var(--m-dim)}
.dsh-grind-root .dt2-matter .me-row.me-unbalanced:not(.other){--tone:var(--m-hot)}
.dsh-grind-root .dt2-matter .me-amount{display:flex;gap:6px;align-items:center;text-align:start;min-width:0}
.dsh-grind-root .dt2-matter .me-amount b{font-weight:550;max-width:65%;font-size:inherit;overflow-wrap:anywhere}
.dsh-grind-root .dt2-matter .me-amount.is-right{flex-direction:row-reverse;text-align:end}
.dsh-grind-root .dt2-matter .me-dots{flex:1;min-width:0;display:flex;flex-direction:row-reverse;
 gap:clamp(1px,.55cqi,6px);align-items:center;padding-inline:2px}
.dsh-grind-root .dt2-matter .me-amount.is-right .me-dots{flex-direction:row}
.dsh-grind-root .dt2-matter .me-dots i{display:block;flex:0 1 clamp(10px,2.25cqi,17px);aspect-ratio:1;border-radius:50%;
 border:1px dashed var(--m-soft)}
.dsh-grind-root .dt2-matter .me-dots .full{background:var(--tone);border:0;box-shadow:inset 0 -2px 0 #10285430}
.dsh-grind-root .dt2-matter .me-dots>span{display:block;height:8px;background:var(--tone);border-radius:3px}
.dsh-grind-root .dt2-matter .me-element{display:flex;justify-content:center;gap:8px;align-items:center}
.dsh-grind-root .dt2-matter .me-element span{color:var(--tone);font-size:20px;font-weight:600}
.dsh-grind-root .dt2-matter .me-element b{font-weight:620}
@container (width < 430px){
 .dsh-grind-root .dt2-matter .me-side .me-term{padding-inline:.1em}
 .dsh-grind-root .dt2-matter .me-element{gap:4px}
 .dsh-grind-root .dt2-matter .me-element b{font-size:14px}
 .dsh-grind-root .dt2-matter .me-row,.dsh-grind-root .dt2-matter .me-header{padding-inline:4px}
 .dsh-grind-root .dt2-matter .me-amount{gap:4px}
 .dsh-grind-root .dt2-matter .me-header .mat-en{display:none}
}
`;
