import { graphLabel, methodName, network } from '@/core/model/lecture/chalk/graph-data';
import { frameOf } from '@/core/model/lecture/chalk/graph-run';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useCallback, useEffect, useRef, useState } from '@/views/board/native';

import { Edit } from './graph-edit';
import { Paper } from './graph-paper';
import { List, Matrix, RecordStrip } from './graph-table';
/** No independent clock or persistent topology: all projections use the same current graph. */
export function View(props: ChalkViewProps) {
  const { scene, zh, narrow, hidden, edit, pick } = props;
  const { g, now } = frameOf(scene, zh);
  const [hot, setHot] = useState<{
    id: string;
    key: string;
  }>();
  const key = scene.id + '/' + scene.at + '/' + scene.focus?.join('/');
  const selected = !hidden && hot?.key === key && scene.parts.some((p) => p.id === hot.id) ? hot.id : undefined;
  const focus = hidden ? [] : selected ? [selected] : (scene.focus ?? []);
  const select = useCallback(
    (id: string) => {
      setHot(id ? { id, key } : undefined);
      if (id) pick?.(id);
    },
    [pick, key],
  );
  const root = useRef<HTMLDivElement>(null);
  const [width, resized] = useState(0);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => resized(Math.floor(el.getBoundingClientRect().width));
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(read);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const w = width || (narrow ? 304 : 623);
  const table = !hidden && g.view !== 'graph';
  const wide = table && !narrow && w >= 530;
  const paper = Math.min(
    Math.floor(wide ? ((w - 16) * 1.2) / 2.2 : w),
    Math.min(762, Math.max(412, 224 + g.vertices.length * 47)),
  );
  const from = props.previousGraph;
  const old = table && from?.id === scene.id && from.domain === 'graph' ? network(from) : undefined;
  const before =
    old &&
    old.vertices.length === g.vertices.length &&
    old.vertices.every((v, i) => v.id === g.vertices[i]!.id && v.name === g.vertices[i]!.name)
      ? old
      : undefined;
  const linked = { g, zh, focus, frame: now, select, before };
  const tie =
    g.order === 'input'
      ? zh
        ? '按边的给定次序'
        : 'Edge input order'
      : g.order === 'asc'
        ? zh
          ? '按点名升序'
          : 'Labels ascending'
        : zh
          ? '按点名降序'
          : 'Labels descending';
  return _jsxs('div', {
    ref: root,
    className: 'dt2-gph',
    'data-narrow': narrow || w < 405,
    children: [
      _jsxs('div', {
        className: 'dt2-gph-key',
        children: [
          _jsx('b', { children: graphLabel(g, zh) }),
          g.algorithm !== 'none' &&
            _jsxs(_Fragment, {
              children: [_jsx('strong', { children: methodName(g.algorithm) }), _jsx('span', { children: tie })],
            }),
          g.edges.some((e) => e.directed) &&
            g.edges.some((e) => !e.directed) &&
            _jsx('span', {
              children: zh ? '箭头单向，无箭头可往返。' : 'Arrows are one-way. Plain lines work both ways.',
            }),
          g.weighted && g.unit && _jsxs('span', { children: [zh ? '边权单位' : 'Edge units', ' \u00B7 ', g.unit] }),
          g.weighted &&
            g.edges.some((e) => !e.weighted) &&
            _jsx('span', { children: zh ? '未标权重的边按 1 计。' : 'Unmarked edges count as 1.' }),
        ],
      }),
      _jsxs('div', {
        className: 'dt2-gph-inner',
        'data-wide': wide,
        children: [
          _jsxs('div', {
            children: [
              _jsx(Paper, { ...props, ...linked, width: paper }),
              !hidden && g.algorithm !== 'none' && _jsx(RecordStrip, { ...linked }),
            ],
          }),
          table &&
            _jsxs('div', {
              children: [
                (g.view === 'matrix' || g.view === 'both') && _jsx(Matrix, { ...linked }),
                (g.view === 'list' || g.view === 'both') && _jsx(List, { ...linked }),
              ],
            }),
        ],
      }),
      edit && !hidden && _jsx(Edit, { ...props, g: g, select: select, selected: selected }, selected ?? ''),
    ],
  });
}
