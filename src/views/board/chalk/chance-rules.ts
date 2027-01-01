import {
  type Axis,
  axisTitle,
  comparison,
  parseRule,
  quantitative,
  type Test,
} from '@/core/model/lecture/chalk/chance-rule';
import type { Change, Part } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';

import type { SpaceProps } from './chance-space';
interface TestProps extends SpaceProps {
  part: Part;
  save: (make: () => Change[]) => void;
}
export function RuleControl({ a, part, zh, save }: TestProps) {
  const { axis, test, cut } = parseRule(part);
  const coin = !!part.coin;
  const axes: Axis[] = a.rows.length
    ? coin
      ? ['either', 'both', 'one', 'first', 'second', 'pair']
      : ['either', 'both', 'one', 'first', 'second', 'sum', 'pair']
    : ['single'];
  const tests: Test[] =
    axis === 'pair' ? ['same', 'different'] : coin ? ['eq'] : ['eq', 'ge', 'gt', 'le', 'lt', 'even', 'odd', 'prime'];
  const title = part.id === a.given?.id ? (zh ? '条件' : 'Condition') : zh ? '要找' : 'Target';
  const name = a.events.find((e) => e.id === part.id)!.name;
  const limit = (a.rows.length || a.atoms.length) * (axis === 'sum' ? 2 : 1);
  const update = (patch: Omit<Change, 'id'>) => save(() => [{ ...patch, id: part.id }]);
  const axisChanged = (v: Axis) => {
    const t = v === 'pair' ? 'same' : axis === 'pair' ? 'eq' : test;
    update({ axis: v, test: t, ...(t === 'eq' && coin ? { cut: cut === 2 ? 2 : 1 } : {}) });
  };
  return _jsxs('div', {
    className: 'ch-revise',
    children: [
      _jsxs('div', {
        className: 'ch-pair',
        children: [
          _jsxs('b', { children: [title, ' \u00B7 ', name] }),
          _jsxs('div', {
            className: 'ch-wrap',
            children: [
              axes.length > 1 &&
                _jsx('select', {
                  'aria-label': title + (zh ? '的范围' : ' scope'),
                  value: axis,
                  onChange: (e) => axisChanged(e.target.value as Axis),
                  children: axes.map((k) => _jsx('option', { value: k, children: axisTitle(k, zh) }, k)),
                }),
              tests.length > 1 &&
                _jsx('select', {
                  'aria-label': title + (zh ? '的比较' : ' comparison'),
                  value: test,
                  onChange: (e) => update({ test: e.target.value }),
                  children: tests.map((k) => _jsx('option', { value: k, children: comparison(k, zh) }, k)),
                }),
              coin &&
                axis !== 'pair' &&
                _jsxs('select', {
                  'aria-label': title + (zh ? '朝上面' : ' face'),
                  value: cut,
                  onChange: (e) => update({ cut: Number(e.target.value) }),
                  children: [
                    _jsx('option', { value: 1, children: zh ? '正面' : 'Heads' }),
                    _jsx('option', { value: 2, children: zh ? '反面' : 'Tails' }),
                  ],
                }),
            ],
          }),
        ],
      }),
      !coin &&
        quantitative(test) &&
        _jsxs('div', {
          className: 'ch-wrap',
          children: [
            _jsx('small', { children: '0' }),
            _jsx('input', {
              type: 'range',
              min: 0,
              max: Math.max(limit + 1, cut),
              step: 1,
              value: cut,
              'aria-label': title + (zh ? '点数' : ' value'),
              onPointerDown: (e) => e.stopPropagation(),
              onChange: (e) => update({ cut: e.currentTarget.valueAsNumber }),
            }),
            _jsx('small', { children: Math.max(limit + 1, cut) }),
          ],
        }),
    ],
  });
}
