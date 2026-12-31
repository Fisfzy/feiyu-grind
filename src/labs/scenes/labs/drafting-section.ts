// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/drafting-section.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {sectionAt,travel} from "../../../core/model/lecture/labs/drafting-section.js";
import {clamp,fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Span} from "./cad-paper.js";
import {Stage3D} from "./drafting-stage.js";
import {Pick,print,Txt} from "./p18-ink.js";
import {blue,Drag,ink,muted,paper,PlaceOnAxis,type SceneProps,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Tap} from "./step-paper.js";
type Cut = ReturnType<typeof sectionAt>;
type Drawing = {
    cx: number;
    y: number;
    s: number;
    c: Cut;
    feature: number;
    wait: boolean;
    zh: boolean;
};
const centerline = '12 3 2 3';
/** Outline of a solid cut, with no path over the bore. If only the counterbore
 * opens, join the two shoulders across the continuous lower web. A tangent
 * contributes no empty strip and no artificial seam at the center. */
export function sectionPath(c: Cut, s: number) {
    const bottom = s * (c.h + c.step), level = s * c.step, wide = s * c.length / 2, top = s * c.face;
    const small = s * c.small, large = s * c.large;
    if (!top)
        return `M${-wide} ${bottom}V${level}H${wide}V${bottom}Z`;
    const outside = `M${-wide} ${bottom}V${level}H${-top}V0`;
    const inside = large ? `H${-large}V${level}H${large}V0` : '';
    if (!small)
        return outside + inside + `H${top}V${level}H${wide}V${bottom}Z`;
    return [-1, 1].map(d => `M${d * wide} ${bottom}V${level}H${d * top}V0H${d * large}V${level}H${d * small}V${bottom}Z`).join('');
}
function Elevation({ cx, y, s, c, feature, wait, zh, uid, only }: {
    only: boolean;
    uid: string;
} & Drawing) {
    const mark = useMark(), guess = mark?.value, A = s * c.length / 2, B = s * (wait ? c.boss : c.rear), b = s * c.step, H = b + s * c.h;
    const r = s * c.small, R = s * c.large, shape = sectionPath(c, s);
    const rear = B > 0 ? `M${-A} ${H}V${b}H${-B}V0H${B}V${b}H${A}V${H}Z` : `M${-A} ${H}V${b}H${A}V${H}Z`;
    const path = uid + '-section';
    const ghost = wait ? guess : undefined;
    return _jsxs("g", { "transform": `translate(${cx} ${y})`, children: [_jsx("defs", { children: _jsx("pattern", { "id": path, "width": 4.6 * s, "height": 4.6 * s, "patternUnits": "userSpaceOnUse", children: _jsx("path", { "d": `M-1 1L1 -1M0 ${4.6 * s}L${4.6 * s} 0M${4.6 * s - 1} ${4.6 * s + 1}l2 -2`, "stroke": print, "strokeOpacity": .75, "strokeWidth": 1.1 }) }) }), (!only || wait) && _jsxs("g", { ...spot('draft-rear', zh ? '可见外轮廓' : 'Visible outline'), children: [_jsx("path", { "d": rear, "stroke": wait ? muted : print, "strokeWidth": wait ? 1.4 : 1.85, "fill": print, "fillOpacity": .031, "strokeDasharray": wait ? '4 5' : undefined }), !wait && R > 0 && _jsx("path", { "d": `M${-R} ${b}H${R}`, "stroke": print, "strokeWidth": 1.5 })] }), wait ? _jsx("g", { children: ghost === undefined ? _jsx(Txt, { "x": 0, "y": b + (H - b) / 2 + 8, "w": 74, "text": "?", "size": 26, "c": blue, "bold": true }) : _jsx("path", { "d": `M${-ghost * s / 2} ${b}V${H}M${ghost * s / 2} ${b}V${H}`, "stroke": warm, "strokeWidth": 2, "strokeDasharray": "4 4" }) }) : _jsx(_Fragment, { children: [_jsxs("g", { "data-cut-face": "", ...spot('draft-material', zh ? '剖切面内的实料' : 'Material on the cutting plane'), children: [_jsx("path", { "d": shape, "fill": paper }), _jsx("path", { "d": shape, "fill": feature === 2 ? warm : blue, "fillOpacity": feature === 2 ? .11 : .045 }), _jsx("path", { "data-hatch": "", "d": shape, "fill": `url(#${path})`, "stroke": print, "strokeWidth": 1.85 })] }), [[r, b, H], [R, 0, b]].map(([a, y0, y1], i) => a! > 0 && _jsxs("g", { "key": i, ...spot('draft-width-' + i, i ? (zh ? '沉孔弦宽' : 'Counterbore chord') : (zh ? '小孔弦宽' : 'Bore chord')), children: [_jsx("path", { "d": `M${-a!} ${y0}V${y1}M${a} ${y0}V${y1}`, "fill": "none", "stroke": feature === i ? warm : print, "strokeWidth": feature === i ? 2.6 : 1.85 }), _jsx(Tap, { "x": 0, "y": (y0! + y1!) / 2, "w": Math.max(38, 2 * a! + 12), "h": y1! - y0!, "label": i ? (zh ? '跟踪沉孔' : 'Follow counterbore') : (zh ? '跟踪小孔' : 'Follow bore'), "control": "feature", "at": "keep", "value": i })] })), c.d === 0 && _jsx("path", { "d": `M0 -6V${H + 6}`, "stroke": muted, "strokeWidth": 1.2, "strokeDasharray": centerline }), r > 0 && _jsx(Span, { "x": -r, "y": H + 10, "len": r * 2, "tone": feature === 0 ? warm : print })] }), guess !== undefined && !wait && _jsx("path", { "d": `M${-guess * s / 2} ${H + 3}v13M${guess * s / 2} ${H + 3}v13`, "stroke": warm, "strokeWidth": 2, "strokeDasharray": "2 4" })] });
}
/** A–A on the uncut plan. Its arrows point up the sheet (+y), toward the
 * retained solid. The full line is a touch target, not just the grip. */
