import type { Patch } from '@/core/model/lecture/chalk/algebra-edit';
import { opText, pair, r, val } from '@/core/model/lecture/chalk/algebra-format';
import { nonzero, pretty, type Q } from '@/core/model/lecture/chalk/algebra-q';
import type { Lesson } from '@/core/model/lecture/chalk/algebra-solve';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { mathRef } from '@/views/board/components';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { memo } from '@/views/board/native';
export interface Selection {
  row: number;
  col: number;
}
export interface Board extends ChalkViewProps {
  l: Lesson;
  selection: Selection | undefined;
  select: (i: number, j: number) => void;
  send: (patch: () => Patch) => void;
}
/** Only internal renderers produce formulae. Names are single validated
 * letters with numeric subscripts. The original input never becomes TeX. */
export const Formula = memo(function Formula({ s }: { s: string }) {
  return _jsx('span', { className: 'ga-tex', ref: mathRef(s) });
});
export function NumberText({ v }: { v: Q }) {
  return v.d === 1n
    ? _jsx(_Fragment, { children: pretty(v) })
    : _jsx(Formula, { s: val(v, true).replace('frac', 'dfrac') });
}
export function RowName({ i }: { i: number }) {
  return _jsxs('span', { className: 'ga-row-name', children: ['R', _jsx('sub', { children: i + 1 })] });
}
export function Heading({ l, zh, hidden, asked, pick }: Board) {
  const t = pair(zh),
    quiz = hidden ? l.prediction : undefined;
  const step = hidden ? quiz?.step : l.step;
  if (!hidden && l.finished && l.solution) {
    const label =
      l.solution.kind === 'rank'
        ? t('数主元', 'Count the pivots')
        : l.solution.kind === 'unique'
          ? t('唯一解', 'One solution')
          : l.solution.kind === 'infinite'
            ? t('无穷多解', 'Infinitely many solutions')
            : t('无解', 'No solution');
    return _jsxs('div', {
      className: 'ga-heading',
      children: [
        _jsx('span', { className: l.solution.kind === 'none' ? 'ga-issue' : '', children: label }),
        _jsxs('span', {
          className: 'ga-run',
          children: [
            _jsx(Formula, { s: `\\operatorname{rank}(A) = ${l.solution.rank}` }),
            l.solution.kind === 'none' && _jsx(Formula, { s: `\\operatorname{rank}([A|b]) = ${l.solution.augmented}` }),
          ],
        }),
      ],
    });
  }
  if (!step)
    return _jsxs('div', {
      className: 'ga-heading',
      children: [
        _jsx('span', { children: l.system ? t('增广矩阵', 'Augmented matrix') : t('原矩阵', 'Original matrix') }),
        _jsx('span', {
          className: 'ga-soft',
          children: l.system ? t('竖线右边是常数', 'Constants are on the right') : `${l.rows.length} × ${l.n}`,
        }),
      ],
    });
  const { op } = step,
    id = op.id ?? l.rows[op.row]!.id;
  const cleared = nonzero(step.before[op.row]![op.col]!) && !nonzero(step.after[op.row]![op.col]!);
  const label = asked
    ? ''
    : hidden
      ? t('先试一下', 'Predict')
      : op.kind === 'swap'
        ? t('交换两行', 'Swap rows')
        : op.kind === 'scale'
          ? t('整行数乘', 'Scale the row')
          : op.phase === 'back' && l.system
            ? t('回代', 'Back substitution')
            : cleared && op.col < l.n
              ? l.system
                ? t('消去 ', 'Clear ') + l.names[op.col]
                : t(`R${op.row + 1} 第 ${op.col + 1} 项归零`, `Clear R${op.row + 1}, col ${op.col + 1}`)
              : t('行相加', 'Add a multiple');
  return _jsxs('div', {
    className: 'ga-heading',
    children: [
      _jsx('span', {
        'data-chalk-id': id,
        onClick: () => pick?.(id),
        className: 'ga-run ga-op',
        'aria-label': opText(op),
        children: _jsx(Formula, { s: opText(op, true) }),
      }),
      _jsx('span', { className: 'ga-soft', children: label }),
    ],
  });
}
export const selectLabel = (l: Lesson, i: number, j: number, zh: boolean) =>
  r(i) +
  ' · ' +
  (j === l.n
    ? pair(zh)('右侧常数', 'Right-hand side')
    : l.system
      ? l.names[j]
      : pair(zh)(`第 ${j + 1} 列`, `Column ${j + 1}`));
