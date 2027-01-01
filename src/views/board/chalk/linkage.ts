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
const css = `
.dsh-grind-root .lk-board{font-size:14px;line-height:1.52;font-variant-numeric:tabular-nums;color:var(--chalk-ink);overflow-wrap:anywhere}
.dsh-grind-root .lk-board *{box-sizing:border-box;min-width:0}
.dsh-grind-root .lk-board small{display:block;text-align:center;font-size:12px;color:var(--chalk-sub)}
.dsh-grind-root .lk-board svg.lk-panel{width:100%;height:auto;display:block;margin:auto;overflow:hidden;max-width:650px;user-select:none;-webkit-user-select:none}
.dsh-grind-root .lk-board svg.lk-panel [role=slider]:active{cursor:grabbing!important}
.dsh-grind-root .lk-board :focus-visible{outline:2px solid var(--chalk-blue);outline-offset:2px}
.dsh-grind-root .lk-board [role=slider]:focus-visible{outline-offset:0}
.dsh-grind-root .lk-board button,.dsh-grind-root .lk-board select,.dsh-grind-root .lk-board input{font:inherit;color:inherit;line-height:1.4}
.dsh-grind-root .lk-board button,.dsh-grind-root .lk-board select,.dsh-grind-root .lk-board input{background:var(--chalk-paper);border:1px solid var(--chalk-line);padding:4px 7px;border-radius:7px}
.dsh-grind-root .lk-board button,.dsh-grind-root .lk-board select{cursor:pointer}
.dsh-grind-root .lk-board button:hover,.dsh-grind-root .lk-board button[aria-pressed=true]{color:var(--chalk-blue);border-color:currentColor}
.dsh-grind-root .lk-board button:disabled{cursor:default;opacity:.5}
.dsh-grind-root .lk-board .lk-list,.dsh-grind-root .lk-board .lk-specs,.dsh-grind-root .lk-board .lk-actions,.dsh-grind-root .lk-board .lk-display{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 18px}
.dsh-grind-root .lk-board .lk-list button,.dsh-grind-root .lk-board .lk-specs button{padding:1px 3px;border:none;background:none;font-size:13px}
.dsh-grind-root .lk-board .lk-list button{display:flex;flex-direction:column;align-items:center}
.dsh-grind-root .lk-board .lk-list b{font-weight:570}
.dsh-grind-root .lk-board .lk-list button span,.dsh-grind-root .lk-board .lk-specs button:not(:hover,[aria-pressed=true]){color:var(--chalk-sub)}
.dsh-grind-root .lk-board .lk-list button[aria-pressed=true],.dsh-grind-root .lk-board .lk-specs button[aria-pressed=true]{text-decoration:underline;text-underline-offset:4px}
.dsh-grind-root .lk-board .lk-specs{gap:4px 9px}
.dsh-grind-root .lk-board .lk-display{padding:8px 0 2px;gap:0 9px}
.dsh-grind-root .lk-board .lk-display b{font-weight:580;color:var(--chalk-blue)}
.dsh-grind-root .lk-board .lk-display i{font-style:normal;color:var(--chalk-sub)}
.dsh-grind-root .lk-board .lk-display span{white-space:normal}
.dsh-grind-root .lk-board .lk-gears small{margin:6px auto}
.dsh-grind-root .lk-board .lk-link-wrap{display:grid;gap:4px;grid-template-columns:minmax(0,1fr);align-items:center}
.dsh-grind-root .lk-board .lk-tools{margin-top:11px;padding:10px 1px 1px;display:grid;gap:8px;border-top:1px solid var(--chalk-line);font-size:13px}
.dsh-grind-root .lk-board .lk-row{display:flex;align-items:center;justify-content:center;gap:6px}
.dsh-grind-root .lk-board .lk-row select{flex:0 1 auto;max-width:170px}
.dsh-grind-root .lk-board .lk-value{display:inline-flex;align-items:center;gap:3px}
.dsh-grind-root .lk-board .lk-tools input{width:85px;padding:4px 5px}
.dsh-grind-root .lk-board .lk-actions{gap:7px 9px}
.dsh-grind-root .lk-board .lk-actions:empty{display:none}
.dsh-grind-root .lk-board .lk-actions input{width:72px}
.dsh-grind-root .lk-board .lk-tools [role=alert]{color:var(--chalk-hot)}
.dsh-grind-root .lk-board.lk-narrow .lk-list{gap:5px 10px}
.dsh-grind-root .lk-board.lk-narrow .lk-value input{width:73px}
.dsh-grind-root .lk-board.lk-narrow .lk-row{gap:5px}
.dsh-grind-root .lk-board .lk-fix{color:var(--chalk-hot)}
`;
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
      _jsx('style', { children: css }),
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
