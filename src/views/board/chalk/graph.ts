import { graphLabel, methodName, network } from '@/core/model/lecture/chalk/graph-data';
import { frameOf } from '@/core/model/lecture/chalk/graph-run';
import type { ChalkViewProps } from '@/core/model/lecture/chalk/types';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from '@/views/board/native';
import { useCallback, useEffect, useRef, useState } from '@/views/board/native';

import { Edit } from './graph-edit';
import { Paper } from './graph-paper';
import { List, Matrix, RecordStrip } from './graph-table';
const css = `
.dsh-grind-root .dt2-gph{width:100%;min-width:0;box-sizing:border-box;line-height:1.5;color:var(--chalk-ink);font-size:14px;font-variant-numeric:tabular-nums}
.dsh-grind-root .dt2-gph :is(div,button,select,input,td,th){box-sizing:border-box}
.dsh-grind-root .dt2-gph button,.dsh-grind-root .dt2-gph select,.dsh-grind-root .dt2-gph input{font:inherit;line-height:1.3;color:inherit;border:0;background:none;user-select:auto}
.dsh-grind-root .dt2-gph button,.dsh-grind-root .dt2-gph select{cursor:pointer;touch-action:manipulation}
.dsh-grind-root .dt2-gph button{padding:2px 5px;border-radius:5px}
.dsh-grind-root .dt2-gph button:hover,.dsh-grind-root .dt2-gph button:active{color:var(--chalk-blue);background:color-mix(in srgb,var(--chalk-blue) 11%,transparent)}
.dsh-grind-root .dt2-gph :is(button,input,select,[role=button]):focus-visible{outline:2px solid var(--chalk-blue);outline-offset:1px}
.dsh-grind-root .dt2-gph :is(button,td)[data-lit=true]{color:var(--chalk-blue);font-weight:650;background:color-mix(in srgb,var(--chalk-blue) 13%,transparent)}
.dsh-grind-root .dt2-gph small,.dsh-grind-root .dt2-gph-key,.dsh-grind-root .dt2-gph-line>span{font-size:12px;color:var(--chalk-sub)}
.dsh-grind-root .dt2-gph-key{display:flex;align-items:baseline;flex-wrap:wrap;gap:3px 9px;line-height:1.6}
.dsh-grind-root .dt2-gph-key b{font-size:13px;font-weight:600;color:var(--chalk-ink)}
.dsh-grind-root .dt2-gph-key strong{font-size:13px;color:var(--chalk-blue);font-weight:600}
.dsh-grind-root .dt2-gph-inner{display:grid;gap:10px 16px;grid-template-columns:minmax(0,1fr);align-items:center}
.dsh-grind-root .dt2-gph-inner[data-wide=true]{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}
.dsh-grind-root .dt2-gph-inner>div,.dsh-grind-root .dt2-gph-view{min-width:0}
.dsh-grind-root .dt2-gph-view{display:grid;gap:6px;align-content:center;justify-items:start;grid-template-columns:minmax(0,1fr);max-width:100%}
.dsh-grind-root .dt2-gph-view+.dt2-gph-view{margin-top:14px}
.dsh-grind-root .dt2-gph-scroll{max-width:100%;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--chalk-line) transparent}
.dsh-grind-root .dt2-gph-view .dt2-gph-scroll{max-height:247px;padding:1px;width:min(100%,360px)}
.dsh-grind-root .dt2-gph-view .dt2-gph-scroll table{min-width:100%}
.dsh-grind-root .dt2-gph-paper{user-select:none}
.dsh-grind-root .dt2-gph table td[data-guide=true]:not([data-lit=true]){background:color-mix(in srgb,var(--chalk-blue) 6%,transparent)}
.dsh-grind-root .dt2-gph table td[data-lit=true]{font-size:15px;font-weight:680}
.dsh-grind-root .dt2-gph-node,.dsh-grind-root .dt2-gph-edge{outline:none}
.dsh-grind-root .dt2-gph-node text,.dsh-grind-root .dt2-gph-edge g{pointer-events:none}
.dsh-grind-root .dt2-gph-node:hover ellipse:nth-of-type(1),.dsh-grind-root .dt2-gph-node:focus-visible ellipse:nth-of-type(1){fill:color-mix(in srgb,var(--chalk-blue) 12%,transparent)}
.dsh-grind-root .dt2-gph-edge:focus-visible>path,.dsh-grind-root .dt2-gph-edge:hover>path{stroke:color-mix(in srgb,var(--chalk-blue) 10%,transparent)}
.dsh-grind-root .dt2-gph table{font:inherit;font-size:13px;border-collapse:separate;border-spacing:0;background:transparent;width:auto;margin:0}
.dsh-grind-root .dt2-gph table :is(td,th){min-width:29px;min-height:29px;padding:0;border:0;line-height:1.4;vertical-align:middle;white-space:nowrap;text-align:center}
.dsh-grind-root .dt2-gph table button{font-size:13px;min-height:29px;min-width:29px;white-space:nowrap;padding:3px 5px}
.dsh-grind-root .dt2-gph table th{position:sticky;left:0;z-index:1;background:var(--chalk-paper);color:var(--chalk-ink);font-weight:600}
.dsh-grind-root .dt2-gph .dt2-gph-matrix thead th{top:0;left:auto;border-bottom:1px solid var(--chalk-line);z-index:2}
.dsh-grind-root .dt2-gph .dt2-gph-matrix thead th:first-child{left:0;z-index:3;color:var(--chalk-sub)}
.dsh-grind-root .dt2-gph .dt2-gph-matrix tbody th{border-right:1px solid var(--chalk-line)}
.dsh-grind-root .dt2-gph .dt2-gph-matrix td{color:var(--chalk-sub)}
.dsh-grind-root .dt2-gph .dt2-gph-matrix td[data-linked=true]{color:var(--chalk-ink);font-weight:550}
.dsh-grind-root .dt2-gph .dt2-gph-matrix td[data-lit=true]{color:var(--chalk-blue);border-radius:5px;box-shadow:inset 0 0 0 1.5px var(--chalk-blue)}
.dsh-grind-root .dt2-gph .dt2-gph-matrix td[data-row=true]{color:var(--chalk-blue);background:color-mix(in srgb,var(--chalk-blue) 10%,transparent)}
.dsh-grind-root .dt2-gph table [data-route=settled]{color:var(--chalk-green);background:color-mix(in srgb,var(--chalk-green) 12%,transparent);font-weight:680;border-radius:5px;box-shadow:inset 0 -2px var(--chalk-green)}
.dsh-grind-root .dt2-gph table [data-route=tentative]{color:var(--chalk-blue);border-bottom:2px dashed var(--chalk-blue)}
.dsh-grind-root .dt2-gph .dt2-gph-list th{width:19%;padding:0 5px 0 0;border-right:1px solid var(--chalk-line)}
.dsh-grind-root .dt2-gph .dt2-gph-list td{text-align:left;white-space:normal;padding:2px 0 2px 5px}
.dsh-grind-root .dt2-gph .dt2-gph-list td button{display:inline-flex;min-width:36px;align-items:baseline;gap:5px;justify-content:center}
.dsh-grind-root .dt2-gph .dt2-gph-list tr:not(:last-child) td{border-bottom:1px solid color-mix(in srgb,var(--chalk-line) 60%,transparent)}
.dsh-grind-root .dt2-gph .dt2-gph-prior{font-size:12px;font-weight:450;color:var(--chalk-sub);white-space:nowrap}
.dsh-grind-root .dt2-gph .dt2-gph-lost{margin:0 4px;display:inline-block;color:var(--chalk-sub);text-decoration-thickness:1.5px}
.dsh-grind-root .dt2-gph .dt2-gph-list [data-gained=true]{color:var(--chalk-blue);font-weight:660;text-decoration:underline;text-underline-offset:3px}
.dsh-grind-root .dt2-gph .dt2-gph-matrix [data-changed=true]{white-space:nowrap;padding:0 5px}
.dsh-grind-root .dt2-gph-history{display:grid;gap:4px;margin-top:4px}
.dsh-grind-root .dt2-gph-track{display:flex;align-items:baseline;gap:9px}
.dsh-grind-root .dt2-gph-track>span:first-child{color:var(--chalk-sub);min-width:4.5em;font-size:13px;flex-shrink:0}
.dsh-grind-root .dt2-gph-values{display:flex;flex-wrap:wrap;gap:4px;align-items:baseline;min-width:0}
.dsh-grind-root .dt2-gph-values button{min-width:25px;min-height:26px;padding:3px 6px;background:color-mix(in srgb,var(--chalk-line) 38%,transparent);overflow-wrap:anywhere}
.dsh-grind-root .dt2-gph-values small{margin-left:5px}
.dsh-grind-root .dt2-gph-empty{padding:0 8px;color:var(--chalk-sub)}
.dsh-grind-root .dt2-gph-itinerary{display:flex;align-items:center;flex-wrap:wrap;gap:3px;color:var(--chalk-blue);line-height:1.4;overflow-wrap:anywhere}
.dsh-grind-root .dt2-gph-itinerary[data-final=true]{color:var(--chalk-green)}
.dsh-grind-root .dt2-gph-itinerary>span{font-size:13px;color:var(--chalk-sub);margin-right:5px}
.dsh-grind-root .dt2-gph-itinerary strong,.dsh-grind-root .dt2-gph-itinerary b{font-weight:600}
.dsh-grind-root .dt2-gph-itinerary b{margin-left:6px}
.dsh-grind-root .dt2-gph-itinerary button{display:flex;align-items:center;gap:5px;padding:1px 2px;max-width:100%;font-weight:600;overflow-wrap:anywhere;min-height:34px}
.dsh-grind-root .dt2-gph-itinerary button>span{min-width:24px;position:relative;font-size:12px;align-self:center;padding:0 6px 1px 3px;margin-top:-7px;border-bottom:1.5px dashed currentColor;line-height:1.2;flex:none}
.dsh-grind-root .dt2-gph-itinerary[data-final=true] button>span{border-bottom-style:solid}
.dsh-grind-root .dt2-gph-itinerary button>span::after{content:'';position:absolute;right:0;bottom:-3px;height:4px;width:4px;transform:rotate(45deg);border-top:1.5px solid;border-right:1.5px solid}
.dsh-grind-root .dt2-gph-path{overflow-wrap:anywhere;color:var(--chalk-green);font-weight:560}
.dsh-grind-root .dt2-gph-edit{border-top:1px solid var(--chalk-line);margin-top:10px;padding-top:9px;display:grid;gap:7px;font-size:13px}
.dsh-grind-root .dt2-gph-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.dsh-grind-root .dt2-gph-line label{display:inline-flex;align-items:center;gap:4px;max-width:100%}
.dsh-grind-root .dt2-gph-line :is(button,select,input[type=text]){border-radius:7px;border:1px solid var(--chalk-line);min-height:34px;color:var(--chalk-ink);padding:5px 7px;background:var(--chalk-paper);max-width:100%;overflow-wrap:anywhere}
.dsh-grind-root .dt2-gph-line select{min-width:0;max-width:130px;overflow:hidden;text-overflow:ellipsis}
.dsh-grind-root .dt2-gph-line input[type=text]{width:79px;min-width:0}
.dsh-grind-root .dt2-gph-line button:is([aria-pressed=true],[data-primary]){color:var(--chalk-blue);border-color:var(--chalk-blue);font-weight:600}
.dsh-grind-root .dt2-gph-line input[type=checkbox]{accent-color:var(--chalk-blue);width:17px;height:17px}
.dsh-grind-root .dt2-gph-edit [role=status]{color:var(--chalk-hot);font-size:13px}
.dsh-grind-root .dt2-gph[data-narrow=true] .dt2-gph-history{font-size:13px}
.dsh-grind-root .dt2-gph[data-narrow=true] .dt2-gph-inner{gap:7px}
.dsh-grind-root .dt2-gph[data-narrow=true] .dt2-gph-view .dt2-gph-scroll{max-height:172px}
`;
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
      _jsx('style', { children: css }),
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
