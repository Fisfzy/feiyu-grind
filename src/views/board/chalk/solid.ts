import { boreSize, dimensions, equation, label } from '@/core/model/lecture/chalk/solid-explain';
import { world } from '@/core/model/lecture/chalk/solid-space';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useMemo, useState } from '@/views/board/native';

import { Controls } from './solid-controls';
import { MainView, SectionView, ThreeViews } from './solid-stage';
const css = `
.dsh-grind-root .sc-solid{color:var(--chalk-ink);font-size:14px;line-height:1.5;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.dsh-grind-root .sc-solid *{box-sizing:border-box;min-width:0}
.dsh-grind-root .sc-solid b{font-weight:600}
.dsh-grind-root .sc-solid small{font-size:12px;color:var(--chalk-sub)}
.dsh-grind-root .sc-solid button,.dsh-grind-root .sc-solid select,.dsh-grind-root .sc-solid input{font:inherit;color:inherit;line-height:1.4}
.dsh-grind-root .sc-solid button,.dsh-grind-root .sc-solid select,.dsh-grind-root .sc-solid .sc-number input{border:1px solid var(--chalk-line);background:var(--chalk-paper);border-radius:7px;padding:4px 9px}
.dsh-grind-root .sc-solid button,.dsh-grind-root .sc-solid select{cursor:pointer}
.dsh-grind-root .sc-solid button:disabled{opacity:.48;cursor:default}
.dsh-grind-root .sc-solid button:hover,.dsh-grind-root .sc-solid button[aria-pressed=true]{color:var(--chalk-blue);border-color:currentColor}
.dsh-grind-root .sc-solid :focus-visible{outline:2px solid var(--chalk-blue);outline-offset:2px}
.dsh-grind-root .sc-solid .sc-summary{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:center;justify-content:center}
.dsh-grind-root .sc-solid .sc-summary button{display:inline-flex;align-items:center;font-size:13px;padding:2px 1px;border:none;background:none;gap:6px;min-height:26px}
.dsh-grind-root .sc-solid .sc-summary button[aria-pressed=true]{text-decoration:underline;text-underline-offset:4px}
.dsh-grind-root .sc-solid .sc-cue{display:inline-block;width:10px;height:10px;border-radius:2px;flex-shrink:0;outline:1px solid color-mix(in srgb,var(--chalk-ink) 16%,transparent)}
.dsh-grind-root .sc-solid .sc-layout{display:grid;grid-template-columns:minmax(0,1fr);align-items:center}
.dsh-grind-root .sc-solid .sc-layout.sc-pair{grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);gap:8px}
.dsh-grind-root .sc-solid .sc-layout.sc-triad{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:6px}
.dsh-grind-root .sc-solid .sc-main{position:relative}
.dsh-grind-root .sc-solid .sc-film{position:relative}
.dsh-grind-root .sc-solid canvas,.dsh-grind-root .sc-solid .sc-links{display:block;width:100%;height:auto}
.dsh-grind-root .sc-solid canvas[tabindex]:active{cursor:grabbing!important}
.dsh-grind-root .sc-solid .sc-links,.dsh-grind-root .sc-solid .sc-axes{position:absolute;pointer-events:none}
.dsh-grind-root .sc-solid .sc-links{inset:0}
.dsh-grind-root .sc-solid .sc-axes{left:1px;top:0}
.dsh-grind-root .sc-solid .sc-nav small{flex:1;padding-left:5px}
.dsh-grind-root .sc-solid .sc-nav{display:flex;align-items:center;gap:4px;margin-top:3px}
.dsh-grind-root .sc-solid .sc-nav button{padding:2px 6px;min-width:29px;min-height:28px;font-size:13px}
.dsh-grind-root .sc-solid .sc-plane{text-align:center;color:var(--chalk-sub);margin:2px 0 0;font-size:13px}
.dsh-grind-root .sc-solid .sc-plane i{display:inline-block;width:14px;height:8px;transform:skew(-25deg);border:1.5px solid #df873e;margin:0 7px 1px 0}
.dsh-grind-root .sc-solid .sc-section{text-align:center}
.dsh-grind-root .sc-solid .sc-values{display:grid;gap:2px;font-size:13px}
.dsh-grind-root .sc-solid .sc-values>div{color:var(--chalk-sub)}
.dsh-grind-root .sc-solid .sc-views{display:grid;grid-template-columns:1fr 1fr;gap:3px 4px;align-items:center;font-size:13px;text-align:center}
.dsh-grind-root .sc-solid .sc-views .sc-first{color:var(--chalk-sub);font-size:12px}
.dsh-grind-root .sc-solid .sc-views .sc-film{border-bottom:1px solid var(--chalk-line)}
.dsh-grind-root .sc-solid .sc-adjust{display:grid;gap:9px;padding:12px 2px 0;margin-top:10px;border-top:1px solid var(--chalk-line)}
.dsh-grind-root .sc-solid .sc-lane,.dsh-grind-root .sc-solid .sc-edit,.dsh-grind-root .sc-solid .sc-actions,.dsh-grind-root .sc-solid .sc-number{display:flex;align-items:center;gap:7px}
.dsh-grind-root .sc-solid .sc-actions,.dsh-grind-root .sc-solid .sc-edit{flex-wrap:wrap;font-size:13px}
.dsh-grind-root .sc-solid .sc-actions button{min-width:30px}
.dsh-grind-root .sc-solid .sc-lane input[type=range]{flex:1;accent-color:var(--chalk-blue);margin:0;height:28px}
.dsh-grind-root .sc-solid .sc-number{gap:3px;font-size:13px}
.dsh-grind-root .sc-solid .sc-number input{width:88px;padding:4px 6px}
.dsh-grind-root .sc-solid .sc-edit select{max-width:45%}
.dsh-grind-root .sc-solid .sc-edit>span:first-child{flex:1}
.dsh-grind-root .sc-solid .sc-edit>span:first-child,.dsh-grind-root .sc-solid .sc-lane>span:first-child{font-size:13px;color:var(--chalk-sub)}
.dsh-grind-root .sc-solid .sc-adjust [role=alert]{font-size:13px;color:var(--chalk-hot)}
.dsh-grind-root .sc-solid.sc-small .sc-layout{grid-template-columns:100%;gap:6px}
.dsh-grind-root .sc-solid.sc-small .sc-section{display:grid;grid-template-columns:53% 1fr;align-items:center;text-align:left;gap:4px}
.dsh-grind-root .sc-solid.sc-small .sc-axes{width:68px;height:68px}
.dsh-grind-root .sc-solid.sc-small .sc-actions{gap:5px}
.dsh-grind-root .sc-solid.sc-small .sc-actions button{padding:5px 8px}
.dsh-grind-root .sc-solid.sc-small .sc-summary{gap:0 9px}
.dsh-grind-root .sc-solid.sc-small .sc-summary button{min-height:28px}
.dsh-grind-root .sc-solid .sc-main:only-child{width:100%;max-width:480px;justify-self:center}
.dsh-grind-root .sc-solid .sc-spread{width:100%;max-width:360px;margin:12px auto 0}
`;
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
      _jsx('style', { children: css }),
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
