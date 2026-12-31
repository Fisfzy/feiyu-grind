// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/algebra-limits.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {limitTest,powerText} from "../../../core/model/lecture/labs/algebra-limits.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Measure} from "./m17-measure.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,poly,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,plane,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
export { Measure };
// 两个横轴分别是位置和次数，纵轴共用误差尺。橙点取同一轮的见证点，或缩短区间后的右端。
export function Uniform({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = limitTest(p, t), eps = p.eps!;
    const top = compact ? 89 : 69, base = compact ? 218 : 183;
    const A = plane(w, h, 0, 1, 0, 1, { left: compact ? 34 : 45, right: w * .543, top, bottom: h - base });
    const N = Math.max(p.n!, counterpart?.n ?? 1), B = plane(w, h, 1, Math.max(2, N), 0, 1, { left: w * .588, right: 32, top, bottom: h - base });
    const { X, Y } = A, move = a.b === 1, outside = a.x > a.b;
    const same = !move && a.x === a.b;
    const near = 1 - a.witness < 1e-5 ? '1 − ' + clean(1 - a.witness, 3) : clean(a.witness, 6);
    const ref = move ? (zh ? '移动 x ≈ ' : 'Moving x ≈ ') + near :
        same ? (zh ? '两条线重合' : 'Curves coincide') : (zh ? '右端 x = ' : 'End x = ') + clean(a.b, 6);
    const fixed = (zh ? '固定 x = ' : 'Fixed x = ') + clean(a.x, 6);
    const point = outside ? (zh ? '区间外' : 'Outside') : a.x === 1 ? '0' : powerText(a.x, a.n);
    const value = move ? clean(a.value, 7) : powerText(a.b, a.n);
    const bound = move ? (zh ? '上确界 1' : 'Sup 1') : '[0, ' + clean(a.b, 6) + ']';
    const verdict = a.pass ? (zh ? '整段低于 ε' : 'All below ε') : move ?
        (zh ? '左侧仍有点超过 ε' : 'Some point left of 1 exceeds ε') : a.equal ?
        (zh ? '右端误差 = ε，未通过' : 'Error at b = ε · not below ε') : (zh ? '右端误差 > ε' : 'Error at b > ε');
    const x0 = X(a.x), y0 = Y(outside ? 0 : a.error), x1 = X(a.witness), y1 = Y(a.value);
    const border = Y(eps), k = B.X(a.n), mid = (A.r + B.l) / 2;
    const m = Math.min(180, a.n - 1), numbers = m ? seq(m + 1).map(j => 1 + Math.round(j * (a.n - 1) / m)) : [1];
    const series = (marker: boolean) => numbers.map(i => {
        const v = marker ? (move ? a.value : a.b ** i) : a.x === 1 ? 0 : a.x ** i;
        return B.X(i) + ',' + Y(v);
    }).join(' ');
    const legend = compact ? 274 : 225, fmt = zh ? '误差 ' : 'Error ';
    const fixedValue = outside ? point : same ? (zh ? '就在右端' : 'At right end') : fmt + point;
    const altValue = move ? fmt + value : (zh ? '上确界 ' : 'Sup ') + value;
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .147, "y": 22, "width": w * .27, "text": 'n = ' + a.n, "size": 17, "strong": true, "id": "power" }), _jsx(Label, { "x": w * .458, "y": 22, "width": w * .32, "text": 'ε = ' + eps, "tone": teal, "size": 17, "strong": true }), _jsx(Label, { "x": w * .815, "y": 22, "width": w * .34, "text": bound, "tone": ink, "size": 17, "id": "sup" }), _jsx(Label, { "x": (A.l + A.r) / 2, "y": top - 15, "width": A.r - A.l + 30, "text": zh ? '换位置 x，看误差' : 'Error vs. position x', "tone": muted, "size": 16 }), _jsx(Label, { "x": (B.l + B.r) / 2, "y": top - 15, "width": B.r - B.l + 38, "text": zh ? '加大 n，看误差' : 'Error vs. power n', "tone": muted, "size": 16 }), [A, B].map((g, j) => _jsxs("g", { "key": j, children: [_jsx("rect", { "x": g.l, "y": border, "width": j ? g.r - g.l : X(a.b) - A.l, "height": base - border, "fill": teal, "fillOpacity": .16 }), _jsx(Guide, { "x": g.l, "y": base, "u": g.r, "v": base, "dash": false }), _jsx(Guide, { "x": g.l, "y": top, "u": g.l, "v": base, "dash": false }), _jsx(Guide, { "x": g.l, "y": top, "u": g.r, "v": top, "color": faint }), _jsx(Guide, { "x": g.l, "y": Y(.5), "u": g.r, "v": Y(.5), "color": faint })] })), _jsx(Guide, { "x": A.l, "y": border, "u": B.r, "v": border, "color": teal, "width": 1.9 }), Math.min(base - border, border - top) > 11 && _jsx(Tag, { "x": mid, "y": border + 4, "color": teal, "size": 16, children: "\u03B5" }), [0, .5, 1].map(v => _jsxs("g", { "key": v, children: [_jsx(Tag, { "x": A.l - 19, "y": Y(v) + 5, "color": muted, "size": 15, children: v }), _jsx(Tag, { "x": X(v), "y": base + 22, "color": muted, "size": 15, children: v })] })), N > 1 ? [1, N].map(v => _jsx(Label, { "x": B.X(v), "y": base + 22, "width": 60, "key": v, "text": String(v), "tone": muted, "size": 15 })) : _jsx(Tag, { "x": B.l, "y": base + 22, "color": muted, "size": 15, children: "1" }), _jsx("rect", { "x": X(a.b), "y": top, "width": X(1) - X(a.b), "height": base - top, "fill": muted, "opacity": .12 }), _jsx("polyline", { "points": poly(148, f => { const x = a.b * (1 - (1 - f) ** 5); return [X(x), Y(x ** a.n)]; }), "fill": "none", "stroke": blue, "strokeWidth": 2.5, ...spot('curve', (zh ? '位置误差' : 'Error at x') + ' · n = ' + a.n, 'line') }), _jsx(Guide, { "x": x1, "y": base, "u": x1, "v": y1, "color": warm }), _jsx(Pin, { "id": "bound", "x": x1, "y": y1, "color": warm, "word": ref + ' · ' + value, "r": 7 }), _jsx(Pin, { "id": "fixed", "x": x0, "y": y0, "color": outside ? muted : blue, "outline": true, "word": fixed + ' · ' + point, "r": 8 }), move && _jsx(_Fragment, { children: [_jsx("circle", { "cx": X(1), "cy": top, "r": 5.2, "fill": paper, "stroke": blue, "strokeWidth": 2.2 }), _jsx("circle", { "cx": X(1), "cy": base, "r": 4.5, "fill": blue })] }), !outside && Math.hypot(x1 - x0, y1 - y0) < 13 && _jsx("circle", { "cx": x1, "cy": y1, "r": 4, "fill": warm }), _jsx(Drag, { "cx": x0, "cy": y0, "label": fixed, "value": A.u, "control": "x", "at": "keep" }), _jsx(Guide, { "x": k, "y": top, "u": k, "v": base, "color": muted }), !outside && _jsx("polyline", { "points": series(false), "stroke": blue, "strokeWidth": 3.1, "fill": "none" }), _jsx("polyline", { "points": series(true), "stroke": warm, "strokeDasharray": "6 4", "strokeWidth": 2.6, "fill": "none" }), !outside && _jsx("circle", { "cx": k, "cy": y0, "r": 6.8, "fill": paper, "stroke": blue, "strokeWidth": 2.6 }), _jsx("circle", { "cx": k, "cy": y1, "r": 4.3, "fill": warm }), p.n! > 1 && _jsx(Drag, { "cx": k, "cy": y1, "control": "time", "value": x => 6 * (B.u(x) - 1) / (p.n! - 1) }), [fixed, ref].map((label, j) => {
                const y = legend + (compact ? 33 : 25) * j, color = j ? warm : outside ? muted : blue;
                return _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": w * .03, "y": y - 5, "u": w * .106, "v": y - 5, "dash": !!j, "color": color, "width": 2.6 }), _jsx(Label, { "x": w * .362, "y": y, "width": w * .494, "text": label, "size": 17, "tone": color }), _jsx(Label, { "x": w * .802, "y": y, "width": w * .38, "text": j ? altValue : fixedValue, "size": 17, "tone": color, "strong": true, "id": j ? 'witness' : 'point' })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 49, "width": w - 10, "size": 16, "strong": true, "tone": a.pass ? teal : ink, "id": "uniform", "text": (move && a.x !== 1 ? (zh ? 'x = 1 处误差为 0' : 'Error at 1 is 0') + ' · ' : '') + verdict }), [1, .8, .95].map((b, j) => {
                const x = w * (j + .5) / 3, on = b === a.b;
                return _jsxs("g", { "key": b, children: [_jsxs(Tag, { "x": x, "y": h - 16, "color": on ? blue : muted, "size": 17, "strong": on, children: ["[0, ", b, "]"] }), on && _jsx(Guide, { "x": x - 16, "y": h - 8, "u": x + 16, "v": h - 8, "color": blue, "dash": false, "width": 2.3 }), _jsx(Tap, { "x": x, "y": h - 21, "w": w / 3, "h": 40, "label": 'b = ' + b, "control": "upper", "value": b, "at": "keep" })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument -- End of generated scene lint override. */