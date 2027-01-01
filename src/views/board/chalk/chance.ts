import { patchScene } from '@/core/model/lecture/chalk/chance-change';
import { message } from '@/core/model/lecture/chalk/chance-mass';
import { end, evaluate } from '@/core/model/lecture/chalk/chance-model';
import { sourceNote } from '@/core/model/lecture/chalk/chance-report';
import type { ChalkViewProps, Change } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useState } from '@/views/board/native';

import { Edit } from './chance-edit';
import { Guess } from './chance-guess';
import { Space, type SpaceProps } from './chance-space';
import { css } from './chance-style';
import { Zoom } from './chance-zoom';
function Workbench(props: ChalkViewProps) {
  const { scene, zh, hidden, pick, edit } = props;
  const a = evaluate(scene);
  const [cell, select] = useState<string | undefined>();
  const [notice, note] = useState('');
  const at = hidden ? 0 : Math.min(end, scene.at ?? end);
  const selected = a.atoms.findIndex((t) => t.id === cell);
  const fallback = a.atoms.findIndex((_, i) => a.hit[i] && a.keep[i]);
  const index = selected >= 0 ? selected : Math.max(0, fallback);
  const onSelect = (i: number) => {
    select(a.atoms[i]?.id);
    note('');
  };
  const choose = (id: string, i?: number) => {
    pick?.(id);
    if (hidden || !edit) return;
    if (i !== undefined) {
      onSelect(i);
      return;
    }
    const row = a.rows.findIndex((r) => r.id === id),
      col = a.cols.findIndex((c) => c.id === id);
    if (row >= 0) onSelect(row * a.cols.length + (a.atoms[index]?.col ?? 0));
    else if (col >= 0) onSelect((a.atoms[index]?.row ?? 0) * a.cols.length + col);
  };
  const save = (make: () => Change[]) => {
    if (!edit || hidden) return;
    try {
      const { patch } = patchScene(scene, make());
      note('');
      edit({ ...patch, at: end, focus: [] });
    } catch (e) {
      note(message(e));
    }
  };
  const p: SpaceProps = {
    ...props,
    a,
    at,
    choose,
    selected: !hidden && edit && a.mode !== 'uniform' ? index : undefined,
  };
  return _jsxs('div', {
    className: 'dt2-chance',
    children: [
      _jsx('style', { children: css }),
      _jsx(Space, { ...p }),
      (!a.draw || at > 0) &&
        (a.mode !== 'uniform' || !a.rows.length) &&
        _jsx('div', { className: 'ch-note', children: sourceNote(a, zh) }),
      _jsx(Guess, { ...p }),
      _jsx(Zoom, { ...p }),
      !hidden && edit && _jsx(Edit, { ...p, index: index, save: save, onSelect: onSelect }),
      !hidden && notice && _jsx('div', { className: 'ch-slip', role: 'status', children: notice }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  return _jsx(Workbench, { ...props }, props.scene.id);
}
