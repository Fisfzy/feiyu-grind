// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-lastscatter.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {expansion} from "../../../core/model/lecture/labs/gravity.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,ochre,Trace,turn,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {Axes,clean,plane,space} from "./plot-paper.js";
import {Options} from "./step-paper.js";
function Sky({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = expansion(p, t);
    // 两个截面的尺度相同。拖动时留在原处的参照圆也有自己的中心。
    const reference = counterpart?.observer ?? 0;
    const r = Math.min((w - 38) / 3.2, (h - 139) / 2), cy = (h - 42) / 2, ox = w / 2 + a.observer * r, rx = w / 2 + reference * r;
    const here = (zh ? '观察者 x = ' : 'Observer x = ') + clean(a.observer, 5);
    const other = (zh ? '参照 x = ' : 'Reference x = ') + clean(reference, 5), same = Math.abs(ox - rx) < 1e-7;
    const then = (zh ? '发射 ' : 'Then ') + clean(a.source, 8) + ' K', today = (zh ? '今天 ' : 'Now ') + clean(a.temperature, 4) + ' K';
    return _jsxs("g", { children: [_jsx(Txt, { "x": 8, "y": 24, "w": w * .41, "text": then, "align": "start", "c": warm, "id": "emission", "bold": true }), _jsx(Txt, { "x": w * .533, "y": 24, "w": w * .225, "text": 'z = ' + clean(p.redshift!, 6), "c": muted, "id": "z", "size": 16 }), _jsx(Txt, { "x": w - 8, "y": 24, "w": w * .324, "text": today, "align": "end", "c": blue, "id": "today", "bold": true }), _jsx(Guide, { "x": 10, "y": cy, "u": w - 10, "v": cy, "color": faint, "dash": false }), !same && _jsxs("g", { ...spot('reference', other), children: [_jsx("circle", { "cx": rx, "cy": cy, "r": r, "fill": "none", "stroke": muted, "strokeWidth": 1.9, "strokeDasharray": "5 5" }), _jsx("path", { "d": `M${rx - 6} ${cy}h12m-6 -6v12`, "stroke": ink, "strokeWidth": 2.5 })] }), _jsx("circle", { "cx": ox, "cy": cy, "r": r, "fill": blue, "fillOpacity": .044, "stroke": blue, "strokeWidth": 2, ...spot('surface', zh ? '最后散射球面的截线' : 'Last-scattering circle') }), seq(16).map(j => {
                const phi = (j + .5) * turn / 16, c = Math.cos(phi), s = Math.sin(phi), u = ox + c * r, v = cy - s * r;
                const d = (1 - a.f) * r, front = Math.max(d, 23), x = ox + c * front, y = cy - s * front;
                return _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": u, "y": v, "u": ox + 8 * c, "v": cy - 8 * s, "color": faint }), _jsx(Arrow, { "x1": u, "y1": v, "x2": x, "y2": y, "color": teal, "width": 1.85 }), _jsx(Dot, { "x": u, "y": v, "c": blue, "r": 4.6, "open": true }), d > 7 && _jsx("circle", { "cx": ox + d * c, "cy": cy - d * s, "r": Math.min(4, d * .18), "fill": warm })] });
            }), _jsx("circle", { "cx": ox, "cy": cy, "r": 10, "stroke": a.f === 1 ? warm : paper, "strokeWidth": 2.7, "fill": blue, ...spot('observer', here) }), _jsx(Drag, { "cx": ox, "cy": cy, "control": "observer", "fixed": true, "value": x => (x - w / 2) / r, "label": zh ? '沿水平方向拖动观察者' : 'Move the observer horizontally' }), _jsx(Txt, { "x": 9, "y": h - 55, "w": w * .49, "text": here, "c": blue, "align": "start", "bold": true, "id": "observerX" }), _jsx(Txt, { "x": w - 9, "y": h - 55, "w": w * .46, "align": "end", "text": same ? (zh ? '与参照重合' : 'Same center') : '┄ ' + other, "c": muted, "size": 16 })] });
}
function History({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = expansion(p, t), L = p.lambda!, matter = (1 - L) / 2;
    const end = Math.max(a.end, counterpart ? expansion(counterpart, 6).end : 0);
    const g = plane(w, h, 0, end, 0, 1.06, { left: 42, right: 39, top: compact ? 67 : 48, bottom: compact ? 219 : 187 });
    const { l, r, b, X, Y } = g, x = X(a.age), offset = b + 45, base = h - 83;
    // 乘上正数 a³ 看加速度符号。两项用同一零点和刻度，Λ = 0 时保留物质项。
    const positive = (q: number) => L * q ** 3, U = (n: number) => base - (base - offset) * n;
    const scale = (f: number) => a.scale(a.start + (a.end - a.start) * f);
    const trace = (fn: (v: number) => number, fraction = 1) => poly(152, f => [
        X(a.start + (a.end - a.start) * fraction * f), fn(scale(fraction * f))
    ]);
    const seek = (u: number) => 6 * (g.u(u) - a.start) / (a.end - a.start);
    const change = a.change !== null ? X(a.time(a.transition!)) : null;
    const sign = a.acceleration === 0 ? '=' : a.acceleration > 0 ? '>' : '<';
    const status = sign === '=' ? (zh ? '加速度为零' : 'Zero accel.') : sign === '>' ? (zh ? '加速' : 'Speeds up') : (zh ? '减速' : 'Slows down');
    const digits = [4, 5, 6].find(n => clean(positive(a.a), n) !== clean(matter, n));
    const relation = sign !== '=' && !digits ? '≈' : sign;
    const first = 'ΩΛ a³ = ' + clean(positive(a.a), digits ?? 4), second = 'Ωₘ / 2 = ' + clean(matter, digits ?? 4);
    return _jsxs("g", { children: [_jsx(Txt, { "x": 9, "y": 22, "w": w * (compact ? .47 : .26), "align": "start", "c": blue, "text": 'a = ' + clean(a.a, 6), "bold": true, "id": "scale" }), _jsx(Txt, { "x": w * (compact ? .75 : .427), "y": 22, "w": w * (compact ? .47 : .29), "c": blue, "text": clean(a.age, 6) + ' Gyr', "id": "age" }), _jsx(Txt, { "x": compact ? w / 2 : w - 8, "y": compact ? 48 : 22, "w": w * (compact ? .94 : .39), "align": compact ? 'middle' : 'end', "text": 'ä / (aH₀²) = ' + clean(a.acceleration, 5).replace(/^-/, '−'), "id": "accel", "size": 18, "bold": true }), _jsx(Axes, { "g": g, "xs": [0, end / 3, 2 * end / 3, end], "ys": [0, .5, 1], "x": "", "y": "" }), _jsx(Txt, { "x": r + 6, "y": b - 8, "w": 30, "text": "Gyr", "size": 15, "c": muted, "align": "start" }), _jsx(Trace, { "points": trace(Y), "dash": "5 5", "width": 2, "opacity": .55 }), _jsx(Trace, { "points": trace(Y, a.f), "width": 3.4 }), _jsx(Guide, { "x": l, "y": base, "u": r, "v": base, "dash": false, "color": muted }), _jsx(Guide, { "x": l, "y": offset, "u": l, "v": base, "dash": false, "color": muted }), [0, .5, 1].map(n => _jsxs("g", { "key": n, children: [_jsx(Guide, { "x": l, "y": U(n), "u": r, "v": U(n), "color": faint }), _jsx(Txt, { "x": l - 7, "y": U(n) + 5, "w": 30, "text": String(n), "align": "end", "c": muted, "size": 15 })] })), _jsx(Guide, { "x": X(a.start), "y": U(matter), "u": X(a.end), "v": U(matter), "color": muted, "dash": true, "width": 2.6 }), _jsx(Trace, { "points": trace(s => U(positive(s))), "c": teal, "width": 2.7 }), change !== null && _jsxs("g", { ...spot('change', (zh ? '转为加速时 a = ' : 'Transition a = ') + clean(a.transition!, 6)), children: [_jsx(Guide, { "x": change, "y": Y(a.transition!), "u": change, "v": b, "color": ochre, "width": 2.1 }), _jsx(Guide, { "x": change, "y": offset, "u": change, "v": base, "color": ochre, "width": 2.1 }), _jsx(Dot, { "x": change, "y": Y(a.transition!), "c": ochre, "open": true, "r": 7 }), _jsx(Dot, { "x": change, "y": U(matter), "c": ochre, "open": true, "r": 7 })] }), _jsx(Guide, { "x": x, "y": Y(a.a), "u": x, "v": b, "color": blue }), _jsx(Guide, { "x": x, "y": offset, "u": x, "v": base, "color": blue }), _jsx(Dot, { "x": x, "y": Y(a.a), "r": 5.8, "c": blue }), _jsx(Dot, { "x": x, "y": U(matter), "r": 4.7, "open": true, "c": muted, "id": "matter", "name": second }), _jsx(Dot, { "x": x, "y": U(positive(a.a)), "c": teal, "r": 5.5, "id": "dark", "name": first }), _jsx(Drag, { "cx": x, "cy": Y(a.a), "control": "time", "value": seek, "label": zh ? '拖动模型年龄' : 'Scrub model age' }), _jsx(Txt, { "x": 9, "y": h - 54, "w": w * .325, "text": first, "size": 16, "align": "start", "c": teal }), _jsx(Txt, { "x": w * .366, "y": h - 54, "w": w * .05, "text": relation, "size": 18, "c": ochre, "bold": true }), _jsx(Txt, { "x": w * .55, "y": h - 54, "w": w * .306, "text": second, "size": 16, "c": muted }), _jsx(Txt, { "x": w - 9, "y": h - 54, "w": w * .26, "align": "end", "text": status, "c": ochre, "id": "status", "bold": true })] });
}
export function Background(props: SceneProps) {
    const { zh, compact, p } = props, { w, h } = space(compact);
    return _jsxs("g", { children: [p.view ? _jsx(History, { ...props }) : _jsx(Sky, { ...props }), _jsx(Options, { "x": 6, "w": w - 12, "y": h - 19, "control": "view", "selected": p.view!, "items": zh ? ['最后散射面', '晚期膨胀'] : ['Last scattering', 'Late expansion'] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */