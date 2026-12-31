// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/foundry-litho.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { clipTo,type Interval,waferAt } from "../../../core/model/lecture/labs/foundry-process.js";
import { fmt,type Params } from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { aqua,cu,edge,Engrave, Gauge, Measure, oxide,print,sheet,Slab } from "./foundry-paper.js";
import { blue, Drag, Guide, muted, paper, type SceneProps,seq, spot, Tag, useMark, waitingForMark } from "./paper.js";
import { Label, Tap } from "./step-paper.js";
function Wafer({ v, x, y }: {
    v: SceneProps;
    x: number;
    y: number;
}) {
    const { id, word } = sheet(v);
    return _jsxs("g", { "transform": `translate(${x} ${y}) rotate(-14)`, ...spot('wafer', word('晶圆上取一条截线', 'Section across the wafer')), children: [_jsx("ellipse", { "cy": 4, "rx": 35, "ry": 21, "fill": edge, "stroke": print }), _jsx("ellipse", { "rx": 35, "ry": 21, "fill": oxide, "stroke": print, "strokeWidth": 2 }), _jsx("ellipse", { "rx": 33, "ry": 19.5, "fill": id('mask') }), _jsx("path", { "d": "M-23 9H23", "stroke": "white", "strokeWidth": 5 }), _jsx("path", { "d": "M-23 9H23", "stroke": "#e45232", "strokeWidth": 2.8 }), _jsx("path", { "d": "M-24-11Q-7-21 14-16", "stroke": "white", "fill": "none", "strokeWidth": 2 })] });
}
const fullHalf = (p: Params) => Math.max(p.pad! / 2, p.window! / 2 + Math.abs(p.shift!));
export function Litho(v: SceneProps) {
    const { compact: c, p, t, zh, uid, trying, reference, counterpart } = v;
    const { w, h, word } = sheet(v), mark = useMark(), wait = waitingForMark(mark);
    const a = waferAt(p, wait ? 1.65 : t), z = w / 2, L = c ? 54 : 85, R = w - L;
    // 尺子按原题和当前对比组展开，拖动时固定映射，松手后仍容纳整个窗口。
    const r = 1.42 * Math.max(fullHalf(p), fullHalf(reference ?? p), fullHalf(counterpart ?? p), .9 * p.pad!);
    const u = (R - L) / (2 * r), x = (s: number) => z + s * u;
    const surface: Interval = [-r, r];
    const bySpan = (spans: Interval[], fn: (l: number, w: number, i: number) => React.ReactNode) => clipTo(spans, surface).map(([l, b], i) => fn(x(l), x(b) - x(l), i));
    const top = c ? 71 : 53, filmY = c ? 165 : 126, metalY = filmY + (c ? 64 : 48), mh = c ? 33 : 24;
    const resistH = (c ? 35 : 27) * a.coat, etchedH = (metalY - filmY) * a.etched / p.film!, base = metalY + mh;
    const win = x(p.shift!), left = x(a.window[0]), right = x(a.window[1]);
    const tooEarly = !wait && t < 1, exposing = wait || t >= 1 && t <= 2, ghost = !exposing;
    const title = wait ? word('标出最终露铜的总宽', 'Mark the final exposed width') :
        a.remaining ? word('窗口下还隔着 ', 'Film left under opening ') + fmt(a.remaining) + ' nm' :
            word('露出的铜共 ', 'Exposed copper ') + fmt(a.exposed) + ' nm';
    const windowLabel = word('透光 ', 'Clear ') + fmt(p.window!) + ' nm';
    const where = zh ? `${p.shift! < 0 ? '向左' : '向右'} ${fmt(Math.abs(p.shift!))} nm` : `${fmt(p.shift!)} nm`;
    const layer = (s: string, en: string, y: number) => _jsx(Label, { "text": word(s, en), "x": L / 2 - 1, "y": y + 5, "width": L - 4, "size": c ? 15 : 16, "tone": muted });
    const bottom = base + 9;
    return _jsxs("g", { "data-foundry": "lithography", children: [_jsx(Engrave, { "uid": uid }), !c && _jsx(Wafer, { "v": v, "x": 38, "y": 37 }), _jsxs("g", { ...spot('mask', windowLabel + ' · ' + where), children: [_jsx(Measure, { "x": left, "u": right, "y": top - 10, "label": windowLabel, "room": Math.min(170, 2 * Math.min(win, w - win) - 14) }), _jsxs("g", { "opacity": ghost ? .43 : 1, children: [_jsx(Slab, { "x": L, "y": top, "w": R - L, "h": 9, "tone": "#a7c4fc", "uid": uid }), bySpan(a.shaded, (l, width, k) => _jsx(Slab, { "key": k, "x": l, "w": width, "y": top + 7, "h": 8, "tone": "#395090", "uid": uid, "dot": true }))] }), exposing && _jsxs("g", { children: [_jsx("rect", { "x": left, "width": right - left, "y": top + 9, "height": filmY - resistH - top - 9, "fill": "#ffe287", "opacity": .5 * a.dose }), seq(Math.max(1, Math.floor((right - left) / 13))).map((i, _, all) => {
                                const xx = left + (i + .5) * (right - left) / all.length, y = top + 12 + (filmY - resistH - top - 12) * a.dose;
                                return _jsx("path", { "key": i, "d": `M${xx} ${top + 9}V${y}m-2-4 2 4 2-4`, "stroke": "#e6a128", "strokeWidth": 1.8, "fill": "none" });
                            })] }), _jsx("path", { "d": `M${win - 8} ${top + 5}h16m-12 -4 -4 4 4 4m8-8 4 4-4 4`, "stroke": edge, "fill": "none", "strokeWidth": 1.7 })] }), _jsx("g", { ...spot('mirror', word('下层金属中心', 'Metal centre')), children: _jsx(Guide, { "x": z, "u": z, "y": top + 18, "v": metalY, "color": muted, "width": 1.2 }) }), _jsx(Slab, { "x": L, "y": base, "w": R - L, "h": 9, "uid": uid, "tone": "#517cd9" }), _jsxs("g", { ...spot('metal', word('下层铜线 ', 'Copper wire ') + fmt(p.pad!) + ' nm'), children: [_jsx(Slab, { "x": L, "y": metalY, "w": R - L, "h": mh, "uid": uid, "tone": oxide }), _jsx(Slab, { "x": x(a.pad[0]), "y": metalY, "w": p.pad! * u, "h": mh, "tone": cu, "uid": uid, "bold": true, "dot": true }), p.pad! * u > 52 && _jsx("text", { "x": z, "y": metalY + mh * .71, "fontSize": 16, "fontWeight": 660, "textAnchor": "middle", "className": "dt2-lab-bare", "fill": edge, children: "Cu" })] }), _jsxs("g", { ...spot('oxide', word('开口处剩余介质 ', 'Dielectric remaining ') + fmt(a.remaining) + ' nm'), children: [_jsx(Slab, { "x": L, "y": filmY + etchedH, "w": R - L, "h": metalY - filmY - etchedH, "tone": oxide, "uid": uid, "dot": true }), bySpan(a.protectedBy, (l, b, i) => _jsx(Slab, { "key": i, "x": l, "y": filmY, "w": b, "h": etchedH, "tone": oxide, "uid": uid, "dot": true })), a.etched > 0 && a.remaining > 0 && bySpan(a.holes, (l, b, i) => _jsx("path", { "key": i, "d": `M${l} ${filmY + etchedH}h${b}`, "stroke": blue, "strokeWidth": 3 }))] }), _jsx("g", { ...spot('resist', word(p.negative ? '负胶' : '正胶', p.negative ? 'Negative resist' : 'Positive resist')), children: [a.clear, a.shaded].map((section, j) => {
                    const h = resistH * (p.negative === j ? 1 - a.developed : 1);
                    return _jsx("g", { "key": j, children: bySpan(section, (l, b, i) => _jsxs("g", { "key": i, children: [_jsx(Slab, { "x": l, "w": b, "y": filmY - h, "h": h, "uid": uid, "tone": aqua }), j === 0 && h > 0 && _jsx("rect", { "x": l, "y": filmY - h, "height": h, "width": b, "fill": "#fee39b", "opacity": a.dose * .86 })] })) });
                }) }), _jsx("g", { "stroke": exposing ? '#cf8c29' : muted, "fill": "none", "opacity": tooEarly ? .32 : .8, children: [left, right].map((n, i) => _jsx("path", { "key": i, "d": `M${n} ${top + 16}V${metalY}`, "strokeWidth": 1.45, "strokeDasharray": "4 5" })) }), bySpan(a.hits, (l, b, i) => _jsxs("g", { "key": i, ...spot('exposed-' + i, word('露铜 ', 'Exposed ') + fmt(b / u) + ' nm'), children: [_jsx("path", { "d": `M${l} ${metalY}h${b}`, "stroke": paper, "strokeWidth": 7 }), _jsx("path", { "d": `M${l} ${metalY}h${b}`, "stroke": blue, "strokeWidth": 4 })] })), c && layer('掩模', 'Mask', top + 5), resistH > 11 && layer('胶', 'PR', filmY - .5 * resistH), !wait && t >= 3 && _jsx(Label, { "x": w / 2, "y": (top + filmY - resistH + 20) / 2, "width": w - 2 * L, "text": (p.negative ? word('暗区开口', 'Open in dark') : word('亮区开口', 'Open in light')) + '  ·  ' + word('刻入 ', 'Depth ') + fmt(a.etched) + ' nm', "tone": print, "size": 16, "id": "depth" }), layer('介质', 'Film', .5 * (filmY + metalY)), layer('金属', 'M1', metalY + mh / 2), _jsx(Label, { "x": w - L / 2, "y": (filmY + metalY) / 2 - 3, "text": fmt(p.film!), "width": L - 3, "size": 16, "tone": muted }), _jsx(Tag, { "x": w - L / 2, "y": (filmY + metalY) / 2 + 14, "color": muted, "size": 14, children: "nm" }), _jsx(Label, { "x": w - L / 2, "y": top + 6, "text": word(p.negative ? '负胶' : '正胶', p.negative ? '− PR' : '+ PR'), "tone": print, "width": L - 3, "size": 17, "strong": true }), _jsx(Measure, { "x": x(a.pad[0]), "u": x(a.pad[1]), "y": bottom + 8, "label": fmt(p.pad!) + ' nm', "below": true }), (trying || wait) && _jsxs("g", { children: [_jsx(Label, { "text": where, "x": w - L / 2 - 12, "y": c ? 19 : 20, "width": c ? 102 : 114, "tone": muted, "size": 15 }), trying && _jsxs("g", { children: [_jsx("path", { "d": `M${R + 9} ${top + 14}H${w - 8}`, "stroke": blue, "strokeWidth": 2, "strokeDasharray": "3 3" }), _jsx(Tap, { "control": "negative", "value": 1 - p.negative!, "x": w - L / 2, "y": top + 3, "w": L - 5, "at": "keep", "label": word('切换正胶和负胶', 'Switch resist tone') })] })] }), _jsx(Gauge, { "x": c ? 59 : 98, "u": w - (c ? 38 : 98), "y": h - 32, "max": p.pad!, "unit": "nm", "zh": zh, "title": title, "actual": wait ? undefined : a.exposed }), !wait && _jsx(Drag, { "cx": win, "cy": top + 4, "r": 28, "fixed": true, "control": "shift", "at": "keep", "value": n => (n - z) / u, "label": word('水平移动透光窗口', 'Shift the projected window') })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */