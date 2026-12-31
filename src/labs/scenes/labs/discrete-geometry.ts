// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/discrete-geometry.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {conicName,cutConic} from "../../../core/model/lecture/labs/discrete-geometry.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Cube} from "./m82-cube.js";
import {blue,Drag,Guide,muted,Pin,poly,type SceneProps,spot,Tag,teal,warm} from "./paper.js";
import {Axes,clean,Clipped,plane,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
function Conic({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = cutConic(p, t), R = a.radius, X = w * .163, Y = compact ? 196 : 157;
    const other = counterpart ? cutConic(counterpart, t) : a;
    const limit = (q: typeof a) => {
        const peak = q.e < 1 ? Math.min(q.cap, q.l / (1 - q.e * q.e)) : q.cap;
        return Math.sqrt(peak * (2 * q.l + (q.e * q.e - 1) * peak));
    };
    const f = Math.min(...[a, other].map(q => Math.min(w * .138 / Math.max(q.radius * 2.1, Math.abs(q.c * q.cap - q.radius)), Math.min(w * .14 / q.k, 80) / (q.radius / q.k + q.s * q.cap))));
    const H = Math.min(w * .14 / a.k, compact ? 100 : 87), top = Y - H, bt = Y + H, L = H * a.k;
    const x = X - R * f, y = Y - R / a.k * f;
    const clip = plane(w, h, -1, 1, -1, 1, { left: 6, right: w * .675, top: 44, bottom: 115 });
    const d = Math.max(...[a, other].map(q => Math.min(q.line !== null ? -q.line : q.l, q.l * 1.6) + .15 * q.l));
    const right = Math.max(a.cap + .27 * a.l, other.cap + .27 * other.l);
    const vmax = 1.09 * Math.max(limit(a), limit(other));
    const g = plane(w, h, -d, right, -vmax, vmax, { left: w * .365, right: 15, top: 42, bottom: 114, equal: true });
    const { X: U, Y: V } = g, px = U(a.u), py = V(a.v), F = U(a.focus);
    // 两段长度都随 u 单调不减，整次拖动沿用最远处的尺。
    const ruler = Math.max(...[p, counterpart ?? p].map(param => {
        const far = cutConic(param, 0);
        return Math.max(far.dF, far.dLine ?? 0);
    }));
    const len = (v: number) => v * (w * .56) / ruler;
    const coords = poly(280, v => { const u = cutConic(p, v * 6); return [U(u.u), V(u.v)]; });
    const label = conicName(a.kind, zh);
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 20, "width": w - 10, "size": 18, "text": label + `   ·   e = ${clean(a.e)}   ·   θ = ${clean(a.angle, 4)}°` }), _jsxs(Clipped, { "g": clip, children: [_jsx("path", { "d": `M${X - L} ${top}L${X + L} ${bt}H${X - L}L${X + L} ${top}Z`, "fill": blue, "fillOpacity": .064, "stroke": muted, "strokeWidth": 1.7 }), _jsx(Guide, { "x": X - L, "y": bt, "u": X + L, "v": top, "color": a.e === 1 ? teal : muted, "width": 2.5, "dash": false }), _jsx(Guide, { "x": X, "y": top - 18, "u": X, "v": bt + 23, "color": muted }), _jsx(Guide, { "x": x - a.c * w, "y": y + a.s * w, "u": x + a.c * w, "v": y - a.s * w, "color": teal, "width": 3.4, "dash": false })] }), _jsx(Pin, { "x": X + f * a.x, "y": Y - f * a.z, "r": 7, "color": teal, "outline": true, "id": "projected", "word": zh ? '曲线动点的侧影' : 'Moving point in side view' }), _jsx(Pin, { "x": x, "y": y, "id": "vertex", "color": teal, "word": zh ? '切面与母线的交点' : 'Generator intersection', "r": 4 }), _jsx(Label, { "x": X, "y": h - 105, "width": w * .34, "size": 16, "tone": muted, "text": zh ? '锥的侧面' : 'Side view' }), _jsx(Axes, { "g": g, "x": "", "y": "", "grid": false }), _jsxs(Clipped, { "g": g, children: [_jsx("polyline", { "points": coords, "stroke": teal, "strokeWidth": 2.6, "fill": "none", ...spot('curve', label, 'line') }), a.line !== null && _jsxs("g", { children: [_jsx(Guide, { "x": U(a.line), "y": g.t, "u": U(a.line), "v": g.b, "color": muted, "width": 1.9 }), _jsx(Guide, { "x": px, "y": py, "u": U(a.line), "v": py, "color": warm, "width": 2.8 })] }), _jsx(Guide, { "x": px, "y": py, "u": F, "v": V(0), "color": blue, "dash": false, "width": 3 })] }), _jsx(Tag, { "x": F, "y": V(0) + (a.v < 0 ? -12 : 23), "size": 16, "color": blue, children: "F" }), _jsx(Pin, { "x": F, "y": V(0), "id": "focus", "word": (zh ? '焦点位置 ' : 'Focus ') + clean(a.focus), "r": 5 }), py >= g.t && py <= g.b && _jsx(Pin, { "x": px, "y": py, "word": (zh ? 'P 是曲线上的空心点，到焦点 ' : 'P is the open point on the curve. Distance to focus ') + clean(a.dF, 5), "id": "point", "color": teal, "r": 7, "outline": true }), _jsx(Drag, { "cx": px, "cy": Math.min(g.b, Math.max(g.t, py)), "control": "time", "value": (x, y) => {
                    const s = Math.max(0, Math.min(1, g.u(x) / a.cap)), t = 3 - 3 * Math.sqrt(s);
                    return g.v(y) < 0 ? 6 - t : t;
                } }), [a.dF, a.dLine].map((v, i) => {
                const yy = h - 81 + i * 26, tone = i ? warm : blue;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": w * .106, "y": yy + 5, "width": w * .2, "size": 16, "strong": true, "tone": tone, "text": i ? (zh ? '到准线' : 'Directrix') : (zh ? '到焦点' : 'Focus') }), v !== null && _jsxs("g", { children: [_jsx(Guide, { "x": w * .22, "y": yy, "u": w * .78, "v": yy, "color": "var(--lab-line)", "dash": false }), _jsx(Guide, { "x": w * .22, "y": yy, "u": w * .22 + len(v), "v": yy, "color": tone, "dash": !!i, "width": 3 }), _jsx(Guide, { "x": w * .22 + len(v), "y": yy - 6, "u": w * .22 + len(v), "v": yy + 6, "color": tone, "dash": false, "width": 2 })] }), _jsx(Label, { "x": w * .896, "y": yy + 5, "width": w * .19, "size": 17, "tone": tone, "strong": true, "text": v === null ? '—' : clean(v, 5) })] });
            }), a.line !== null && a.line < g.x0 && _jsx(Label, { "x": w * .66, "y": h - 105, "width": w * .52, "text": zh ? '← 准线在图外' : '← Directrix off plot', "size": 16 }), [0, .5, 1, 1.25].map((v, i) => {
                const x = w * (i + .5) / 4;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": x, "y": h - 16, "width": w * .24, "text": conicName(i, zh), "tone": a.kind === i ? blue : muted, "size": 17, "strong": a.kind === i }), a.kind === i && _jsx(Guide, { "x": x - 14, "y": h - 8, "u": x + 14, "v": h - 8, "color": blue, "width": 2, "dash": false }), _jsx(Tap, { "control": "ecc", "x": x, "y": h - 21, "h": 42, "w": w * .25, "value": v, "label": conicName(i, zh), "at": "keep" })] });
            })] });
}
export const geometryViews: Record<string, ComponentType<SceneProps>> = { conic: Conic, cubeplane: Cube };

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */