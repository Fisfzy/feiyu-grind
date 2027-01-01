import { deg, machine, type Node, pretty, tau } from '@/core/model/lecture/chalk/linkage-machine';
import { path } from '@/core/model/lecture/chalk/linkage-path';
import { pose } from '@/core/model/lecture/chalk/linkage-solve';
import { pair, readout, spec } from '@/core/model/lecture/chalk/linkage-teach';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useId, useMemo } from '@/views/board/native';

import { Controls } from './linkage-controls';
import { GearStage } from './linkage-gears';
import { LinkStage } from './linkage-links';
import { Plot } from './linkage-plot';
import type { Drawing } from './linkage-tools';
function Label({ n, cfg }: { n: Node; cfg: Drawing }) {
  const { zh, m, select, active, hidden } = cfg,
    t = pair(zh);
  let name = spec(n, m.length, zh);
  if (n.kind === 'crank') name = `${t('曲柄', 'Crank')} ${n.base?.id ?? 'O'}–${n.id} ${pretty(n.r)}${m.length}`;
  if (n.kind === 'pivot' && n.p.x === 0 && n.p.y === 0) return null;
  if (n.kind === 'pivot') name = `${n.id} ${name}`;
  if (n.kind === 'point' && hidden) return null;
  return _jsx('button', {
    type: 'button',
    'data-chalk-id': n.id,
    onClick: () => select(n.id),
    'aria-pressed': active === n.id,
    children: name,
  });
}
function Reading(cfg: Drawing) {
  const { zh, p, m, hidden } = cfg,
    t = pair(zh),
    gear = m.output.kind === 'gear';
  const input = gear ? t('输入转角', 'Drive turn') : t('输入角', 'Input');
  const inAngle = pretty((gear ? p.delta : p.input) / deg);
  const result =
    m.output.kind === 'gear' && m.quantity === 'rpm'
      ? `${m.output.id} ${pretty((m.output.gain * p.delta) / tau)} ${t('圈', 'turns')}`
      : readout(m, p, zh);
  return _jsxs('div', {
    className: 'lk-display',
    'aria-live': 'off',
    children: [
      _jsxs('span', { children: [input, ' ', inAngle, '\u00B0'] }),
      !gear && m.source.kind === 'crank' && m.rpm !== undefined && _jsxs('span', { children: [pretty(m.rpm), ' rpm'] }),
      !hidden && _jsxs(_Fragment, { children: [_jsx('i', { children: '\u2192' }), _jsx('b', { children: result })] }),
    ],
  });
}
export function View(props: ChalkViewProps) {
  const { zh, scene, hidden, narrow, pick, edit } = props,
    t = pair(zh);
  const m = useMemo(() => machine(scene), [scene]);
  const p = useMemo(() => pose(m), [m]);
  const route = useMemo(() => path(m), [m]);
  const active = hidden ? undefined : scene.focus?.find((id) => m.byId.has(id));
  const uid = 'link' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const select = (id: string) => {
    if (!hidden) edit?.({ focus: [id] });
    pick?.(id);
  };
  const cfg: Drawing = { ...props, m, p, uid, active, route, select };
  const links = !!m.links.length;
  return _jsxs('div', {
    className: `lk-board${narrow ? ' lk-narrow' : ''}`,
    children: [
      !!m.gears.length && _jsx(GearStage, { ...cfg }),
      links &&
        _jsx('div', {
          className: 'lk-specs',
          children: m.ordered.filter((n) => n.kind !== 'gear').map((n) => _jsx(Label, { cfg: cfg, n: n }, n.id)),
        }),
      links && _jsx(LinkStage, { ...cfg }),
      _jsx(Reading, { ...cfg }),
      links && _jsx(Plot, { ...cfg }),
      !hidden &&
        links &&
        route.blocked &&
        _jsx('small', {
          className: 'lk-fix',
          children: t('逐角试算，无法装合的区间断开。', 'Independent angle trials. Gaps cannot be assembled.'),
        }),
      edit &&
        !hidden &&
        _jsxs(_Fragment, {
          children: [
            !!m.end &&
              _jsx('small', {
                children: links
                  ? t('拖动曲柄销或图线，方向键也能逐步转动。', 'Drag the pin or plot. Use arrows for a single step.')
                  : t('按住轮缘旋转，点轮心选零件。', 'Drag a rim or select a gear by its hub.'),
              }),
            _jsx(Controls, { ...cfg }),
          ],
        }),
    ],
  });
}
