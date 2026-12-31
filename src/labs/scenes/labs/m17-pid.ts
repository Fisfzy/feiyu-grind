// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-pid.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {controller} from "../../../core/model/lecture/labs/applied-control.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import {useMemo} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Cart} from "../physics/mechanics-art.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,spot,Tag,teal,warm} from "./paper.js";
import {plane,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
// 每一拍内推力不变，位置用二次 Bézier 精确画抛物线，速度用同一对端点连直线。
export function Control({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact);
    const a = useMemo(() => controller(p), [p]), other = useMemo(() => counterpart ? controller(counterpart) : a, [a, counterpart]);
    const now = a.at(t), goal = a.r, lo = Math.min(a.low, other.low), hi = Math.max(a.peak, other.peak, goal, other.r), range = hi - lo;
    const speed = (s: typeof a) => s.rows.reduce((m, r) => Math.max(m, Math.abs(r.v)), 0);
    const vmax = Math.max(speed(a), speed(other)) || 1;
    const rail = compact ? 94 : 78, U = (v: number) => 47 + (w - 94) * (v - lo) / range;
    const duration = Math.max(a.end, other.end, a.dt, other.dt);
    const top = compact ? 129 : 105, mid = compact ? 209 : 162, lower = compact ? 237 : 185, base = h - 75;
    const left = compact ? 67 : 81, right = 35;
    const g = plane(w, h, 0, duration, lo - range * .08, hi + range * .08, { top, bottom: h - mid, left, right });
    const vel = plane(w, h, 0, duration, -1.1 * vmax, 1.1 * vmax, { top: lower, bottom: h - base, left, right });
    const { X, Y } = g, V = vel.Y, at = X(now.t);
    const rows = a.rows.slice(0, now.i + 1);
    const path = rows.map((r, i) => {
        const end = i < now.i ? a.rows[i + 1]! : now, d = (end.t - r.t) / 2;
        return (i ? '' : 'M' + X(0) + ' ' + Y(0)) + 'Q' + X(r.t + d) + ' ' + Y(r.x + d * r.v) + ' ' + X(end.t) + ' ' + Y(end.x);
    }).join('');
    const velocity = [...rows, now].map(s => X(s.t) + ',' + V(s.v)).join(' ');
    const word = (zh ? '目标 ' : 'Goal ') + digits(a.r, 6) + ' m';
    const pos = 'x = ' + digits(now.x, 6) + ' m';
    const moving = Math.abs(now.v) > 1e-12;
    const speedLabel = 'v = ' + digits(now.v, 5) + ' m/s';
    const carX = U(now.x), direction = Math.sign(now.v);
    const first = a.first === undefined ? (zh ? '未到目标' : 'No crossing') :
        (zh ? '首达 ' : 'First hit ') + digits(a.first, 5) + ' s';
    const peak = (zh ? '最高 ' : 'Peak ') + digits(a.peak, 6) + ' m';
    const hold = (zh ? '采样间隔 ' : 'Sample ') + digits(a.dt, 5) + ' s';
    const peakAt = a.peakAt > 0 && Math.abs(now.t - a.peakAt) < 1e-8;
    const arrived = a.first !== undefined && Math.abs(now.t - a.first) < 1e-8;
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .135, "y": 22, "width": w * .26, "text": word, "size": 16, "tone": warm }), _jsx(Label, { "x": w * .427, "y": 22, "width": w * .318, "text": pos, "size": 17, "tone": blue, "strong": true, "id": "x" }), _jsx(Label, { "x": w * .791, "y": 22, "width": w * .408, "text": speedLabel, "size": 17, "tone": teal, "strong": true, "id": "v" }), _jsx(Guide, { "x": 21, "y": rail, "u": w - 21, "v": rail, "color": ink, "width": 1.7, "dash": false }), _jsx(Guide, { "x": U(0), "y": rail - 7, "u": U(0), "v": rail + 6, "color": muted, "width": 1.8, "dash": false }), _jsx(Guide, { "x": U(goal), "y": rail - 48, "u": U(goal), "v": rail + 12, "color": warm, "width": 2.5 }), _jsx("g", { ...spot('cart', pos + ' · ' + speedLabel), children: _jsx(Cart, { "x": U(now.x), "y": rail, "color": blue, "name": "1 kg", "size": compact ? .89 : .77, "roll": U(now.x) - U(0) }) }), moving && _jsx(Arrow, { "x1": carX + direction * 9, "y1": rail + 8, "x2": carX + direction * 9 + 33 * now.v / vmax, "y2": rail + 8, "color": teal, "width": 2.6 }), _jsx(Pin, { "x": U(goal), "y": rail + 8, "color": warm, "id": "goal", "word": word, "outline": true, "r": 6 }), _jsx(Drag, { "cx": U(goal), "cy": rail + 6, "control": "target", "fixed": true, "value": u => lo + (u - 47) * range / (w - 94), "at": "keep" }), _jsx(Guide, { "x": g.l, "y": Y(0), "u": g.r, "v": Y(0), "color": muted, "dash": false }), _jsx(Guide, { "x": g.l, "y": Y(goal), "u": g.r, "v": Y(goal), "color": warm, "width": 2 }), _jsx(Guide, { "x": g.l, "y": V(0), "u": g.r, "v": V(0), "color": muted, "dash": false }), _jsx(Guide, { "x": g.l, "y": mid + 11, "u": g.r, "v": mid + 11, "color": faint, "dash": false }), _jsx(Tag, { "x": w - 16, "y": (top + mid) / 2 + 5, "size": 16, "color": blue, "strong": true, children: "x" }), _jsx(Tag, { "x": w - 16, "y": V(0) + 5, "size": 16, "color": teal, "strong": true, children: "v" }), _jsx(Label, { "x": left / 2, "y": Y(goal) + 5, "width": left - 6, "text": zh ? '目标' : 'Goal', "size": 16, "tone": warm }), Math.abs(Y(goal) - Y(0)) > 20 && _jsx(Tag, { "x": left - 16, "y": Y(0) + 5, "color": muted, "size": 15, children: "0" }), _jsx(Label, { "x": left / 2, "y": V(0) + 5, "width": left - 7, "text": "v = 0", "size": 16, "tone": muted }), _jsx(Tag, { "x": left / 2, "y": V(vmax) + 4, "size": 15, "color": teal, children: "+" }), _jsx(Tag, { "x": left / 2, "y": V(-vmax) + 5, "size": 15, "color": teal, children: "\u2212" }), _jsx("path", { "d": path, "stroke": blue, "strokeWidth": 2.7, "fill": "none", ...spot('position-time', zh ? '位置与时间' : 'Position vs. time', 'line') }), _jsx("polyline", { "points": velocity, "stroke": teal, "strokeWidth": 2.6, "fill": "none", ...spot('velocity', zh ? '速度与时间' : 'Speed and direction', 'line') }), a.rows.length <= 100 && rows.slice(0, -1).map((r, i) => _jsx("circle", { "key": i, "cx": X(r.t), "cy": Y(r.x), "r": 2.6, "fill": blue })), a.first !== undefined && a.first < now.t - 1e-8 && _jsx("circle", { "cx": X(a.first), "cy": Y(goal), "r": 4.2, "fill": paper, "stroke": warm, "strokeWidth": 2 }), _jsx(Guide, { "x": at, "y": top, "u": at, "v": base, "width": 1.75, "color": ink }), _jsx(Pin, { "x": at, "y": Y(now.x), "color": blue, "word": pos, "id": "now" }), _jsx(Pin, { "x": at, "y": V(now.v), "color": teal, "word": speedLabel, "id": "speed" }), _jsx(Drag, { "control": "time", "cx": at, "cy": Y(now.x), "value": g.u }), _jsx(Drag, { "control": "time", "cx": at, "cy": V(now.v), "value": g.u }), _jsx(Label, { "x": w * .163, "y": base + 20, "width": w * .304, "text": 'Kp = ' + p.kp, "size": 16, "tone": muted }), _jsx(Label, { "x": w * .494, "y": base + 20, "width": w * .355, "text": 't = ' + digits(now.t, 5) + ' s', "size": 16, "strong": true }), _jsx(Label, { "x": w * .836, "y": base + 20, "width": w * .32, "text": hold, "size": 16, "tone": muted }), [first, peak].map((label, j) => {
                const x = w * (j ? .75 : .25), target = j ? a.peakAt : a.first, tone = j ? teal : warm, active = j ? peakAt : arrived;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": h - 17, "text": a.cut && now.t >= a.end && !j ? (zh ? '达到量级上限' : 'Magnitude limit') :
                                active ? j ? (zh ? '位置最高' : 'Peak position') : (zh ? '首次到达' : 'First hit') : label, "tone": target === undefined ? muted : tone, "width": w * .47, "size": 17, "strong": active, "id": j ? 'peak' : 'first' }), active && _jsx(Guide, { "x": x - 18, "y": h - 9, "u": x + 18, "v": h - 9, "width": 2.6, "color": tone, "dash": false }), target !== undefined && _jsx(Tap, { "x": x, "y": h - 22, "w": w * .47, "h": 40, "control": "time", "value": target, "label": label })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */