// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/silicon-pnfield.tsx.
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import {abrupt,halfSpan} from "../../../core/model/lecture/labs/silicon-pnfield.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {navy,Wire} from "./devices-paper.js";
import {Arrow,blue,Drag,faint,Guide,muted,paper,Pin,PlaceOnAxis,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {DotCharge,Grain,Wafer} from "./silicon-paper.js";
import {Label,Tap} from "./step-paper.js";
type Depletion = ReturnType<typeof abrupt>;
const span = 374, center = 197;
const number = (v: number, d = 3) => fmt(v, d).replace('-', '−');
const biasText = (v: number) => (v > 0 ? '+' : '') + number(v) + ' V';
function Bias({ a, trying, zh }: {
    a: Depletion;
    trying: boolean;
    zh: boolean;
}) {
    const l = center - 56, x = l + 112 * (a.bias + .8) / 1.2;
    return _jsxs("g", { children: [[true, false].map(p => {
                const key = p ? 'na' : 'nd', v = p ? a.na : a.nd, tone = p ? warm : blue, cx = center + (p ? -136 : 136);
                return _jsxs("g", { "key": key, children: [_jsx(Label, { "x": cx, "y": 19, "text": (p ? 'p · NA ' : 'n · ND ') + fmt(v), "width": 113, "size": 17, "tone": tone, "strong": true, "id": key }), _jsx(Tag, { "x": cx, "y": 40, "size": 15, "color": muted, children: "\u00D710\u00B9\u2076 cm\u207B\u00B3" }), trying && _jsx(_Fragment, { children: [_jsx(Guide, { "x": cx - 22, "y": 24, "u": cx + 22, "v": 24, "dash": false, "color": tone, "width": 1.8 }), _jsx(Tap, { "x": cx, "y": 24, "w": 108, "h": 45, "control": key, "value": v === 4 ? 1 : 4, "at": "keep", "label": (p ? 'NA = ' : 'ND = ') + (v === 4 ? 1 : 4) + ' ×10¹⁶ cm⁻³' })] })] });
            }), _jsx(Label, { "x": center, "y": 19, "size": 17, "text": 'Va = ' + biasText(a.bias), "width": 146, "strong": true, "tone": navy, "id": "bias" }), _jsx(Wire, { "d": `M${l} 36h112 M${l + 112 * 2 / 3} 32v8`, "tone": muted, "width": 1.6 }), _jsx(Pin, { "x": x, "y": 36, "r": 6, "color": blue, "id": "applied", "word": 'Vp − Vn = ' + biasText(a.bias) }), trying && _jsx(Drag, { "cx": x, "cy": 36, "r": 18, "fixed": true, "at": "end", "control": "bias", "label": zh ? '外加偏压' : 'Applied bias', "value": px => 1.2 * (px - l) / 112 - .8 })] });
}
// 离子位置只取决于固定的掺杂，偏压改变时由两条边界依次露出。两面用同一份面密度。
function FixedIons({ a, left, scale }: {
    a: Depletion;
    left: boolean;
    scale: number;
}) {
    const sign = left ? -1 : 1, d = left ? a.na : a.nd, tone = left ? warm : blue;
    const perPixel = Math.max(a.na, a.nd) / scale, pad = 5.5 * perPixel;
    // 窄侧放不下正负号时，用引线标出这对等量电荷，保留两侧实际宽度。
    const first = Math.min(.097, .097 * Math.sqrt(Math.min(a.na, a.nd)));
    if (a.fixed < first + pad || first < pad) {
        const width = scale * a.fixed / d, x = center + sign * width / 2;
        const label = width < 100 ? center + sign * (width + 36) : x + sign * 31;
        return _jsxs("g", { children: [_jsx(Wire, { "d": `M${x} 69l${sign * 11} -7H${label - sign * 16}`, "width": 1.6, "tone": tone }), _jsx("circle", { "cx": x, "cy": 69, "r": 1.9, "fill": tone }), _jsx(Tag, { "x": label, "y": 68, "size": 16, "color": tone, "strong": true, children: left ? '−Q' : '+Q' })] });
    }
    return _jsx("g", { children: seq(5).map(i => {
            const index = first + Math.max(.19, 10 * perPixel) * i, x = center + scale * sign * index / d;
            return index + pad > a.fixed ? null : _jsx("g", { "key": i, children: [67, 99].map(y => _jsx(Wire, { "key": y, "d": `M${x - 3.4} ${y}h6.8` + (left ? '' : `M${x} ${y - 3.4}v6.8`), "tone": tone, "width": 2.15 })) });
        }) });
}
function Junction({ a, uid, zh, trying, peakBound, half }: {
    a: Depletion;
    uid: string;
    zh: boolean;
    trying: boolean;
    peakBound: number;
    half: number;
}) {
    const scale = span / (2 * half), X = (x: number) => center + x * scale;
    const m = useMark(), hide = waitingForMark(m), x1 = X(-a.xp), x2 = X(a.xn), l = X(-half), r = X(half);
    const base = 172, tip = base - 55 * a.peak / peakBound, edge = uid + '-silicon';
    const text = zh ? '耗尽区' : 'Depletion region';
    return _jsxs("g", { children: [_jsxs(Wafer, { "x": l, "y": 51, "w": span, "h": 64, "uid": uid, "depth": 6, children: [_jsx("rect", { "x": l, "y": 52, "width": span / 2, "height": 62, "fill": warm, "opacity": .13 }), _jsx("rect", { "x": center, "y": 52, "width": span / 2, "height": 62, "fill": blue, "opacity": .13 }), _jsx(Grain, { "id": edge, "pitch": 7 }), _jsx("rect", { "x": l + 1, "y": 52, "width": span - 2, "height": 62, "fill": `url(#${edge})` }), !hide && _jsxs("g", { ...spot('depletion', `${text}  ${number(a.width, 4)} μm`), children: [_jsx("rect", { "x": x1, "y": 52, "width": x2 - x1, "height": 62, "fill": paper }), _jsx(FixedIons, { "a": a, "left": true, "scale": scale }), _jsx(FixedIons, { "a": a, "left": false, "scale": scale }), _jsx(Wire, { "d": `M${x1} 52V115M${x2} 52V115`, "tone": teal })] }), _jsx(Guide, { "x": center, "y": 51, "u": center, "v": 115, "width": 1.6, "color": navy })] }), hide ? _jsxs("g", { children: [_jsx(Guide, { "x": center, "y": 144, "u": r, "v": 144, "color": navy, "dash": false }), [0, half / 2, half].map(x => _jsxs("g", { "key": x, children: [_jsx(Guide, { "x": X(x), "u": X(x), "y": 138, "v": 149, "color": navy, "dash": false }), _jsx(Tag, { "x": X(x), "y": 169, "size": 16, children: x })] })), _jsx(Label, { "x": 94, "y": 151, "text": "xn = ? \u03BCm", "width": 150, "size": 19, "tone": blue, "id": "output" }), _jsx(Label, { "x": center, "y": 212, "text": zh ? '从结面向右标出耗尽区边界' : 'Mark the n edge to the right of the junction', "width": 366, "size": 18, "tone": blue })] }) : _jsx(_Fragment, { children: [[x1, x2].map(x => _jsxs("g", { "key": x, children: [_jsx(Guide, { "x": x, "u": x, "y": 114, "v": 138, "color": teal }), _jsx(Guide, { "x": x, "u": x, "y": 163, "v": base, "color": teal })] })), _jsx(Tag, { "x": x1 - 12, "y": 137, "color": navy, "size": 16, "strong": true, children: "E" }), _jsx(Arrow, { "x1": x2 - 4, "x2": x1 + 4, "y1": 132, "y2": 132, "color": navy, "width": 2.6 }), _jsx(Label, { "x": 100, "y": 157, "text": 'xp ' + number(a.xp, 4) + ' μm', "width": 169, "size": 17, "id": "xp", "tone": warm, "strong": true }), _jsx(Label, { "x": 294, "y": 157, "text": 'xn ' + number(a.xn, 4) + ' μm', "width": 169, "size": 17, "id": "output", "tone": blue, "strong": true }), _jsx(Guide, { "x": l, "u": r, "y": base, "v": base, "color": faint, "dash": false }), _jsx(Guide, { "x": center, "u": center, "y": base - 5, "v": tip, "color": muted }), _jsx("path", { "d": `M${x1} ${base}L${center} ${tip} ${x2} ${base}Z`, "fill": teal, "fillOpacity": .16 }), _jsx("path", { "d": `M${l} ${base}H${x1}L${center} ${tip} ${x2} ${base}H${r}`, "stroke": teal, "fill": "none", "strokeWidth": 2.7, ...spot('curve', zh ? '电场的空间分布' : 'Electric field profile') }), _jsx(Tag, { "x": l + 2, "y": base + 19, "size": 15, "color": muted, "anchor": "start", children: "0" }), _jsx(Pin, { "x": center, "y": tip, "r": 5.1, "word": 'E(0) = ' + number(a.peak, 2) + ' kV/cm', "id": "peak", "color": teal }), _jsx(Pin, { "x": x2, "y": 83, "r": trying ? 7.2 : 4.9, "word": `xn = ${number(a.xn, 4)} μm`, "id": "operating", "color": teal }), trying && _jsx(Drag, { "cx": x2, "cy": 83, "r": 23, "control": "bias", "at": "end", "fixed": true, "label": zh ? '拖动 n 侧边界' : 'Drag the n edge', "value": px => a.biasAtN((px - center) / scale) }), _jsx(Label, { "x": 93, "y": 231, "width": 177, "size": 16, "text": 'E(0) ' + number(a.peak, 2) + ' kV/cm', "tone": teal, "id": "field" }), _jsx(Label, { "x": 300, "y": 231, "width": 175, "size": 17, "text": (zh ? '势垒 ' : 'Barrier ') + number(a.barrier) + ' V', "tone": navy, "id": "barrier" }), _jsx(Label, { "x": 132, "y": 258, "width": 251, "size": 18, "strong": true, "text": 'W = xp + xn = ' + number(a.width, 4) + ' μm', "id": "width" }), _jsx(Label, { "x": 328, "y": 258, "width": 129, "size": 16, "tone": muted, "text": `x (±${half} μm)`, "id": "scale" })] }), m?.value !== undefined && _jsxs("g", { ...spot('guess', m.describe(m.value)), children: [_jsx(Guide, { "x": X(m.value), "y": 46, "u": X(m.value), "v": 135, "color": warm, "width": 2.2 }), _jsx("circle", { "data-mark": "", "cx": X(m.value), "cy": 83, "r": 10, "fill": "none", "stroke": warm, "strokeWidth": 2.5, "strokeDasharray": "4 4" })] }), m?.phase === 'done' && _jsx("circle", { "cx": x2, "cy": 83, "r": 5, "fill": teal, "data-answer": "" }), _jsx(PlaceOnAxis, { "x": center - 5, "y": 48, "width": span / 2 + 10, "height": 124, "zero": center, "unit": scale })] });
}
function Directions({ a, zh, tight }: {
    a: Depletion;
    zh: boolean;
    tight: boolean;
}) {
    const w = tight ? 400 : 235, mid = tight ? 88 : 53;
    const balance = zh ? '扩散与漂移平衡' : 'Balanced';
    const reason = a.flow > 0 ? (zh ? '扩散占优' : 'Diffusion dominates') : a.flow < 0 ? (zh ? '漂移占优' : 'Drift dominates') : balance;
    const result = a.flow === 0 ? '0' : a.flow > 0 ? 'p → n' : 'n → p';
    return _jsxs("g", { children: [[true, false].map(e => {
                const y = e ? 52 : 86, c = e ? blue : warm;
                return _jsxs("g", { "key": String(e), children: [_jsx(DotCharge, { "x": tight ? 24 : 16, "y": y, "r": 8, "tone": c, "positive": !e, "open": !e }), _jsx(Tag, { "x": tight ? 57 : 41, "y": y + 5, "color": c, "size": 16, children: e ? 'e⁻' : 'h⁺' }), [true, false].map(diff => {
                            const x = mid + (w - mid) * (diff ? .236 : .736), dir = e === diff ? -1 : 1;
                            const d = tight ? 46 : 29, lit = !a.flow || diff === (a.flow > 0);
                            return _jsxs("g", { "key": String(diff), "opacity": lit ? 1 : .55, children: [e && _jsx(Label, { "x": x, "y": 24, "width": (w - mid) * .48, "size": 17, "strong": lit, "text": diff ? (zh ? '扩散' : 'Diffusion') : (zh ? '漂移' : 'Drift'), "tone": lit ? navy : muted }), _jsx("g", { ...spot((e ? 'e' : 'h') + (diff ? 'Diff' : 'Drift'), (e ? 'e⁻ ' : 'h⁺ ') + (dir > 0 ? 'p → n' : 'n → p')), children: _jsx(Arrow, { "x1": x - dir * d, "x2": x + dir * d, "y1": y, "y2": y, "color": c, "width": lit ? 3.1 : 2 }) })] });
                        })] });
            }), _jsx(Label, { "x": tight ? 101 : w / 2, "y": tight ? 119 : 144, "width": tight ? 188 : w - 8, "size": 17, "text": reason, "tone": navy, "strong": true }), _jsx(Label, { "x": tight ? 293 : w / 2, "y": tight ? 119 : 180, "width": tight ? 196 : w - 4, "size": 18, "text": (zh ? '净电流 ' : 'Net current ') + result, "tone": teal, "strong": true, "id": "flow" })] });
}
export function PnField({ p, t, compact, zh, trying, uid, counterpart }: SceneProps) {
    const hide = waitingForMark(useMark()), a = abrupt(p, hide ? 6 : t);
    const peakBound = Math.max(-abrupt(p, 0).peak, counterpart ? -abrupt(counterpart, 0).peak : 0);
    const half = Math.max(halfSpan(p), counterpart ? halfSpan(counterpart) : 0);
    return _jsxs("g", { children: [_jsxs("g", { "transform": compact ? 'translate(0 0)' : 'translate(1 25)', children: [_jsx(Bias, { "a": a, "zh": zh, "trying": !!trying }), _jsx(Junction, { "a": a, "zh": zh, "uid": uid, "trying": !!trying, "peakBound": peakBound, "half": half })] }), hide ? _jsxs("g", { "transform": compact ? 'translate(200 286)' : 'translate(518 109)', children: [_jsx(Tag, { "x": 0, "y": 0, "size": 18, "strong": true, "color": navy, children: "Si \u00B7 300 K" }), _jsx(Tag, { "x": 0, "y": 31, "size": 17, children: "ni = 10\u00B9\u2070 cm\u207B\u00B3" }), _jsx(Tag, { "x": 0, "y": 60, "size": 17, children: "\u03B5Si = 11.7 \u03B5\u2080" })] }) : _jsx("g", { "transform": compact ? 'translate(0 269)' : 'translate(401 67)', children: _jsx(Directions, { "a": a, "tight": !!compact, "zh": zh }) })] });
}
