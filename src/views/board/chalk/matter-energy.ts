import { type Energy, energy, sumText, type Term, termText } from '@/core/model/lecture/chalk/matter-energy';
import { signed } from '@/core/model/lecture/chalk/matter-formula';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { Fragment, useState } from '@/views/board/native';

import { Name, type Props, Scalar } from './matter-common';
type Pair = {
  text: string;
  cancel: boolean;
};
function reductions(b: Energy, side: 'left' | 'right') {
  const cancel = new Map<string, number>();
  if (b.at === b.end) for (const t of b.net.cancelled) cancel.set(t.name, t.n);
  return b.rows.map((r) => {
    const steps: Pair[] = [];
    for (const t of r[side]) {
      const n = Math.min(cancel.get(t.name) ?? 0, t.n);
      if (n) {
        steps.push({ text: termText({ ...t, n }), cancel: true });
        cancel.set(t.name, (cancel.get(t.name) ?? 0) - n);
      }
      if (t.n > n) steps.push({ text: termText({ ...t, n: t.n - n }), cancel: false });
    }
    return steps;
  });
}
function Terms({ items }: { items: Pair[] }) {
  return _jsx(_Fragment, {
    children: !items.length
      ? '∅'
      : items.map((item, i) =>
          _jsxs(
            Fragment,
            { children: [i ? ' + ' : '', item.cancel ? _jsx('del', { children: item.text }) : item.text] },
            i,
          ),
        ),
  });
}
function ChangeBar({ a, b, axis, id }: { a: number; b: number; axis: (v: number) => number; id: string }) {
  const start = axis(a),
    end = axis(b),
    distance = Math.abs(end - start),
    dir = b > a ? 1 : -1;
  const color = b > a ? 'var(--m-hot)' : b < a ? 'var(--m-blue)' : 'var(--m-ink)';
  const tip = Math.min(6, distance / 3);
  return _jsxs('svg', {
    viewBox: '0 0 300 28',
    preserveAspectRatio: 'none',
    width: '100%',
    height: '28',
    'aria-hidden': 'true',
    'data-matter-step': id,
    children: [
      _jsx('path', { d: 'M' + axis(0) + ' 0v28', fill: 'none', stroke: 'var(--m-soft)', strokeDasharray: '2 3' }),
      _jsx('path', {
        d: 'M' + start + ' 0V14H' + end + 'V28',
        fill: 'none',
        stroke: 'var(--m-dim)',
        strokeDasharray: '2 3',
        strokeWidth: '1',
      }),
      _jsx('line', {
        x1: start,
        y1: '14',
        x2: end - dir * tip,
        y2: '14',
        stroke: color,
        strokeWidth: '4',
        strokeLinecap: 'round',
      }),
      _jsx('circle', { cx: start, cy: '14', r: '3.7', fill: 'var(--m-bg)', stroke: color, strokeWidth: '2' }),
      distance > 7
        ? _jsx('path', { d: 'M' + end + ' 14l' + -dir * tip * 1.6 + ' -6v12Z', fill: color })
        : _jsx('circle', { cx: end, cy: '14', r: '2.6', fill: color }),
    ],
  });
}
function Written({ terms }: { terms: Term[] }) {
  return _jsx(_Fragment, { children: sumText(terms) });
}
export function EnergyView({ scene, zh, hidden, edit, pick }: Props) {
  const b = energy(scene);
  const [active, set] = useState<string>();
  const chosen =
    (edit && b.rows.find((r) => r.id === active)) || b.rows.find((r) => scene.focus?.includes(r.id)) || b.rows[0]!;
  const values = [0, ...b.visible.map((r) => r.after)],
    min = Math.min(...values),
    max = Math.max(...values);
  const axis = (v: number) => (max === min ? 150 : 10 + ((v - min) / (max - min)) * 280);
  const left = reductions(b, 'left'),
    right = reductions(b, 'right');
  const title = b.symbol + (b.unit ? ' · ' + b.unit : '');
  const ending = b.at === b.end;
  const show = !hidden && b.at > 0;
  const label = zh ? '第 ' + (b.rows.indexOf(chosen) + 1) + ' 步' : 'Step ' + (b.rows.indexOf(chosen) + 1);
  const change = (field: string, value: number) =>
    edit?.({ set: [{ id: chosen.id, [field]: value }], at: b.end, focus: [chosen.id] });
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        className: 'mg-head',
        children: [
          _jsx('span', {
            children: b.tracked
              ? _jsx(Name, { zh: zh, cn: '\u6536\u652F', en: 'Budget' })
              : _jsx(Name, { zh: zh, cn: '\u81EA\u7531\u80FD\u53D8\u5316', en: 'Gibbs energy' }),
          }),
          _jsx('strong', { children: title }),
        ],
      }),
      b.rows.map((r, i) => {
        const reading = signed(r.delta);
        const visible = show && i < b.visible.length;
        const muted = show && !visible;
        const selected = !hidden && (edit ? chosen.id === r.id : scene.focus?.includes(r.id));
        return _jsxs(
          'button',
          {
            type: 'button',
            'data-chalk-id': r.id,
            className: 'mg-step' + (muted ? ' later' : ''),
            'aria-pressed': !!selected,
            onClick: () => {
              set(r.id);
              pick?.(r.id);
            },
            children: [
              _jsx('span', { className: 'mg-idx', children: i + 1 }),
              _jsx('span', {
                className: 'mg-eq',
                children: hidden
                  ? _jsxs(_Fragment, {
                      children: [_jsx(Written, { terms: r.left }), ' \u2192 ', _jsx(Written, { terms: r.right })],
                    })
                  : _jsxs(_Fragment, {
                      children: [_jsx(Terms, { items: left[i]! }), ' \u2192 ', _jsx(Terms, { items: right[i]! })],
                    }),
              }),
              _jsx('span', { className: 'mg-amount', children: hidden && b.tracked ? '' : reading }),
              visible &&
                _jsxs('span', {
                  className: 'mg-trace',
                  children: [
                    _jsx(ChangeBar, { a: r.before, b: r.after, axis: axis, id: r.id }),
                    _jsxs('span', { children: [signed(r.before), ' \u2192 ', signed(r.after)] }),
                  ],
                }),
            ],
          },
          r.id,
        );
      }),
      show &&
        ending &&
        _jsxs('div', {
          className: 'mg-final',
          children: [
            _jsx('span', { children: zh ? '合计' : 'Net' }),
            _jsx('span', {
              children: b.net.left.length || b.net.right.length ? b.net.text : zh ? '各项相消' : 'All terms cancel',
            }),
            _jsx('strong', { children: signed(b.total) }),
          ],
        }),
      show &&
        ending &&
        b.net.cancelled.length > 0 &&
        _jsx('div', {
          className: 'mat-note',
          children: zh ? '划掉的项在两边数量相同。' : 'Crossed-out terms have equal counts on both sides.',
        }),
      show &&
        _jsx('div', {
          className: 'mat-note',
          children: b.tracked
            ? zh
              ? '只列收支项，不代表完整反应。'
              : 'Only tracked items are listed, not complete reactions.'
            : zh
              ? '横向长度按变化量画。同一基准下相加，不表示反应速率。'
              : 'Lengths indicate changes on a common basis, not rates.',
        }),
      edit &&
        !hidden &&
        _jsxs('div', {
          className: 'mat-editor',
          children: [
            !b.tracked &&
              _jsxs('label', {
                children: [
                  label,
                  ' ',
                  b.symbol,
                  _jsx(
                    Scalar,
                    {
                      zh: zh,
                      label: label + ' ' + b.symbol,
                      value: chosen.base,
                      min: -1e6,
                      max: 1e6,
                      precision: 6,
                      change: (n) => change('dg', n),
                    },
                    chosen.id + 'base',
                  ),
                ],
              }),
            _jsxs('label', {
              children: [
                b.tracked ? label : '',
                ' ',
                zh ? '倍率' : 'Factor',
                _jsx(
                  Scalar,
                  {
                    zh: zh,
                    label: label + (zh ? ' 倍率' : ' factor'),
                    value: chosen.factor,
                    min: -100,
                    max: 100,
                    skipZero: true,
                    change: (n) => change('factor', n),
                  },
                  chosen.id + 'k',
                ),
              ],
            }),
            _jsx('button', {
              type: 'button',
              className: 'mat-btn',
              onClick: () => change('factor', -chosen.factor),
              children: zh ? '反过来算' : 'Reverse step',
            }),
            _jsx('small', {
              children: zh
                ? '点一行改原式。负倍率会交换两边。'
                : 'Select an original step. Negative factors reverse both sides.',
            }),
          ],
        }),
    ],
  });
}
export const energyStyle = `
.dsh-grind-root .dt2-matter .mg-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;
 padding:4px 7px 9px;margin-bottom:3px;color:var(--m-dim);border-bottom:1px solid var(--m-line)}
.dsh-grind-root .dt2-matter .mg-head strong{font-weight:570;color:var(--m-ink)}
.dsh-grind-root .dt2-matter .mg-step,.dsh-grind-root .dt2-matter .mg-final{width:100%;display:grid;align-items:baseline;
 grid-template-columns:24px minmax(0,1fr) auto;gap:2px 10px;text-align:left;
 padding:10px 9px;font-size:clamp(14px,2.6cqi,18px)}
.dsh-grind-root .dt2-matter .mg-idx{font-size:13px;color:var(--m-dim);text-align:center}
.dsh-grind-root .dt2-matter .mg-step.later{color:var(--m-dim)}
.dsh-grind-root .dt2-matter .mg-step del{text-decoration-color:var(--m-hot);text-decoration-thickness:1.7px;color:var(--m-dim)}
.dsh-grind-root .dt2-matter .mg-amount{font-weight:600;max-width:10ch;text-align:right}
.dsh-grind-root .dt2-matter .mg-trace{grid-column:2/-1;display:grid;grid-template-columns:minmax(0,1fr) 28%;gap:8px;
 align-items:center;font-size:13px;text-align:right;color:var(--m-dim)}
.dsh-grind-root .dt2-matter .mg-trace svg{width:100%;max-width:100%;height:28px}
.dsh-grind-root .dt2-matter .mg-final{border-top:1px solid var(--m-line);margin-top:4px;grid-template-columns:auto minmax(0,1fr) auto}
.dsh-grind-root .dt2-matter .mg-final>span:first-child{font-size:13px;color:var(--m-dim)}
.dsh-grind-root .dt2-matter .mg-final strong{color:var(--m-blue);font-size:1.12em}
@container (width < 480px){
 .dsh-grind-root .dt2-matter .mg-step,.dsh-grind-root .dt2-matter .mg-final{padding:8px 4px;gap:3px 6px}
 .dsh-grind-root .dt2-matter .mg-step{grid-template-columns:15px minmax(0,1fr) auto}
 .dsh-grind-root .dt2-matter .mg-head .mat-en{display:none}
 .dsh-grind-root .dt2-matter .mg-trace{grid-template-columns:minmax(0,1fr) 34%;font-size:12px}
}
`;
