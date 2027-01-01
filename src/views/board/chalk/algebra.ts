import { type Patch, preview } from '@/core/model/lecture/chalk/algebra-edit';
import { pair } from '@/core/model/lecture/chalk/algebra-format';
import { lesson } from '@/core/model/lecture/chalk/algebra-solve';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useMemo, useState } from '@/views/board/native';

import { Controls } from './algebra-controls';
import { MatrixBoard } from './algebra-grid';
import { type Board, Heading, type Selection } from './algebra-parts';
import { Result } from './algebra-result';
import { style } from './algebra-style';
function Surface(
  props: ChalkViewProps & {
    l: Board['l'];
  },
) {
  const { l, edit, hidden, zh, scene, narrow, pick } = props,
    t = pair(zh);
  const [selection, choose] = useState<Selection>();
  const [problem, alert] = useState('');
  function send(make: () => Patch) {
    if (!edit || hidden) return;
    try {
      const p = make();
      lesson(preview(scene, p));
      alert('');
      choose(undefined);
      edit(p);
    } catch (e) {
      alert(e instanceof Error ? e.message : t('请检查行号和倍数。', 'Check the row numbers and factor.'));
    }
  }
  const select = (row: number, col: number) => {
    if (!hidden) choose({ row, col });
    pick?.(l.rows[row]!.id);
  };
  const cfg: Board = { ...props, selection, select, send };
  return _jsxs('div', {
    className: 'ga-board' + (narrow ? ' ga-narrow' : ''),
    children: [
      _jsx('style', { children: style }),
      _jsx(Heading, { ...cfg }),
      _jsx(MatrixBoard, { ...cfg }),
      !hidden && _jsx(Result, { ...cfg }),
      !hidden && edit && _jsx(Controls, { ...cfg }),
      !hidden && edit && problem && _jsx('div', { className: 'ga-issue', role: 'alert', children: problem }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  const l = useMemo(() => lesson(props.scene), [props.scene]);
  const key = [props.scene.id, l.at, l.rows.length, l.n, Number(l.system), Number(props.hidden)].join('-');
  return _jsx(Surface, { l: l, ...props }, key);
}
