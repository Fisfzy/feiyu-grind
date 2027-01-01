import { boreSize, dimensions, equation, label } from '@/core/model/lecture/chalk/solid-explain';
import { world } from '@/core/model/lecture/chalk/solid-space';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useMemo, useState } from '@/views/board/native';

import { Controls } from './solid-controls';
import { MainView, SectionView, ThreeViews } from './solid-stage';
const pigments = { enamel: '#6190df', brass: '#dc9c4c', jade: '#4bb7aa', steel: '#92afcd' };
export function View(props: ChalkViewProps) {
  const { scene, zh, hidden, narrow, edit, pick } = props;
  const w = useMemo(() => world(scene), [scene]),
    p = w.plane;
  const editable = !!edit && !hidden;
  const [local, select] = useState<{
    scene: string;
    id: number;
  }>();
  const all = w.bodies.flatMap((b) => [
    { part: b.part, id: b.id, title: dimensions(b, w.unit, zh), tone: pigments[b.finish] },
    ...b.holes.map((h) => ({ part: h.part, id: h.id, title: boreSize(h, w.unit, zh), tone: 'transparent' })),
  ]);
  const active = hidden ? [] : scene.parts.flatMap((p, i) => (scene.focus?.includes(p.id) ? [i] : []));
  const chosen =
    all.find((i) => editable && local?.scene === scene.id && i.id === local.id) ??
    all.find((i) => active.includes(i.id)) ??
    all[0]!;
  const choose = (i: number) => {
    const part = scene.parts[i];
    if (part) {
      if (editable) {
        select({ scene: scene.id, id: i });
        edit({ focus: [part.id] });
      }
      pick?.(part.id);
    }
  };
  const shared = { w, zh, narrow, active, editable, hidden, pick: choose };
  const slice = !!p && !hidden,
    views = w.views && !hidden;
  const cameraAxis = p ? p.eye.join('.') : 'no';
  return _jsxs('div', {
    className: `sc-solid${narrow ? ' sc-small' : ''}`,
    children: [
      _jsx('div', {
        className: 'sc-summary',
        children: all.map((d) =>
          _jsxs(
            'button',
            {
              type: 'button',
              'data-chalk-id': d.part.id,
              'aria-label': `${d.part.id} ${d.title}`,
              'aria-pressed': active.includes(d.id),
              onClick: () => choose(d.id),
              children: [
                _jsx('i', {
                  className: 'sc-cue',
                  style: {
                    background: d.tone,
                    ...(d.part.kind === 'hole' ? { borderRadius: '50%', border: '1.5px solid currentColor' } : {}),
                  },
                }),
                d.title,
              ],
            },
            d.id,
          ),
        ),
      }),
      p &&
        _jsxs('div', {
          className: 'sc-plane',
          'data-chalk-id': p.part.id,
          children: [_jsx('i', {}), label(p.part, zh), ' \u00B7 ', equation(p), w.unit ? ' ' + w.unit : ''],
        }),
      _jsxs('div', {
        className: `sc-layout${slice ? ' sc-pair' : views ? ' sc-triad' : ''}`,
        children: [
          _jsx(MainView, { ...shared }, scene.id + cameraAxis + String(editable)),
          slice ? _jsx(SectionView, { ...shared }) : views ? _jsx(ThreeViews, { ...shared }) : null,
        ],
      }),
      slice && views && _jsx('div', { className: 'sc-spread', children: _jsx(ThreeViews, { ...shared }) }),
      editable && _jsx(Controls, { ...props, w: w, chosen: chosen.part }),
    ],
  });
}
