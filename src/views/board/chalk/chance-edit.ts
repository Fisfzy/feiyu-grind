import {
  membership,
  prior,
  rates,
  replaceProbability,
  select,
  single,
  swap,
} from '@/core/model/lecture/chalk/chance-change';
import { literal, type Mass, numeric, pct, read } from '@/core/model/lecture/chalk/chance-mass';
import type { Operation } from '@/core/model/lecture/chalk/chance-shape';
import type { Change } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import { RuleControl } from './chance-rules';
import type { SpaceProps } from './chance-space';
type Apply = (make: () => Change[]) => void;
interface EditProps extends SpaceProps {
  save: Apply;
  index: number;
  onSelect: (i: number) => void;
}
function Question({ a, zh, save }: EditProps) {
  const ids = a.events;
  const target = a.target.id,
    other = a.given?.id;
  const operations: [Operation, string][] = [
    ['conditional', zh ? '条件概率' : 'Conditional'],
    ['event', zh ? '单个事件' : 'One event'],
    ['joint', zh ? '交集' : 'Intersection'],
    ['union', zh ? '并集' : 'Union'],
    ['independent', zh ? '检验独立性' : 'Test independence'],
  ];
  const update = (op: Operation, x: string, y?: string, neg = false, negGiven = false) =>
    save(() => [select(a, op, x, y, neg, negGiven)]);
  const options = ids.map((e) => _jsx('option', { value: e.id, children: e.name }, e.id));
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        className: 'ch-pair',
        children: [
          _jsx('b', { children: zh ? '换个问法' : 'Ask another way' }),
          _jsx('select', {
            'aria-label': zh ? '运算' : 'Operation',
            value: a.op,
            onChange: (e) =>
              update(
                e.target.value as Operation,
                target,
                other ?? ids.find((t) => t.id !== target)?.id ?? target,
                a.negate,
                a.negateGiven,
              ),
            children: operations.map(([value, label]) => _jsx('option', { value: value, children: label }, value)),
          }),
        ],
      }),
      _jsxs('div', {
        className: 'ch-choice',
        style: { marginTop: 5 },
        children: [
          _jsxs('label', {
            children: [
              _jsx('span', { className: 'ch-caption', children: zh ? '要找' : 'Target' }),
              _jsx('select', {
                value: target,
                onChange: (e) => update(a.op, e.target.value, other, false, a.negateGiven),
                children: options,
              }),
            ],
          }),
          _jsx('button', {
            type: 'button',
            'aria-label': zh ? '反过来问' : 'Reverse the question',
            className: 'ch-trigger',
            onClick: () => save(() => [swap(a)]),
            disabled: !other || a.op === 'event',
            children: zh ? '对调' : 'Swap',
          }),
          _jsxs('label', {
            children: [
              _jsx('span', {
                className: 'ch-caption',
                children:
                  a.op === 'conditional' || a.op === 'event'
                    ? zh
                      ? '已知'
                      : 'Given'
                    : zh
                      ? '另一个事件'
                      : 'Other event',
              }),
              _jsxs('select', {
                value: a.op === 'event' ? '' : other,
                onChange: (e) => {
                  const next = e.target.value;
                  update(
                    next ? (a.op === 'event' ? 'conditional' : a.op) : 'event',
                    target,
                    next || other,
                    a.negate,
                    false,
                  );
                },
                children: [_jsx('option', { value: '', children: zh ? '全部' : 'All' }), options],
              }),
            ],
          }),
        ],
      }),
      _jsxs('div', {
        className: 'ch-pair',
        style: { marginTop: 6 },
        children: [
          _jsx('button', {
            type: 'button',
            'aria-pressed': a.negate,
            onClick: () => update(a.op, target, other, !a.negate, a.negateGiven),
            children: zh ? '求补集' : 'Complement target',
          }),
          other &&
            a.op !== 'event' &&
            _jsx('button', {
              type: 'button',
              'aria-pressed': a.negateGiven,
              onClick: () => update(a.op, target, other, a.negate, !a.negateGiven),
              children:
                a.op === 'conditional' ? (zh ? '条件取反' : 'Invert condition') : zh ? '第二项取反' : 'Invert second',
            }),
        ],
      }),
    ],
  });
}
type Mode = 'count' | 'probability' | 'weight';
interface FieldProps {
  title: string;
  zh: boolean;
  mode: Mode;
  q: Mass;
  save: Apply;
  commit: (value: Mass) => Change[];
}
function Field({ title, zh, mode, q, save, commit }: FieldProps) {
  const [typing, type] = useState<string | undefined>();
  const prob = mode === 'probability';
  const carry = literal(q);
  const current = prob && !pct(q).startsWith('≈') && !pct(q).startsWith('<') ? pct(q) : String(carry);
  const display = typing ?? current;
  const apply = (s: string) => {
    type(undefined);
    save(() => commit(read(s, title, mode)));
  };
  const amount = prob ? numeric(q) * 100 : numeric(q);
  const [upper, setUpper] = useState(() => Math.min(1e12, Math.max(10, Math.ceil(amount * 2))));
  return _jsxs('div', {
    className: 'ch-revise',
    children: [
      _jsxs('div', {
        className: 'ch-pair',
        children: [
          _jsx('b', { children: title }),
          _jsxs('div', {
            className: 'ch-wrap',
            children: [
              _jsx('input', {
                type: 'text',
                'aria-label': title,
                inputMode: 'text',
                value: display,
                spellCheck: false,
                onChange: (e) => type(e.target.value),
                onKeyDown: (e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    apply(display);
                  } else if (e.key === 'Escape') type(undefined);
                },
              }),
              _jsx('button', { type: 'button', onClick: () => apply(display), children: zh ? '应用' : 'Apply' }),
            ],
          }),
        ],
      }),
      _jsxs('div', {
        className: 'ch-wrap',
        children: [
          _jsx('small', { children: '0' }),
          _jsx('input', {
            type: 'range',
            'aria-label': title + (zh ? ' 滑块' : ' slider'),
            min: 0,
            max: prob ? 100 : Math.max(upper, amount),
            step: mode === 'count' ? 1 : 'any',
            value: amount,
            'aria-valuetext': current,
            onPointerDown: (e) => {
              e.stopPropagation();
              setUpper(Math.max(upper, amount));
            },
            onChange: (e) => {
              const val = e.currentTarget.valueAsNumber;
              apply(prob ? String(Number(val.toFixed(2))) + '%' : String(Number(val.toFixed(4))));
            },
          }),
          _jsx('small', { children: prob ? '100%' : String(Math.max(upper, amount)) }),
        ],
      }),
    ],
  });
}
function Paired({ a, zh, save }: EditProps) {
  const pair = a.pair!;
  const supplied = [
    ...(pair.pa ? [{ id: pair.a.id, key: 'prob', label: 'P(' + pair.a.name + ')', q: pair.pa }] : []),
    ...(pair.pb ? [{ id: pair.b.id, key: 'prob', label: 'P(' + pair.b.name + ')', q: pair.pb }] : []),
    ...(pair.supplied
      ? [
          {
            id: pair.id,
            key: pair.kind,
            label:
              pair.kind === 'both'
                ? 'P(' + pair.a.name + ' ∩ ' + pair.b.name + ')'
                : 'P(' +
                  (pair.kind === 'aGivenB' ? pair.a.name + ' | ' + pair.b.name : pair.b.name + ' | ' + pair.a.name) +
                  ')',
            q: pair.supplied,
          },
        ]
      : []),
  ];
  const [choice, set] = useState(0);
  const current = supplied[choice] ?? supplied[0]!;
  return _jsxs('div', {
    className: 'ch-revise',
    children: [
      _jsx('select', {
        'aria-label': zh ? '选择已知量' : 'Known value',
        value: choice,
        onChange: (e) => set(Number(e.target.value)),
        children: supplied.map((item, i) => _jsx('option', { value: i, children: item.label }, item.id)),
      }),
      _jsx(
        Field,
        {
          q: current.q,
          mode: 'probability',
          zh: zh,
          save: save,
          title: current.label,
          commit: (q) => [{ id: current.id, [current.key]: literal(q) }],
        },
        current.id,
      ),
    ],
  });
}
function Balance({
  items,
  current,
  choose,
  zh,
}: {
  items: {
    id: string;
    name: string;
  }[];
  current: string;
  choose: (id: string) => void;
  zh: boolean;
}) {
  if (!items.length) return null;
  return _jsxs('div', {
    className: 'ch-wrap',
    style: { marginTop: 6 },
    children: [
      _jsx('small', { children: zh ? '由这一项补差额，合计保持 100%' : 'Adjust the following to keep 100% in total' }),
      items.length === 1
        ? _jsx('b', { children: items[0]!.name })
        : _jsx('select', {
            'aria-label': zh ? '补差额' : 'Balance with',
            value: current,
            onChange: (e) => choose(e.target.value),
            children: items.map((p) => _jsx('option', { value: p.id, children: p.name }, p.id)),
          }),
    ],
  });
}
function Branch({ a, scene, index, zh, save }: EditProps) {
  const t = a.atoms[index]!;
  const src = a.branches[t.row!]!;
  const row = scene.parts.find((p) => p.id === src.id)!;
  const remaining = scene.parts.find((p) => p.kind === 'row' && p.rest);
  const [otherRow, selectRow] = useState(''),
    [otherCol, selectCol] = useState('');
  const options = a.rows.filter(
    (r) => r.id !== src.id && (!remaining || src.id === remaining.id || remaining.id === r.id),
  );
  const chosen = options.find((r) => r.id === otherRow) ?? options.at(-1);
  const col = a.cols[t.col!]!,
    others = a.cols.filter((c) => c.id !== col.id);
  const balance = others.find((c) => c.id === otherCol) ?? others.at(-1);
  return _jsxs(_Fragment, {
    children: [
      src.units
        ? _jsx(
            Field,
            {
              title: src.name + ' · ' + col.name,
              mode: 'count',
              q: src.units[t.col!]!,
              save: save,
              zh: zh,
              commit: (v) => [single(row, 'units', v, t.col)],
            },
            t.id,
          )
        : balance &&
          _jsxs(_Fragment, {
            children: [
              _jsx(
                Field,
                {
                  title: col.name + ' | ' + src.name,
                  mode: 'probability',
                  q: src.rates[t.col!]!,
                  save: save,
                  zh: zh,
                  commit: (v) => [
                    row.hit !== undefined
                      ? single(row, 'hit', t.col === 0 ? v : { n: v.d - v.n, d: v.d })
                      : rates(
                          row,
                          t.col!,
                          v,
                          a.cols.findIndex((c) => c.id === balance.id),
                        ),
                  ],
                },
                t.id,
              ),
              _jsx(Balance, { zh: zh, items: others, current: balance.id, choose: selectCol }),
            ],
          }),
      chosen &&
        _jsxs(_Fragment, {
          children: [
            _jsx(
              Field,
              {
                title: src.name + (zh ? ' · 来源占比' : ' · Prior'),
                mode: 'probability',
                q: src.prior,
                save: save,
                zh: zh,
                commit: (v) => prior(a, scene, src.id, v, chosen.id),
              },
              src.id,
            ),
            _jsx(Balance, { zh: zh, items: options, current: chosen.id, choose: selectRow }),
          ],
        }),
    ],
  });
}
function RawData(p: EditProps) {
  const { a, save, index, scene, zh } = p;
  const [peer, setPeer] = useState('');
  const atom = a.atoms[index]!,
    part = scene.parts.find((t) => t.id === atom.part)!;
  if (a.draw) {
    const d = a.draw;
    const source = a.rows[atom.row!]!;
    return _jsxs(_Fragment, {
      children: [
        _jsxs('div', {
          className: 'ch-wrap ch-revise',
          children: [
            _jsx('span', { className: 'ch-caption', children: zh ? '第 1 次取出后' : 'After the first draw' }),
            [false, true].map((v) =>
              _jsx(
                'button',
                {
                  type: 'button',
                  'aria-pressed': d.replace === v,
                  onClick: () => save(() => [{ id: d.id, replace: v }]),
                  children: v ? (zh ? '放回' : 'Put it back') : zh ? '不放回' : 'Keep it out',
                },
                String(v),
              ),
            ),
          ],
        }),
        _jsx(
          Field,
          {
            title: source.name.replace(/^(?:第 1 次|First) · /, '') + (zh ? ' · 原有数量' : ' · Initial count'),
            mode: 'count',
            q: d.stock[atom.row!]!,
            zh: zh,
            save: save,
            commit: (q) => [{ id: source.id, stock: literal(q) }],
          },
          source.id,
        ),
      ],
    });
  }
  if (a.mode === 'tree') return _jsx(Branch, { ...p });
  if (a.mode === 'joint') {
    const others = a.atoms.filter((t) => t.id !== atom.id);
    const item = others.find((t) => t.id === peer) ?? others.at(-1);
    if (!item) return null;
    return _jsxs(_Fragment, {
      children: [
        _jsx(
          Field,
          {
            title: atom.name,
            q: atom.mass,
            mode: 'probability',
            zh: zh,
            save: save,
            commit: (q) => replaceProbability(scene, a, atom.id, q, item.id),
          },
          atom.id,
        ),
        _jsx(Balance, { zh: zh, items: others, current: item.id, choose: setPeer }),
      ],
    });
  }
  if (a.mode !== 'count' && a.mode !== 'weight') return null;
  const key = a.rows.length ? 'counts' : a.mode;
  return _jsx(
    Field,
    {
      title: atom.name + (a.mode === 'count' ? (zh ? ' · 频数' : ' · Count') : zh ? ' · 权重' : ' · Weight'),
      q: atom.mass,
      mode: a.mode,
      zh: zh,
      save: save,
      commit: (q) => [single(part, key, q, atom.col)],
    },
    atom.id,
  );
}
function Cells(p: EditProps) {
  const { a, index, zh, onSelect, save } = p;
  const events = a.events.filter(
    (e) => !a.rows.length && e.kind === 'event' && p.scene.parts.some((t) => t.id === e.id && t.members),
  );
  if (a.mode === 'uniform' && !events.length) return null;
  const atom = a.atoms[index]!;
  return _jsxs('div', {
    className: 'ch-revise',
    children: [
      _jsxs('div', {
        className: 'ch-wrap',
        children: [
          _jsx('span', { className: 'ch-caption', children: zh ? '点图中一格，或选择' : 'Select a cell or choose' }),
          _jsx('select', {
            value: index,
            'aria-label': zh ? '选中一格' : 'Select a cell',
            onChange: (e) => onSelect(Number(e.target.value)),
            children: a.atoms.map((t, i) => _jsx('option', { value: i, children: t.name }, t.id)),
          }),
        ],
      }),
      _jsx(RawData, { ...p }),
      !!events.length &&
        _jsxs('div', {
          className: 'ch-revise',
          children: [
            _jsxs('small', { children: [atom.name, zh ? ' 属于哪些事件？' : ' belongs to which events?'] }),
            _jsx('div', {
              className: 'ch-wrap',
              children: events.map((e) =>
                _jsxs(
                  'button',
                  {
                    type: 'button',
                    'aria-pressed': e.mask[index],
                    onClick: () => save(() => [membership(a, e.id, index)]),
                    children: [e.mask[index] ? '✓ ' : '', e.name],
                  },
                  e.id,
                ),
              ),
            }),
          ],
        }),
    ],
  });
}
export function Edit(p: EditProps) {
  return _jsxs('div', {
    className: 'ch-edit',
    children: [
      _jsx(Question, { ...p }),
      p.scene.parts
        .filter((r) => r.axis && [p.a.target.id, p.a.given?.id].includes(r.id))
        .map((r) => _jsx(RuleControl, { part: r, ...p }, r.id)),
      p.a.pair ? _jsx(Paired, { ...p }) : _jsx(Cells, { ...p }),
    ],
  });
}
