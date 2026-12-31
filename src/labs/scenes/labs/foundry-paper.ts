// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/foundry-paper.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { fmt } from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { blue, Guide, ink, muted, paper, PlaceOnAxis, type SceneProps,spot, Tag, useMark, warm } from "./paper.js";
import { Label } from "./step-paper.js";
export const print = 'var(--lab-print)', edge = '#193779', cu = '#ef9860', aqua = '#63c6b0', oxide = '#bdd9fe';
export function sheet({ compact, pairHeight, uid, zh }: SceneProps) {
    const w = compact ? 400 : 640, h = pairHeight ?? (compact ? 400 : 320);
    return { w, h, id: (key: string) => `url(#${uid}-${key})`, word: (cn: string, en: string) => zh ? cn : en };
}
export function Engrave({ uid }: {
    uid: string;
}) {
    return _jsxs("defs", { children: [_jsx("pattern", { "id": uid + '-dots', "width": "5", "height": "5", "patternUnits": "userSpaceOnUse", "patternTransform": "rotate(22)", children: _jsx("circle", { "cx": "1.2", "cy": "1.2", "r": ".98", "fill": edge, "opacity": ".58" }) }), _jsx("pattern", { "id": uid + '-hatch', "width": "6", "height": "7", "patternUnits": "userSpaceOnUse", "patternTransform": "rotate(35)", children: _jsx("path", { "d": "M1 0V7", "stroke": edge, "opacity": ".44", "strokeWidth": "1.4" }) }), _jsx("pattern", { "id": uid + '-grain', "width": "16", "height": "14", "patternUnits": "userSpaceOnUse", children: _jsx("path", { "d": "M2 3h1m6 5h.8m4 5h.4M5 12h.4", "stroke": "white", "opacity": ".47", "strokeWidth": "1.1" }) }), _jsxs("pattern", { "id": uid + '-mask', "width": "10", "height": "10", "patternUnits": "userSpaceOnUse", children: [_jsx("path", { "d": "M0 10V0H10", "fill": "none", "stroke": edge, "strokeWidth": "1.2" }), _jsx("path", { "d": "M2 3h4v4", "fill": "none", "stroke": "white", "opacity": ".68", "strokeWidth": "1" })] })] });
}
/** 晶圆截面的前表面。纹理只分材料，不承担读数。 */
export function Slab({ x, y, w, h, uid, tone, bold = false, dot = false }: {
    x: number;
    y: number;
    w: number;
    h: number;
    uid: string;
    tone: string;
    bold?: boolean;
    dot?: boolean;
}) {
    if (w <= 0 || h <= 0)
        return null;
    const rect = { x, y, width: w, height: h }, shade = Math.min(h * .4, 9);
    return _jsxs("g", { children: [_jsx("rect", { ...rect, "fill": tone }), _jsx("rect", { ...rect, "fill": `url(#${uid}-grain)` }), _jsx("rect", { ...rect, "y": y + h - shade, "height": shade, "fill": `url(#${uid}-${dot ? 'dots' : 'hatch'})`, "opacity": bold ? .92 : .49 }), h > 6 && w > 7 && _jsx("path", { "d": `M${x + 3} ${y + 2.8}h${w - 6}`, "stroke": "white", "strokeWidth": 1.6, "opacity": ".72" }), _jsx("rect", { ...rect, "fill": "none", "stroke": edge, "strokeWidth": Math.min(w, h, bold ? 2 : 1.3) })] });
}
export function Measure({ x, u, y, label, room = 150, tone = print, below = false }: {
    x: number;
    u: number;
    y: number;
    label: string;
    room?: number;
    tone?: string;
    below?: boolean;
}) {
    return _jsxs("g", { children: [_jsx("path", { "d": `M${x} ${y - 5}v10m0-5H${u}m0-5v10`, "fill": "none", "stroke": tone, "strokeWidth": 1.5 }), Math.abs(u - x) > 18 && [x, u].map((a, i) => _jsx("path", { "key": i, "d": `M${a} ${y}l${i ? -6 : 6} -3v6Z`, "fill": tone })), _jsx(Label, { "text": label, "x": (x + u) / 2, "y": y + (below ? 21 : -9), "width": room, "tone": tone, "size": 17, "strong": true })] });
}
/** 学生放下的三角保留在原单位轴上，实心圆只在确实到达终点后出现。 */
export function Gauge({ x, u, y, max, unit, actual, zh, title }: {
    x: number;
    u: number;
    y: number;
    max: number;
    unit: string;
    actual?: number | undefined;
    zh: boolean;
    title: string;
}) {
    const mark = useMark(), scale = (u - x) / max, value = mark?.value;
    return _jsxs("g", { children: [_jsx(Guide, { "x": x, "u": u, "y": y, "v": y, "dash": false, "color": muted }), [0, .25, .5, .75, 1].map(f => _jsxs("g", { "key": f, children: [_jsx("path", { "d": `M${x + f * (u - x)} ${y - 4}v10`, "stroke": muted, "strokeWidth": 1.5 }), _jsx(Label, { "text": fmt(max * f, 3), "x": x + f * (u - x), "y": y + 25, "size": 16, "width": (u - x) / 4 - 3, "tone": muted })] })), _jsx(Tag, { "x": x - 12, "y": y + 6, "color": muted, "size": 16, "anchor": "end", children: unit }), _jsx(Label, { "x": (u + x) / 2, "y": y - 23, "text": title, "width": u - x - 7, "size": 18, "strong": true, "tone": actual === undefined ? ink : blue, "id": "width" }), actual !== undefined && _jsxs("g", { ...spot('result', title), children: [_jsx(Guide, { "x": x, "u": x + scale * actual, "y": y, "v": y, "width": 4.3, "dash": false, "color": blue }), _jsx("circle", { "cx": x + scale * actual, "cy": y, "r": 6, "stroke": paper, "strokeWidth": 2, "fill": blue })] }), value !== undefined && _jsx("g", { ...spot('mine', (zh ? '你标的宽度 ' : 'Your width ') + fmt(value) + ' ' + unit), children: _jsx("path", { "d": `M${x + scale * value} ${y - 4}l-7 -12h14Z`, "stroke": paper, "strokeWidth": 1.4, "fill": warm }) }), _jsx(PlaceOnAxis, { "x": x - 20, "y": y - 35, "width": u - x + 40, "height": 66, "zero": x, "unit": scale })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */