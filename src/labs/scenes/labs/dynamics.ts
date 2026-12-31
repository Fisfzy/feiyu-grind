// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/dynamics.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {kernel,membrane} from "../../../core/model/lecture/labs/dynamics.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Fractal,Logistic} from "./dynamics-map.js";
import {Portrait} from "./m17-orbit.js";
import {amber,blue,Drag,faint,Guide,ink,muted,paper,Pin,poly,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,FreePoint,plane,space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
const power = (n: string) => '10' + n.replace(/[-0-9]/g, x => x === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(x)]!);
const scientific = (s: string) => s.replace(/^([.0-9]+)e(-?\d+)$/, (_, a: string, b: string) => a + ' × ' + power(b));
// 两幅图共用米尺。先在对数域取纵坐标，避开很小的正数在 exp 后被舍成零。
function Heat({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = kernel(p, t), both = counterpart ? [p, counterpart] : [p];
    const L = Math.max(...both.map(q => Math.max(Math.abs(q.x!) * 1.25, 4 * Math.sqrt(q.kappa! * q.timepoint!))));
    const top = compact ? 71 : 62, mid = compact ? 172 : 128, low = compact ? 227 : 179, z = h - (compact ? 91 : 78);
    const g = plane(w, h, -L, L, 0, 1, { top, bottom: h - mid, left: compact ? 70 : 76, right: 39 });
    const { X, Y } = g, x = X(a.x), y = Y(a.relative(a.x));
    const desc = scientific(a.density) + (a.density === 'δ' ? '' : ' J/m');
    const label = 'x = ' + clean(a.x, 6) + ' m', time = clean(a.time, 6) + ' s';
    const span = t ? Math.max(...both.map(q => q.x! ** 2 / (q.kappa! * q.timepoint! * t * Math.LN10))) : 0;
    const base = 10 ** Math.floor(Math.log10(Math.max(1, span)));
    const max = Math.max(1, Math.ceil(1.18 * span / base) * base);
    const log = (u: number) => low + (z - low) * (u * u / (4 * p.kappa! * a.time * Math.LN10)) / max;
    const curve = (bound: number, f: (u: number) => number) => poly(178, r => {
        const u = (2 * r - 1) * bound;
        return [X(u), f(u)];
    });
    // 峰很窄时在 ±7σ 内密采样，余下的正值虽不足一像素，蓝线也要经过探针。
    const tail = Y(a.relative(L));
    const main = g.l + ',' + tail + ' ' + curve(Math.min(L, 7 * a.sigma), u => Y(a.relative(u))) + ' ' + g.r + ',' + tail;
    const logRange = Math.min(L, Math.sqrt(max * 4 * p.kappa! * a.time * Math.LN10));
    const current = !a.time ? (zh ? '此刻只在原点放入 1 J' : '1 J at the origin') :
        a.x === 0 ? (zh ? '中心高度随时间降低' : 'The peak falls') :
            (zh ? '这里最热的时刻 ' : 'Local peak at ') + clean(a.peakAt, 5) + ' s';
    const logFloor = max < 1e8 ? power('-' + Math.round(max)) : '10^(−' + clean(max, 2) + ')';
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .19, "y": 23, "width": w * .345, "text": label, "strong": true, "size": 17, "tone": warm }), _jsx(Label, { "x": w * .481, "y": 23, "width": w * .24, "text": time, "size": 17, "id": "seconds" }), _jsx(Label, { "x": w * .80, "y": 23, "width": w * .38, "text": zh ? '全线共 1 J' : 'Total 1 J', "tone": muted, "size": 16, "id": "total" }), _jsx(Label, { "x": w * .25, "y": top - 14, "width": w * .47, "tone": muted, "size": 16, "text": a.time ? (zh ? '线性尺 · 中心为 100%' : 'Linear · center 100%') : (zh ? '原点脉冲示意' : 'Impulse sketch') }), t > 0 && _jsx(Label, { "x": w * .735, "y": top - 14, "width": w * .50, "text": scientific(a.ratio) + '%', "size": 17, "id": "ratio", "tone": warm, "strong": true }), _jsx(Guide, { "x": g.l, "y": mid, "u": g.r, "v": mid, "dash": false }), _jsx(Guide, { "x": X(0), "y": top, "u": X(0), "v": mid, "color": faint }), t > 0 ? _jsxs("g", { children: [_jsx("polygon", { "points": g.l + ',' + mid + ' ' + main + ' ' + g.r + ',' + mid, "fill": blue, "fillOpacity": .13 }), _jsx("polyline", { "points": main, "stroke": blue, "strokeWidth": 2.8, "fill": "none", ...spot('profile', zh ? '相对于中心的密度' : 'Relative density', 'line') }), _jsx(Label, { "x": g.l / 2, "y": top + 6, "width": g.l - 5, "text": "100%", "size": 15, "tone": muted }), _jsx(Label, { "x": g.l / 2, "y": mid + 5, "width": g.l - 5, "text": "0", "size": 15, "tone": muted }), _jsx(Label, { "x": w * .25, "y": low - 16, "width": w * .47, "text": zh ? '同一位置 · 对数尺' : 'Same point · log scale', "tone": teal, "size": 16, "strong": true }), _jsx(Label, { "x": w * .74, "y": low - 16, "width": w * .46, "text": zh ? '中心为 1，没有零刻度' : 'Center = 1 · no zero tick', "size": 15, "tone": muted }), [low, z].map((v, j) => _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": g.l, "y": v, "u": g.r, "v": v, "color": faint, "dash": false }), _jsx(Tag, { "x": g.l / 2, "y": v + 5, "color": muted, "size": 15, children: j ? logFloor : '1' })] })), _jsx(Guide, { "x": X(0), "y": low, "u": X(0), "v": z, "color": faint }), _jsx("polyline", { "points": curve(logRange, log), "stroke": teal, "strokeWidth": 2.7, "fill": "none" }), _jsx(Guide, { "x": x, "y": low, "u": x, "v": z, "color": warm, "width": 1.8 }), _jsx(Pin, { "x": x, "y": log(a.x), "color": warm, "id": "logProbe", "word": label + ' · ' + desc, "outline": true, "r": 6 }), _jsx(Drag, { "cx": x, "cy": log(a.x), "fixed": true, "control": "x", "label": label, "value": g.u })] }) : _jsxs("g", { children: [_jsx("path", { "d": 'M' + X(0) + ' ' + mid + 'V' + top + 'm-7 11l7 -11 7 11', "fill": "none", "stroke": blue, "strokeWidth": 3 }), _jsx(Label, { "x": w / 2, "y": low + 8, "width": w - 20, "size": 18, "tone": teal, "text": zh ? '经过一小段时间，再用对数尺看尾部' : 'Advance time to see the tail on a log scale' })] }), _jsx(Guide, { "x": x, "y": top, "u": x, "v": mid, "color": warm, "width": 1.8 }), _jsx(Pin, { "x": x, "y": y, "color": warm, "id": "probe", "word": label + ' · ' + desc, "outline": true, "r": 7 }), _jsx(Drag, { "cx": x, "cy": y, "fixed": true, "control": "x", "label": label, "value": g.u }), [-L, 0, L].map(v => _jsx(Label, { "key": v, "x": X(v), "y": (t ? z : mid) + 24, "text": clean(v, 4), "size": 15, "width": 68, "tone": muted })), _jsx(Label, { "x": g.r + 19, "y": (t ? z : mid) + 6, "text": "m", "width": 28, "size": 16, "tone": muted }), _jsx(Label, { "x": w * .27, "y": h - 18, "width": w * .515, "size": 19, "text": desc, "id": "density", "tone": warm, "strong": true }), _jsx(Label, { "x": w * .762, "y": h - 18, "width": w * .455, "size": 16, "text": current, "tone": ink })] });
}
// 两条剖线随同一个探针走。它们与方膜顶视图共用端点标记，虚线一直是静止解。
function Membrane({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = membrane(p, t), n = 24, x = p.x!, y = p.y!;
    const k = .30 + Math.max(p.amp!, counterpart?.amp ?? 0), v = compact ? 94 : 74;
    const S = compact ? 145 : 174, left = compact ? 28 : 43, side = left + S;
    const map = plane(w, h, 0, 1, 0, 1, { left, right: w - side, top: v, bottom: h - v - S });
    const cut = plane(w, h, 0, 1, -k, k, { top: v, bottom: h - v - S, left: side + (compact ? 49 : 85), right: 26 });
    const level = cut.Y(.25), row = v + S, center = (cut.l + cut.r) / 2;
    const numbers = (zh ? '探针 ' : 'Probe ') + clean(a.z, 5);
    const moving = p.wave && p.amp, tip = Math.cos(Math.PI * t / 4);
    const change = !moving ? (zh ? '静止' : 'At rest') : Math.abs(tip) < 1e-10 ? (a.q > 0 ? (zh ? '波峰' : 'Crest') : (zh ? '波谷' : 'Trough')) :
        tip > 0 ? (zh ? '上行' : 'Rising') : (zh ? '下行' : 'Falling');
    const motion = (zh ? '中心 ' : 'Center ') + clean(a.q, 5) + ' · ' + change;
    const slice = (j: number, rest: boolean) => poly(96, f => {
        const u = rest ? a.base : a.u;
        return [cut.X(f), cut.Y(j ? u(x, f) : u(f, y))];
    });
    const onEdge = x === 0 || x === 1 || y === 0 || y === 1;
    const desc = onEdge ? (zh ? '边缘固定，探针高度不随时间变' : 'Edge stays fixed') :
        !moving ? (zh ? '横向下弯，纵向上弯' : 'x bends down, y up') :
            a.q === 0 ? (zh ? '形状相同，中心仍在运动' : 'Same shape · still moving') :
                (zh ? '灰虚线是静止时的切面' : 'Dashes = static slices');
    return _jsxs("g", { children: [_jsx(Options, { "x": w * .05, "y": 22, "w": w * .9, "items": zh ? ['静止 · 调和', '振动 · 波动'] : ['Static · Laplace', 'Moving · Wave'], "control": "wave", "selected": p.wave!, "at": "keep" }), _jsx(Label, { "x": left + S / 2, "y": v - 16, "width": S + 30, "text": (zh ? '横切  ' : 'Across  ') + 'y = ' + clean(y, 4), "tone": blue, "size": 17, "strong": true }), _jsx(Label, { "x": center, "y": v - 16, "width": cut.r - cut.l + 25, "text": (zh ? '纵切  ' : 'Along  ') + 'x = ' + clean(x, 4), "tone": teal, "size": 17, "strong": true }), _jsxs("g", { ...spot('square', zh ? '固定边界的方膜' : 'Membrane with fixed edges'), children: [seq(n * n).map(i => {
                        const u = i % n / n, b = Math.floor(i / n) / n, z = a.u(u + .5 / n, b + .5 / n);
                        return _jsx("rect", { "key": i, "x": map.X(u), "y": map.Y(b + 1 / n), "width": S / n + .23, "height": S / n + .23, "fill": z >= 0 ? blue : warm, "fillOpacity": .045 + .85 * Math.abs(z) / k });
                    }), _jsx("rect", { "x": map.l, "y": v, "width": S, "height": S, "fill": "none", "stroke": ink, "strokeWidth": 1.8 })] }), _jsx(Guide, { "x": map.l, "u": map.r, "y": map.Y(y), "v": map.Y(y), "color": blue, "width": 2.8, "dash": false }), _jsx(Guide, { "x": map.X(x), "u": map.X(x), "y": v, "v": row, "color": teal, "width": 2.8, "dash": false }), [0, 1].map(j => _jsxs("g", { "key": j, children: [_jsx("circle", { "cx": map.X(.5), "cy": map.Y(j), "r": 4.5, "fill": amber, "stroke": warm, "strokeWidth": 1.6 }), _jsx("circle", { "cx": map.X(j), "cy": map.Y(y), "r": 4, "fill": blue, "stroke": paper }), _jsx("rect", { "x": map.X(x) - 4, "y": map.Y(j) - 4, "width": 8, "height": 8, "fill": teal, "stroke": paper })] })), _jsx(FreePoint, { "g": map, "x": x, "y": y, "tone": ink, "label": '(' + clean(x) + ', ' + clean(y) + ')' }), _jsx("rect", { "x": cut.l, "y": v, "width": cut.r - cut.l, "height": level - v, "fill": amber, "opacity": .23 }), _jsx(Guide, { "x": cut.l, "y": level, "u": cut.r, "v": level, "color": warm, "width": 1.9 }), _jsx(Label, { "x": cut.l - 22, "y": level + 5, "width": 42, "text": "0.25", "tone": warm, "size": 15 }), _jsx(Guide, { "x": cut.l, "y": cut.Y(0), "u": cut.r, "v": cut.Y(0), "dash": false }), cut.Y(0) - level > 18 && _jsx(Label, { "x": cut.l - 15, "y": cut.Y(0) + 5, "width": 25, "text": "0", "tone": muted, "size": 15 }), _jsx(Guide, { "x": cut.l, "y": v, "u": cut.l, "v": row, "color": faint, "dash": false }), [0, 1].map(j => _jsxs("g", { "key": j, children: [a.q !== 0 && _jsx("polyline", { "points": slice(j, true), "fill": "none", "stroke": muted, "strokeDasharray": "4 5", "strokeWidth": 1.7 }), _jsx("polyline", { "points": slice(j, false), "fill": "none", "stroke": j ? teal : blue, "strokeWidth": 2.9, ...spot('slice' + j, (j ? 'x = ' + x : 'y = ' + y), 'line') }), _jsx("circle", { "cx": cut.X(j), "cy": cut.Y(a.base(j, y)), "r": 4.6, "fill": blue, "stroke": paper }), _jsx("rect", { "x": cut.X(j) - 4, "y": cut.Y(a.base(x, j)) - 4, "width": 8, "height": 8, "fill": teal, "stroke": paper })] })), _jsx(Guide, { "x": cut.X(x), "y": cut.Y(a.z), "u": cut.X(y), "v": cut.Y(a.z), "color": ink }), _jsx(Pin, { "x": cut.X(x), "y": cut.Y(a.z), "color": ink, "id": "slice", "word": numbers, "r": 6 }), Math.abs(x - y) * cut.sx > 8 && _jsx(Pin, { "x": cut.X(y), "y": cut.Y(a.z), "color": ink, "id": "vertical", "word": numbers, "r": 6, "outline": true }), _jsx(Label, { "x": left + S / 2, "y": row + 28, "width": S + 30, "text": numbers, "size": 18, "id": "z", "strong": true }), _jsx(Label, { "x": center, "y": row + 28, "width": cut.r - cut.l + 30, "text": motion, "size": 17, "id": "center", "tone": a.q > .25 ? warm : ink, "strong": true }), _jsx(Label, { "x": compact ? center : w / 2, "y": h - (compact ? 77 : 14), "width": compact ? w * .45 : w * .37, "text": zh ? '边界最高 0.25' : 'Edge maximum 0.25', "tone": warm, "size": 16, "id": "edge" }), compact && _jsx(Label, { "x": left + S / 2, "y": h - 77, "width": 180, "text": zh ? '俯视 · 蓝正橙负' : 'Blue +, orange −', "tone": muted, "size": 16 }), compact && _jsx(Label, { "x": w / 2, "y": h - 36, "width": w - 14, "size": 16, "text": desc, "tone": muted }), !compact && _jsxs("g", { children: [_jsx(Label, { "x": w * .155, "y": h - 14, "width": w * .295, "size": 15, "text": zh ? '俯视 · 蓝正橙负' : 'Top · blue +, orange −', "tone": muted }), _jsx(Label, { "x": w * .831, "y": h - 14, "width": w * .318, "size": 16, "text": desc, "tone": muted })] })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    heatkernel: Heat, membrane: Membrane, phaseplane: Portrait, logistic: Logistic, fractal: Fractal,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */