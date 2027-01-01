import {
  initialPatch,
  type Patch,
  remove,
  reverse,
  transfer,
  update,
} from '@/core/model/lecture/chalk/exchange-change';
import { key, maxRate, type Setup } from '@/core/model/lecture/chalk/exchange-input';
import { exact, fail, type Fraction, literal, reason, show, value } from '@/core/model/lecture/chalk/exchange-number';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useEffect, useState } from '@/views/board/native';

import type { Props } from './exchange-shared';
import { Matrix } from './exchange-table';
export const controls = `
.dsh-grind-root .dt2-exchange .ex-editor{margin-top:10px;border-top:1px solid var(--ex-hair);padding-top:9px}
.dsh-grind-root .dt2-exchange .ex-editor .ex-row{gap:6px}
.dsh-grind-root .dt2-exchange .ex-editor select{max-width:115px;background:var(--ex-paper);border-color:var(--ex-hair);height:35px}
.dsh-grind-root .dt2-exchange .ex-editor input[type=text]{width:82px;height:35px;padding-inline:6px;text-align:center;background:var(--ex-paper);border-color:var(--ex-hair)}
.dsh-grind-root .dt2-exchange .ex-editor input[type=range]{appearance:auto;accent-color:var(--ex-blue);padding:0;width:min(270px,65%);margin:0;height:34px;cursor:ew-resize;touch-action:pan-y}
.dsh-grind-root .dt2-exchange .ex-editor label{display:inline-flex;gap:4px;align-items:center;color:var(--ex-dim);font-size:13px}
.dsh-grind-root .dt2-exchange .ex-editor label input{color:var(--ex-ink)}
.dsh-grind-root .dt2-exchange .ex-editor .ex-row+.ex-row{margin-top:4px}
.dsh-grind-root .dt2-exchange .ex-tabs{margin-bottom:10px}
.dsh-grind-root .dt2-exchange .ex-tabs button{font-size:13px}
.dsh-grind-root .dt2-exchange .ex-editor b{font-weight:600}
`;
function Field({ label, actual, onAccept }: { label: string; actual: string; onAccept: (s: string) => void }) {
  const [raw, set] = useState(actual);
  useEffect(() => set(actual), [actual]);
  return _jsxs('label', {
    children: [
      label,
      _jsx('input', {
        type: 'text',
        autoComplete: 'off',
        value: raw,
        'aria-label': label,
        onChange: (e) => set(e.target.value),
        onKeyDown: (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            set(actual);
          }
          e.stopPropagation();
        },
        onBlur: () => {
          if (raw !== actual) {
            onAccept(raw.trim());
            set(actual);
          }
        },
      }),
    ],
  });
}
function Picker({
  a,
  index,
  change,
  label,
  skip,
}: {
  a: Setup;
  index: number;
  change: (n: number) => void;
  label: string;
  skip?: number;
}) {
  return _jsx('select', {
    'aria-label': label,
    value: index,
    onChange: (e) => change(Number(e.target.value)),
    children: a.states.map((s) =>
      s.index === skip ? null : _jsx('option', { value: s.index, children: s.name }, s.id),
    ),
  });
}
interface EditorProps {
  p: Props;
  warning: (s: string) => void;
}
export function Editor({ p, warning }: EditorProps) {
  const { a, zh, src, dst, selected, select, apply, choose } = p;
  const [tab, view] = useState(0),
    [peer, setPeer] = useState(1);
  const partner = peer < a.states.length && peer !== selected ? peer : selected === 0 ? 1 : 0;
  const tabs = zh ? ['转移率', '转移表', '初值和期数'] : ['Rates', 'Matrix', 'Start and steps'];
  if (a.onlySteady) tabs.pop();
  const active = tab >= tabs.length ? 0 : tab;
  const move = a.byPair.get(key(src, dst));
  const rate = a.matrix[src]![dst]!,
    max = maxRate(a, src, dst);
  const range = value(max),
    amount = a.initial?.[selected];
  const endpoint = zh ? '转移率' : 'Transfer rate';
  const submit = (f: () => Patch) => {
    try {
      apply(f());
    } catch (e) {
      warning(reason(e));
    }
  };
  const setRate = (r: Fraction) => transfer(a, src, dst, r);
  const transport = _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        className: 'ex-row',
        children: [
          _jsx(Picker, {
            a: a,
            index: src,
            label: zh ? '从哪出发' : 'Source',
            change: (v) => select(v, v === dst ? src : dst),
          }),
          _jsx('b', { children: '\u2192' }),
          _jsx(Picker, {
            a: a,
            index: dst,
            label: zh ? '转到哪儿' : 'Destination',
            change: (v) => select(v === src ? dst : src, v),
          }),
          _jsx(
            Field,
            { label: endpoint, actual: String(literal(rate)), onAccept: (s) => submit(() => setRate(exact(s))) },
            src + '-' + dst,
          ),
        ],
      }),
      _jsxs('div', {
        className: 'ex-row',
        children: [
          _jsx('input', {
            type: 'range',
            'aria-label': zh ? '拖动转移率' : 'Adjust transfer rate',
            min: 0,
            max: range,
            step: 'any',
            value: value(rate),
            'aria-valuetext': show(rate, true),
            disabled: !range,
            onChange: (e) => {
              const n = Number(e.target.value);
              const rounded = Number(n.toPrecision(6));
              submit(() => setRate(n >= range || rounded > range ? max : exact(String(rounded))));
            },
          }),
          _jsx('b', { children: show(rate, true) }),
        ],
      }),
      _jsxs('div', {
        className: 'ex-row',
        children: [
          _jsxs('span', {
            className: 'ex-label',
            children: [zh ? '这个方向最多 ' : 'Maximum share ', show(max, true)],
          }),
          move
            ? _jsxs(_Fragment, {
                children: [
                  _jsx('button', {
                    type: 'button',
                    className: 'ex-link',
                    onClick: () => submit(() => reverse(a, src, dst)),
                    children: a.byPair.has(key(dst, src))
                      ? zh
                        ? '交换正反向'
                        : 'Swap directions'
                      : zh
                        ? '反向'
                        : 'Reverse',
                  }),
                  _jsx('button', {
                    type: 'button',
                    className: 'ex-link',
                    onClick: () => submit(() => remove(a, src, dst)),
                    children: zh ? '断开' : 'Remove',
                  }),
                ],
              })
            : _jsx('span', { className: 'ex-label', children: zh ? '调大就接通。' : 'Increase the share to connect.' }),
        ],
      }),
    ],
  });
  return _jsxs('div', {
    className: 'ex-editor',
    children: [
      _jsx('div', {
        className: 'ex-row ex-tabs',
        children: tabs.map((label, i) =>
          _jsx(
            'button',
            {
              type: 'button',
              'aria-pressed': active === i,
              onClick: () => {
                view(i);
                warning('');
              },
              children: label,
            },
            i,
          ),
        ),
      }),
      active === 1 &&
        _jsx(Matrix, {
          ...p,
          select: (i, j) => {
            select(i, j);
            view(0);
          },
        }),
      active === 0 && transport,
      active === 2 &&
        amount &&
        _jsxs(_Fragment, {
          children: [
            _jsxs('div', {
              className: 'ex-row',
              children: [
                _jsx(Picker, { a: a, index: selected, change: choose, label: zh ? '改谁的初值' : 'State to edit' }),
                _jsx(
                  Field,
                  {
                    label: zh ? '初值' : 'Initial',
                    actual: String(literal(amount)),
                    onAccept: (s) => submit(() => initialPatch(a, selected, exact(s), partner)),
                  },
                  selected,
                ),
                _jsx(Field, {
                  label: zh ? '期数' : 'Periods',
                  actual: String(a.steps),
                  onAccept: (s) =>
                    submit(() => {
                      if (!/^\d+$/.test(s)) fail('期数是非负整数。Use a nonnegative integer.');
                      return update(a.runId, { steps: Number(s) });
                    }),
                }),
              ],
            }),
            a.probability &&
              _jsxs('div', {
                className: 'ex-row',
                children: [
                  _jsx('span', {
                    className: 'ex-label',
                    children: zh ? '改初值时，同时调整' : 'Adjust the difference in',
                  }),
                  _jsx(Picker, {
                    a: a,
                    index: partner,
                    change: setPeer,
                    skip: selected,
                    label: zh ? '另一处' : 'Counterpart',
                  }),
                  _jsx('span', {
                    className: 'ex-label',
                    children: zh ? '让总概率保持 1。' : 'to keep the total at 1.',
                  }),
                ],
              }),
          ],
        }),
    ],
  });
}
