// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/fluids-glass.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import type { ReactNode } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
export const ink = 'var(--lab-ink)', muted = 'var(--lab-muted)', paper = 'var(--lab-paper)';
export const blue = 'var(--lab-blue)', warm = 'var(--lab-warm)', teal = 'var(--lab-accent)';
export const gold = 'var(--lab-ochre)', amber = 'var(--lab-amber)', green = 'var(--lab-green)';
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const tint = (color: string, percent: number, onto = paper) => `color-mix(in srgb, ${color} ${percent}%, ${onto})`;
/** 固定的笔迹，纸上只标出当下要看的量。 */
export function Marker({ x, y, w }: {
    x: number;
    y: number;
    w: number;
}): ReactNode {
    return _jsx("path", { "transform": `translate(${x - w / 2} ${y})`, "d": `M0-6Q${w * .5}-4 ${w}-8l-1 10Q${w * .38} 0 1 4Z`, "fill": amber, "opacity": ".68" });
}
/** 正视的开口玻璃槽。刻度和内沿以实测坐标为准，厚壁与投影留在外面。 */
export function Glass({ l, r, top, bottom, children, spout = false }: {
    l: number;
    r: number;
    top: number;
    bottom: number;
    children: ReactNode;
    spout?: boolean;
}): ReactNode {
    const w = r - l, h = bottom - top, mid = (l + r) / 2;
    const lip = spout ? `q-4-12-17-19q-8-5 4-5L${l + 21} ${top - 10}` : 'q-12-1-8-8q3-3 13-1';
    return _jsxs("g", { children: [_jsxs("g", { "transform": `translate(${mid} ${bottom + 10})`, "fill": ink, children: [_jsx("ellipse", { "cx": 7, "rx": w * .55, "ry": 6, "opacity": ".06" }), _jsx("ellipse", { "rx": w * .48, "ry": 3.5, "opacity": ".10" }), _jsx("path", { "d": `M${-w * .57} 3q${w * .39} -3 ${w * 1.15} 1`, "stroke": ink, "opacity": ".25", "fill": "none" })] }), _jsx("path", { "d": `M${l} ${top - 5}q${w * .5} -4 ${w} 0V${bottom}H${l}Z`, "fill": teal, "opacity": ".037" }), children, _jsxs("g", { "transform": `translate(${l} ${top})`, "fill": "none", children: [_jsx("path", { "d": `M-5 0q-2 ${h * .45} 0 ${h - 8}q0 14 13 14h${w - 16}q14 0 13-14q1-80 0 ${-h + 8}`, "stroke": "var(--lab-sky)", "strokeWidth": 6 }), _jsx("path", { "d": `M-8 0q-1.3 ${h * .73} .3 ${h - 6}q0 15 16 15Q${w * .5} ${h + 11} ${w - 8} ${h + 9}Q${w + 8} ${h + 9} ${w + 8} ${h - 6}V0`, "stroke": "var(--lab-print)", "strokeWidth": 2.5 }), _jsx("path", { "d": `M0 4V${h - 6}q0 7 9 6H${w - 10}q10 0 10-6V1`, "stroke": muted, "strokeWidth": 1.5 }), _jsx("path", { "d": `M-4 5v${h * .64}m0 6v12M${w + 4} 21V${h - 8}q0 11-10 11h-13M6 ${h + 5}h${w * .64}`, "stroke": paper, "strokeWidth": 2.6 }), _jsx("path", { "d": `M8 13V${h - 14}M15 35V${h * .53}M${w - 7} ${h - 18}V${h * .62}`, "stroke": paper, "strokeWidth": 3.2, "opacity": ".78" })] }), _jsx("path", { "d": `M${l - 8} ${top}${lip}Q${mid} ${top - 13} ${r + 8} ${top - 9}q12 3 0 9Q${mid} ${top + 2} ${l - 8} ${top}Z`, "stroke": "var(--lab-print)", "strokeWidth": 2, "fill": tint(blue, 16) }), _jsx("path", { "d": `M${l + 4} ${top - 4}Q${mid} ${top - 10} ${r - 2} ${top - 4}Q${mid} ${top + 1} ${l + 4} ${top - 4}Z`, "fill": paper, "stroke": muted, "opacity": ".72", "strokeWidth": 1.2 }), _jsx("path", { "d": `M${l + 20} ${top - 2}h${w * .2}m6-1h11M${r - 7} ${top - 5}h-21`, "stroke": paper, "strokeWidth": 2.7 }), _jsxs("g", { "stroke": muted, "strokeWidth": 1.05, "opacity": ".65", children: [_jsx("path", { "d": `M${r - 30} ${bottom + 6}h.1m4 0h.1m4 0h.1m4 0h.1m4 0h.1m4 0h.1m4 0h.1m4 0h.1m4 0h.1m-14 -3h.1m4 0h.1m4 0h.1m4 0h.1m4 0h.1m0 -3h.1m0 -4h.1`, "stroke": "var(--lab-print)", "strokeWidth": 1.65, "strokeLinecap": "round" }), _jsx("path", { "d": `M${l - 5} ${bottom - 35}v17m1 4v6M${r + 5} ${top + 6}v14m-1 4v4` })] })] });
}
/** 液面基准始终水平，只有反光的笔触稍稍错开。 */
export function Liquid({ id, l, r, level, floor, color = teal }: {
    id: string;
    l: number;
    r: number;
    level: number;
    floor: number;
    color?: string;
}): ReactNode {
    if (level >= floor)
        return null;
    const w = r - l;
    return _jsxs("g", { children: [_jsx("defs", { children: _jsxs("linearGradient", { "id": id, "x2": "0", "y2": "1", children: [_jsx("stop", { "stopColor": color, "stopOpacity": ".12" }), _jsx("stop", { "offset": ".72", "stopColor": color, "stopOpacity": ".21" }), _jsx("stop", { "offset": "1", "stopColor": color, "stopOpacity": ".29" })] }) }), _jsx("rect", { "x": l, "y": level, "width": w, "height": floor - level, "fill": `url(#${id})` }), floor - level > 45 && w > 155 && _jsx("g", { "transform": `translate(${r - 25} ${level + 12})`, "opacity": ".44", "stroke": color, "strokeWidth": 1.5, "fill": "none", children: _jsx("path", { "d": "M-42 1q10-1 18 0h16m-2 6-14 1M-45 10h-7" }) }), _jsxs("g", { "transform": `translate(${l} ${level})`, children: [_jsx("path", { "d": `M0-4Q4 0 10 0H${w - 9}Q${w - 3} 0 ${w}-4`, "fill": "none", "stroke": color, "strokeWidth": 2.3 }), floor - level > 12 && _jsx("path", { "d": `M5 3h${w * .2}m5 0h7M${w - 9} 4h-16m-6 1h-12`, "stroke": paper, "opacity": ".83", "strokeWidth": 2 })] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */