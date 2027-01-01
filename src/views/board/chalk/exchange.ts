import { type Patch, revise } from '@/core/model/lecture/chalk/exchange-change';
import { key } from '@/core/model/lecture/chalk/exchange-input';
import { compute, frame, type Schedule } from '@/core/model/lecture/chalk/exchange-model';
import { reason } from '@/core/model/lecture/chalk/exchange-number';
import { distributionNote, equilibriumValue } from '@/core/model/lecture/chalk/exchange-report';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useMemo, useState } from '@/views/board/native';

import { controls, Editor } from './exchange-edit';
import { Ribbon } from './exchange-ribbon';
import { color, type Props, theme, useWidth } from './exchange-shared';
import { Matrix, Prediction } from './exchange-table';
import { Trend } from './exchange-trend';
function Board({ input, a }: { input: ChalkViewProps; a: Schedule }) {
  const { scene, zh, hidden, narrow, pick } = input;
  const { host, width } = useWidth(narrow);
  const edit = hidden ? undefined : input.edit;
  const [matrix, toggle] = useState(false),
    [warning, warn] = useState('');
  const [family, setFamily] = useState(0);
  const [mark, selectLocal] = useState<{
    left: string;
    right: string;
    active: string;
  }>();
  const group = family < a.result.groups.length ? family : 0;
  const f = frame(a, hidden ? 0 : scene.at, group);
  const manual = mark ? a.states.find((s) => s.id === mark.active) : undefined;
  const byFocus = a.moves.find((e) => scene.focus?.includes(e.id));
  const wanted = manual?.index ?? a.states.find((s) => scene.focus?.includes(s.id))?.index ?? a.target;
  const match =
    byFocus ??
    a.moves.find((e) => e.from === wanted && e.rate.n > 0n && f.src[e.from]!.n > 0n) ??
    a.moves.find((e) => e.to === wanted && e.rate.n > 0n && f.src[e.from]!.n > 0n) ??
    a.moves.find((e) => e.from === wanted) ??
    a.moves.find((e) => e.to === wanted) ??
    a.moves[0];
  const src = a.states.find((s) => s.id === mark?.left)?.index ?? match?.from ?? wanted;
  const other = a.states.find((s) => s.id === mark?.right)?.index ?? match?.to;
  const dst = other !== undefined && other !== src ? other : src === 0 ? 1 : 0;
  const set = (i: number, j: number, k: number) => {
    selectLocal({ left: a.states[i]!.id, right: a.states[j]!.id, active: a.states[k]!.id });
    warn('');
  };
  const select = (i: number, j: number) => {
    if (hidden) return;
    set(i, j, j);
    pick?.(a.byPair.get(key(i, j))?.id ?? a.states[i]!.id);
  };
  const choose = (i: number) => {
    if (hidden) return;
    const edge = a.moves.find((e) => e.from === i && e.rate.n > 0n);
    set(i, edge?.to ?? (i === 0 ? 1 : 0), i);
    pick?.(a.states[i]!.id);
  };
  function apply(patch: Patch) {
    if (!edit) return;
    try {
      if (patch.at !== undefined) {
        edit(patch);
        return;
      }
      const { next } = revise(scene, patch);
      const changed = compute(next);
      const end = changed.end;
      const at = f.at === 0 || f.at === a.end || f.at > end ? end : f.at;
      warn('');
      edit({ ...patch, at });
    } catch (err) {
      warn(reason(err));
    }
  }
  const p: Props = { ...input, edit, a, f, width, selected: wanted, src, dst, select, choose, apply };
  const inputs = hidden || f.phase === 'inputs';
  const table = inputs || (!edit && matrix);
  return _jsxs('div', {
    ref: host,
    className: 'dt2-exchange',
    children: [
      _jsx('style', { children: theme + (edit ? controls : '') }),
      !inputs &&
        a.onlySteady &&
        a.result.groups.length > 1 &&
        _jsx('div', {
          className: 'ex-row',
          children: a.result.groups.map((_, i) =>
            _jsx(
              'button',
              {
                type: 'button',
                className: 'ex-variant',
                onClick: () => setFamily(i),
                'aria-pressed': i === group,
                children: (zh ? '平稳解 ' : 'Solution ') + (i + 1),
              },
              i,
            ),
          ),
        }),
      table ? _jsx(Matrix, { ...p }) : _jsx(Ribbon, { ...p }),
      !inputs &&
        a.onlySteady &&
        _jsx('div', {
          className: 'ex-row',
          children: a.states.map(({ id, index: i }) =>
            _jsx('span', { style: { color: color(i) }, children: equilibriumValue(a, f.src[i]!, i) }, id),
          ),
        }),
      !hidden && !a.onlySteady && (edit || (!table && f.shown > 0 && a.steps >= 2)) && _jsx(Trend, { ...p }),
      _jsx(Prediction, { ...p }),
      _jsxs('div', {
        className: 'ex-foot',
        children: [
          !edit &&
            !inputs &&
            _jsx('button', {
              type: 'button',
              className: 'ex-link',
              onClick: () => toggle(!matrix),
              children: matrix ? (zh ? '看转移量' : 'Transfers') : zh ? '看转移表' : 'Matrix',
            }),
          !hidden && _jsx('span', { className: 'ex-label', children: distributionNote(a, zh) }),
        ],
      }),
      edit && _jsx(Editor, { p: p, warning: warn }),
      edit && warning && _jsx('div', { role: 'status', className: 'ex-error', children: warning }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  const result = useMemo(() => {
    try {
      return compute(props.scene);
    } catch (err) {
      return reason(err);
    }
  }, [props.scene.parts]);
  if (
    typeof result === 'string' ||
    (props.scene.at !== undefined &&
      (props.scene.at < 0 || props.scene.at > result.end || !Number.isInteger(props.scene.at)))
  )
    return _jsx('div', {
      role: 'status',
      children:
        typeof result === 'string' && !props.hidden
          ? result
          : props.zh
            ? '请核对条件和期数。'
            : 'Check the transfers and step.',
    });
  const key = props.scene.id + (props.edit ? '-edit' : '-' + props.scene.at);
  return _jsx(Board, { input: props, a: result }, key);
}
