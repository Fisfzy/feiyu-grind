import { attempt } from '@/core/model/lecture/chalk/algebra-edit';
import { pair, resultText, substitution, val, variable } from '@/core/model/lecture/chalk/algebra-format';
import { approx, num, pretty, zero } from '@/core/model/lecture/chalk/algebra-q';
import { instantiate, testValues } from '@/core/model/lecture/chalk/algebra-solve';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import { type Board, Formula, RowName } from './algebra-parts';
function Values(cfg: Board) {
  const { l, zh, send, edit } = cfg,
    t = pair(zh),
    s = l.solution!;
  if (!edit || !s.free.length || s.kind !== 'infinite') return null;
  return _jsxs('div', {
    className: 'ga-params',
    children: [
      _jsx('span', {
        children: t('自由变量可取任意实数，拖一组数试试。', 'Free variables can take any real value. Try a sample.'),
      }),
      s.free.map((j, index) => {
        const value = l.values?.[j] ?? zero,
          v = approx(value);
        return _jsxs(
          'label',
          {
            children: [
              _jsx('span', { children: _jsx(Formula, { s: variable(l.names[j]!, true) + ' = ' + val(value, true) }) }),
              _jsx('input', {
                'aria-label': t('自由变量 ', 'Free variable ') + l.names[j],
                type: 'range',
                min: Math.min(-5, v),
                max: Math.max(5, v),
                step: 0.5,
                value: v,
                'aria-valuetext': pretty(value),
                onChange: (e) => {
                  const k = num(e.currentTarget.value);
                  const vals = s.free.map((j, i) => (i === index ? k : (l.values?.[j] ?? zero)));
                  send(() => attempt(l, instantiate(s, vals)));
                },
              }),
            ],
          },
          j,
        );
      }),
      l.values &&
        _jsx('div', {
          className: 'ga-run',
          children: l.names.map((name, i) =>
            _jsx(Formula, { s: variable(name, true) + ' = ' + val(l.values![i]!, true) }, name),
          ),
        }),
    ],
  });
}
function Verdict(cfg: Board) {
  const { l, zh } = cfg,
    t = pair(zh),
    s = l.solution!;
  if (s.kind === 'none') {
    const i = s.inconsistent;
    return _jsxs('div', {
      className: 'ga-finish ga-issue',
      'data-chalk-id': l.rows[i]!.id,
      children: [
        _jsx(RowName, { i: i }),
        _jsx(Formula, { s: '0\\;\\ne\\;' + val(l.now[i]![l.n]!, true) }),
        _jsx('span', { children: t('左右矛盾', 'Contradiction') }),
      ],
    });
  }
  if (s.kind === 'rank')
    return _jsxs('div', {
      className: 'ga-finish',
      children: [
        s.rank > 0 ? t('主元所在列', 'Pivot columns') : t('没有主元', 'No pivots'),
        s.pivots.map((j, i) =>
          _jsx('span', { 'data-chalk-id': l.rows[i]!.id, className: 'ga-key', children: l.names[j] }, j),
        ),
      ],
    });
  if (
    s.kind === 'unique' &&
    !cfg.narrow &&
    l.n <= 4 &&
    l.mode !== 'echelon' &&
    l.now.every((row) => row.reduce((n, v) => n + pretty(v).length, 0) < 20)
  )
    return null;
  return _jsxs(_Fragment, {
    children: [
      _jsxs('div', {
        className: 'ga-finish',
        children: [
          s.pivots.map((j, i) =>
            _jsx(
              'span',
              {
                'data-chalk-id': l.rows[i]!.id,
                className: 'ga-fit',
                children: _jsx(Formula, { s: resultText(l, j, true) }),
              },
              j,
            ),
          ),
          s.free.length > 0 &&
            _jsxs('span', {
              className: 'ga-param-label',
              children: [
                _jsx(Formula, { s: s.free.map((j) => variable(l.names[j]!, true)).join(',\\;') }),
                t(' 自由取值', ' free'),
              ],
            }),
        ],
      }),
      _jsx(Values, { ...cfg }),
    ],
  });
}
export function Result(cfg: Board) {
  const { l, zh, hidden, edit } = cfg,
    t = pair(zh);
  if (hidden) return null;
  const showSolution = l.finished && !!l.solution;
  const solved = showSolution && l.solution?.kind === 'unique';
  const values = l.values ?? (solved ? l.solution!.origin : undefined);
  const checks = l.trialCheck ?? (values ? testValues(l, values) : undefined);
  if (!showSolution && !checks) return null;
  return _jsxs(_Fragment, {
    children: [
      showSolution && _jsx(Verdict, { ...cfg }),
      checks &&
        values &&
        _jsxs('div', {
          className: 'ga-verify',
          'data-chalk-id': l.trial?.id ?? l.rows[0]!.id,
          children: [
            _jsxs('div', {
              className: 'ga-soft',
              children: [
                t('代回原式', 'Check against the original equations'),
                l.trial &&
                  (!showSolution || l.solution?.kind !== 'infinite' || !edit) &&
                  _jsx('span', {
                    className: 'ga-run',
                    children: _jsx(Formula, { s: '(' + values.map((v) => val(v, true)).join(',') + ')' }),
                  }),
              ],
            }),
            checks.map((c, i) => {
              const lhs = substitution(l.original[i]!, values, true),
                left = val(c.lhs, true),
                right = val(c.rhs, true);
              const expression = (lhs === left && !c.ok ? '' : lhs + ' = ') + left + (c.ok ? '' : '\\;\\ne ' + right);
              return _jsxs(
                'div',
                {
                  'data-chalk-id': l.rows[i]!.id,
                  className: 'ga-check' + (c.ok ? '' : ' ga-issue'),
                  children: [
                    _jsx(RowName, { i: i }),
                    _jsx('span', { className: 'ga-fit', children: _jsx(Formula, { s: expression }) }),
                    c.ok && _jsx('span', { className: 'ga-good', children: t('相等', 'Equal') }),
                    !c.ok && _jsx('span', { children: t('不等', 'Unequal') }),
                  ],
                },
                i,
              );
            }),
          ],
        }),
    ],
  });
}