function Plan({ cx, y, s, c, feature, wait, zh }: Drawing) {
    const { d, r, R, boss } = c, X = s * c.length / 2, V = s * c.depth / 2;
    const v = -s * d, reach = X + 16, active = feature === 1 ? R : r, chord = s * (feature === 1 ? c.large : c.small);
    const col = feature === 2 ? print : warm;
    const read = (n: number) => {
        const offset = clamp(-n / s, -25, 25);
        const snap = [-boss, -R, -r, -6, 0, r, R, boss].find(t => Math.abs(t - offset) < .85);
        return snap ?? offset;
    };
    return _jsxs("g", { "transform": `translate(${cx} ${y + V})`, ...spot('draft-plan', zh ? '俯视图与剖切位置' : 'Plan and cutting line'), children: [_jsx("rect", { "x": -X, "y": -V, "width": 2 * X, "height": 2 * V, "stroke": print, "strokeWidth": 1.85, "fill": print, "fillOpacity": .038 }), _jsx("circle", { "r": boss * s, "stroke": print, "strokeWidth": 1.85, "fill": print, "fillOpacity": .045 }), [R, r].map((radius, j) => _jsx("circle", { "key": j, "r": radius * s, "stroke": feature === 1 - j ? col : print, "strokeWidth": feature === 1 - j ? 2.35 : 1.75, "fill": paper })), _jsx("path", { "d": `M${-boss * s - 6} 0H${boss * s + 6}M0 ${-V - 3}V${V + 3}`, "stroke": muted, "strokeDasharray": centerline, "strokeWidth": 1.1 }), !wait && feature !== 2 && chord > 0 && Math.abs(d) > 0 && _jsxs("g", { ...spot('draft-triangle', zh ? '半径、偏距与半弦构成直角三角形' : 'Radius, offset and half-chord form a right triangle'), children: [_jsx("path", { "d": `M0 0V${v}H${chord}Z`, "fill": blue, "fillOpacity": .13, "stroke": blue, "strokeWidth": 1.55 }), Math.min(Math.abs(v), chord) > 7 && _jsx("path", { "d": `M0 ${v - Math.sign(v) * 5}h5V${v}`, "stroke": blue, "fill": "none", "strokeWidth": 1.2 })] }), _jsxs("g", { ...spot('draft-plane', 'A–A  d = ' + fmt(d) + ' mm', 'line'), children: [_jsx("path", { "d": `M${-reach} ${v}H${reach}`, "stroke": teal, "strokeWidth": 1.75, "strokeDasharray": centerline }), [-1, 1].map(k => _jsxs("g", { "key": k, children: [_jsx("path", { "d": `M${k * (X - 3)} ${v}H${k * reach}v-20`, "stroke": teal, "fill": "none", "strokeWidth": 2.5 }), _jsx("path", { "d": `M${k * reach} ${v - 21}l-4 10h8Z`, "fill": teal }), _jsx(Txt, { "x": k * (reach + 12), "y": v - 7, "w": 16, "text": "A", "c": teal, "bold": true, "size": 16 })] })), !wait && feature !== 2 && Math.abs(d) <= active && _jsxs("g", { children: [_jsx("path", { "d": `M${-chord} ${v}H${chord}`, "stroke": warm, "strokeWidth": 3 }), [-1, 1].map(k => _jsx("circle", { "key": k, "cx": k * chord, "cy": v, "r": 3.3, "fill": warm, "stroke": paper, "strokeWidth": 1 }))] })] }), !wait && _jsx("g", { "transform": `translate(0 ${v}) scale(${(X + 26) / 19} 1)`, children: _jsx(Drag, { "cx": 0, "cy": 0, "r": 19, "fixed": true, "control": "offset", "at": "end", "value": (_x, b) => read(b + v), "label": zh ? '上下移动 A–A 剖切面' : 'Slide cutting plane A–A vertically' }) })] });
}
function Gauge({ x, y, w, zh }: {
    x: number;
    y: number;
    w: number;
    zh: boolean;
}) {
    const mark = useMark(), g = mark?.value, X = (v: number) => x + w * v / 24;
    return _jsxs("g", { children: [_jsx(Txt, { "x": x + w / 2, "y": y - 28, "w": w + 15, "text": zh ? '小孔开口宽 / mm' : 'Bore opening / mm', "bold": true, "c": blue }), _jsx("path", { "d": `M${x} ${y}h${w}`, "stroke": blue, "strokeWidth": 1.8 }), [0, 6, 12, 18, 24].map(n => _jsxs("g", { "key": n, children: [_jsx("path", { "d": `M${X(n)} ${y}v7`, "stroke": blue, "strokeWidth": 1.6 }), _jsx(Txt, { "x": X(n), "y": y + 25, "size": 15, "w": 30, "text": String(n), "c": blue })] })), g !== undefined && _jsx("circle", { "data-mark": "", "cx": X(g), "cy": y, "r": 7, "stroke": warm, "strokeWidth": 2.4, "fill": paper, ...spot('guess', mark!.describe(g)) }), _jsx(PlaceOnAxis, { "x": x - 12, "y": y - 20, "width": w + 24, "height": 51, "zero": x, "unit": w / 24 })] });
}
export function SectionCut({ p, t, zh, uid, compact, trying, still, paired }: SceneProps) {
    const mark = useMark(), wait = waitingForMark(mark), c = sectionAt(p, wait ? travel : t);
    const s = compact ? 1.98 : 2.36, cx = compact ? 111 : 476, y = compact ? 174 : 44, v = compact ? 272 : 170;
    const feature = p.feature!, only = !!p.mode, d = fmt(c.d, 2);
    const common = { cx, s, c, feature, wait, zh };
    const state = Math.abs(c.d) > c.r ? (zh ? '未切到小孔' : 'Outside bore') : Math.abs(c.d) === c.r ? (zh ? '与小孔相切' : 'Tangent') :
        c.d === 0 ? (zh ? '过孔轴' : 'On axis') : (zh ? '偏心相交' : 'Off axis');
    const depth = `↕ d = ${d} mm`, a = compact ? 312 : 155;
    const numbers = [`⌀${fmt(c.r * 2)} → ${fmt(c.small * 2, 2)}`, `⌀${fmt(c.R * 2)} → ${fmt(c.large * 2, 2)}`, `${fmt(c.area, 1)} mm²`];
    const switches = [zh ? '剖视图' : 'Section', zh ? '断面图' : 'Face only'];
    return _jsx(_Fragment, { children: [_jsx(Stage3D, { "key": paired ? 'pair' : 'one', "x": compact ? 0 : 6, "y": compact ? 1 : 22, "w": compact ? 228 : 304, "h": compact ? 137 : 195, "solid": wait ? { pieces: c.solid.pieces } : c.solid, "selected": feature, "zh": zh, "label": zh ? '阶梯孔与剖切平面' : 'Stepped bore and cutting plane', "trying": trying, "still": still, "tools": compact ? { x: 234, y: 20, w: 162, rows: true } : { x: 4, y: 231, w: 304 } }), _jsx(Txt, { "x": compact ? a : 225, "y": compact ? 144 : 18, "w": 152, "text": depth, "c": teal, "size": 17, "bold": true, "id": "draft-offset" }), _jsx(Txt, { "x": compact ? 113 : 66, "y": compact ? 153 : 18, "w": compact ? 210 : 129, "text": wait ? (zh ? '拖转看孔' : 'Orbit part') : paired && !trying ? '3D' : zh ? '3D · 拖转' : '3D · Orbit', "c": muted, "size": 16 }), _jsx(Elevation, { ...common, "y": y, "only": only, "uid": uid }), _jsx(Plan, { ...common, "y": v }), _jsx(Txt, { "x": compact ? 31 : 365, "y": compact ? 189 : 22, "w": 58, "text": "A\u2013A", "c": teal, "bold": true, "size": 17 }), !wait && switches.map((text, j) => _jsx(Pick, { "key": j, "x": compact ? 271 + 83 * j : 456 + j * 113, "y": compact ? 104 : 22, "w": compact ? 82 : 113, "text": text, "active": p.mode === j, "value": j, "control": "mode", "c": teal })), wait && _jsx(Txt, { "x": compact ? 311 : 523, "y": compact ? 80 : 22, "text": zh ? '从前向后看' : 'Look rearward', "w": compact ? 159 : 200, "c": teal, "bold": true }), !wait && _jsxs("g", { "data-answer": "", children: [numbers.map((text, i) => {
                        const x = compact ? a : [49, 153, 262][i]!, y = compact ? 187 + 36 * i : 267, w = compact ? 171 : [98, 110, 107][i]!;
                        return _jsx("g", { "key": i, ...spot('draft-read-' + i, text), children: _jsx(Pick, { "x": x, "y": y, "w": w, "text": text, "active": feature === i, "value": i, "control": "feature", "c": i === 2 ? blue : warm, "size": compact ? 17 : 16 }) });
                    }), _jsx(Txt, { "x": compact ? a : cx, "y": compact ? 296 : 158, "w": compact ? 165 : 230, "text": state, "c": muted, "size": 16, "id": "draft-state" }), [-25, -c.r, 0, 18].map((n, i) => {
                        const x = compact ? 269 + 85 * (i % 2) : 43 + 77 * i, y = compact ? 337 + 40 * Math.floor(i / 2) : 305;
                        const text = (zh ? ['凸台前', '相切', '过轴', '后移'] : ['Ahead', 'Tangent', 'Axis', 'Behind'])[i]!;
                        return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": x, "y": y, "w": compact ? 77 : 70, "text": text, "bold": c.d === n, "size": 16, "c": c.d === n ? blue : ink }), _jsx(Tap, { "x": x, "y": y - 5, "w": compact ? 84 : 76, "h": 33, "control": "offset", "label": text + ' · ' + fmt(n) + ' mm', "value": n, "at": "end" })] });
                    })] }), wait && _jsx(Gauge, { "x": compact ? 241 : 28, "y": 275, "w": compact ? 143 : 259, "zh": zh }), !wait && mark?.value !== undefined && _jsx("path", { "data-mark": "", "d": `M${cx - mark.value * s / 2} ${y + (c.step + c.h) * s + 6}h${mark.value * s}`, "stroke": warm, "strokeDasharray": "2 4", "strokeWidth": 1.3, ...spot('guess', mark.describe(mark.value)) })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument -- End of generated scene lint override. */