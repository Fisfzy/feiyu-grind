import { action } from '@/core/model/lecture/chalk/algebra-edit';
import { calculation, equationText, pair, r, variable } from '@/core/model/lecture/chalk/algebra-format';
import { eq, nonzero, pretty, type Q } from '@/core/model/lecture/chalk/algebra-q';
import { contradiction, type Step } from '@/core/model/lecture/chalk/algebra-rows';
import { column } from '@/core/model/lecture/chalk/algebra-teach';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { type PointerEvent, useRef, useState } from '@/views/board/native';

import { type Board, Formula, NumberText, RowName, selectLabel } from './algebra-parts';
function Grip({ i, cfg, over }: { i: number; cfg: Board; over: (i: number | undefined) => void }) {
  const { l, edit, hidden, select, zh, send } = cfg,
    drag = useRef<{
      id: number;
      to: number;
    }>();
  const t = pair(zh);
  if (hidden || !edit || l.rows.length < 2) return _jsx(RowName, { i: i });
  function move(e: PointerEvent<HTMLButtonElement>) {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    const rows = e.currentTarget.closest('tbody')?.querySelectorAll('tr');
    if (!rows) return;
    const j = [...rows].findIndex((row) => {
      const b = row.getBoundingClientRect();
      return e.clientY >= b.top && e.clientY <= b.bottom;
    });
    const to = j < 0 ? i : j;
    drag.current.to = to;
    over(to === i ? undefined : to);
  }
  const swap = (to: number) => send(() => action(l, 'swap', i, to, 0));
  return _jsxs('button', {
    type: 'button',
    className: 'ga-grip',
    'aria-label': t('拖动换行 ', 'Drag to swap ') + r(i),
    onPointerDown: (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      drag.current = { id: e.pointerId, to: i };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: move,
    onPointerUp: (e) => {
      if (!drag.current || drag.current.id !== e.pointerId) return;
      move(e);
      const { to } = drag.current;
      drag.current = undefined;
      over(undefined);
      if (to !== i) swap(to);
    },
    onLostPointerCapture: () => {
      drag.current = undefined;
      over(undefined);
    },
    onClick: (e) => {
      if (!e.detail) select(i, cfg.selection?.col ?? 0);
    },
    onKeyDown: (e) => {
      if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      const j = i + (e.key === 'ArrowUp' ? -1 : 1);
      if (j >= 0 && j < l.rows.length) swap(j);
    },
    children: [
      _jsx('svg', {
        viewBox: '0 0 10 18',
        width: 9,
        height: 17,
        'aria-hidden': 'true',
        children: [4, 9, 14].map((y) =>
          _jsxs(
            'g',
            {
              fill: 'currentColor',
              children: [_jsx('circle', { cx: '3', cy: y, r: '1.25' }), _jsx('circle', { cx: '7', cy: y, r: '1.25' })],
            },
            y,
          ),
        ),
      }),
      _jsx(RowName, { i: i }),
    ],
  });
}
function Eq({ cfg, row }: { cfg: Board; row: Q[] }) {
  return _jsx('span', {
    className: 'ga-equation',
    'aria-label': equationText(row, cfg.l.names),
    children: _jsx(Formula, { s: equationText(row, cfg.l.names, true) }),
  });
}
function Evidence({
  cfg,
  compact,
  row,
  step,
  old,
}: {
  cfg: Board;
  compact: boolean;
  row: number;
  step: Step | undefined;
  old: boolean;
}) {
  const { l, zh, hidden } = cfg,
    t = pair(zh);
  if (!l.system || !compact || (l.finished && !hidden && !cfg.selection)) return null;
  const prior = step && old && step.before[row],
    current = (hidden ? (step?.before ?? l.original) : l.now)[row]!;
  return _jsxs('div', {
    className: 'ga-eq-stack',
    children: [
      !hidden &&
        prior &&
        _jsxs('div', {
          className: 'ga-before',
          children: [
            _jsx('span', { children: t('上一步', 'Before') }),
            _jsx(RowName, { i: row }),
            _jsx(Eq, { cfg: cfg, row: prior }),
          ],
        }),
      _jsxs('div', {
        children: [
          !hidden && prior && _jsx('span', { children: t('现在', 'Now') }),
          _jsx(RowName, { i: row }),
          _jsx(Eq, { cfg: cfg, row: current }),
        ],
      }),
    ],
  });
}
function Maths({ cfg, step }: { cfg: Board; step: Step }) {
  const { l, selection, zh } = cfg,
    t = pair(zh),
    { op } = step;
  const col = selection?.col ?? op.col;
  const cols = l.system && col !== l.n ? [col, l.n] : [col];
  return _jsx('div', {
    className: 'ga-maths',
    'data-chalk-id': l.rows[op.row]!.id,
    children: cols.map((j) =>
      _jsxs(
        'div',
        {
          className: 'ga-fit',
          children: [
            _jsx('span', {
              children:
                j === l.n
                  ? t('常数', 'RHS')
                  : l.system
                    ? t(column(l, j, zh) + ' 列', column(l, j, zh) + ' term')
                    : column(l, j, zh),
            }),
            _jsx(Formula, { s: calculation(step, j, true) }),
          ],
        },
        j,
      ),
    ),
  });
}
function stateClass(cfg: Board, v: Q, i: number, j: number, step: Step | undefined) {
  const { l, selection, hidden } = cfg,
    op = step?.op;
  const selected = selection?.row === i && selection.col === j;
  const classes = [selected ? 'ga-selection' : ''];
  if (hidden) {
    if (l.prediction?.row === i && l.prediction?.col === j) classes.push('ga-question');
    return classes.join(' ');
  }
  if (l.finished && l.solution) {
    if (l.solution.pivots[i] === j) classes.push('ga-pivot');
    if (l.solution.inconsistent === i && j === l.n) classes.push('ga-fail');
    return classes.join(' ');
  }
  if (step && op) {
    if (!eq(step.before[i]![j]!, v)) classes.push('ga-changed');
    if (i === op.from && j === op.col && op.kind === 'add' && nonzero(v)) classes.push('ga-pivot');
    if (i === op.row && j === op.col) classes.push('ga-answer');
    if (i === op.row && j === l.n && j !== op.col) classes.push('ga-rhs');
    if (op.kind === 'swap' && i === op.from && j === op.col) classes.push('ga-answer');
  }
  return classes.join(' ');
}
export function MatrixBoard(cfg: Board) {
  const { l, zh, hidden, selection, narrow } = cfg,
    t = pair(zh);
  const [over, indicate] = useState<number>();
  const step = hidden ? l.prediction?.step : l.step;
  const rows = hidden ? (step?.before ?? l.original) : l.now;
  const op = step?.op;
  const old = op ? (op.kind === 'swap' ? [op.row, op.from] : [op.row]) : [];
  const focus =
    selection?.row ??
    op?.row ??
    l.scene.focus?.map((id) => l.rows.findIndex((a) => a.id === id)).find((i) => i >= 0) ??
    0;
  const compact = narrow || l.n > 4 || (l.system && rows.some((row) => equationText(row, l.names).length > 27));
  const side = l.system && !compact;
  const labels = [...l.names, ...(l.system ? [t('常数', 'RHS')] : [])];
  const before = !hidden && (!compact || !l.system) ? step : undefined;
  return _jsxs(_Fragment, {
    children: [
      _jsx('div', {
        className: 'ga-overflow',
        children: _jsxs('table', {
          className: 'ga-table' + (l.n > 4 ? ' ga-dense' : ''),
          'aria-label': l.system
            ? t('等式与增广矩阵', 'Equations and augmented matrix')
            : t('系数矩阵', 'Coefficient matrix'),
          children: [
            _jsx('thead', {
              children: _jsxs('tr', {
                children: [
                  _jsx('th', {}),
                  side && _jsx('th', { className: 'ga-eq-head', children: t('等式', 'Equations') }),
                  labels.map((name, j) =>
                    _jsx(
                      'th',
                      {
                        scope: 'col',
                        className:
                          !hidden && l.finished && l.solution?.kind === 'infinite' && l.solution.free.includes(j)
                            ? 'ga-free'
                            : '',
                        children: j === l.n ? name : _jsx(Formula, { s: variable(name, true) }),
                      },
                      j,
                    ),
                  ),
                ],
              }),
            }),
            _jsx('tbody', {
              children: rows.map((row, i) => {
                const title = l.rows[i]!.id;
                const target = !hidden && old.includes(i);
                const status = hidden
                  ? ''
                  : contradiction(row, l.n)
                    ? 'ga-negative'
                    : target
                      ? 'ga-target'
                      : op?.from === i
                        ? 'ga-source'
                        : focus === i && selection
                          ? 'ga-active'
                          : '';
                return _jsxs(
                  'tr',
                  {
                    'data-chalk-id': title,
                    'data-ga-row': i,
                    className: status + (over === i ? ' ga-over' : ''),
                    children: [
                      _jsx('th', { scope: 'row', children: _jsx(Grip, { i: i, cfg: cfg, over: indicate }) }),
                      side && _jsx('td', { className: 'ga-eq', children: _jsx(Eq, { cfg: cfg, row: row }) }),
                      row.map((v, j) => {
                        const cls =
                          (j === 0 ? ' ga-left' : '') +
                          (j === row.length - 1 ? ' ga-right' : '') +
                          (j === l.n ? ' ga-divider' : '');
                        return _jsx(
                          'td',
                          {
                            className: 'ga-n' + cls,
                            children: _jsx(
                              'button',
                              {
                                type: 'button',
                                className: stateClass(cfg, v, i, j, step),
                                'aria-label': selectLabel(l, i, j, zh) + ' · ' + pretty(v),
                                'aria-pressed': selection?.row === i && selection.col === j,
                                onClick: () => cfg.select(i, j),
                                children: _jsx(NumberText, { v: v }),
                              },
                              l.at,
                            ),
                          },
                          j,
                        );
                      }),
                    ],
                  },
                  title,
                );
              }),
            }),
            before &&
              _jsx('tfoot', {
                children: old.map((i) =>
                  _jsxs(
                    'tr',
                    {
                      'data-chalk-id': l.rows[i]!.id,
                      children: [
                        _jsxs('th', {
                          scope: 'row',
                          children: [_jsx('span', { children: t('上一步', 'Before') }), _jsx(RowName, { i: i })],
                        }),
                        side &&
                          _jsx('td', { className: 'ga-eq', children: _jsx(Eq, { cfg: cfg, row: before.before[i]! }) }),
                        before.before[i]!.map((v, j) =>
                          _jsx(
                            'td',
                            { className: j === l.n ? 'ga-divider' : '', children: _jsx(NumberText, { v: v }) },
                            j,
                          ),
                        ),
                      ],
                    },
                    i,
                  ),
                ),
              }),
          ],
        }),
      }),
      _jsx(Evidence, { cfg: cfg, compact: compact, row: focus, step: step, old: old.includes(focus) }),
      !hidden && step && _jsx(Maths, { cfg: cfg, step: step }),
    ],
  });
}
