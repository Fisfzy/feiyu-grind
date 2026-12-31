// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-orbit.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {direction,invariant,portrait} from "../../../core/model/lecture/labs/dynamics.js";
import {useMemo} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,FreePoint,plane,space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
// 在同一时间尺上读两个物种。双稳态下用原来的解析解，另从关于 x=1 对称的正初值出发。
export function Portrait({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = portrait(p, t), other = counterpart ?? p, d = !!p.double;
    const sx = p.x!, sy = p.y!, mirror = d && sx < 2 && sx !== 1 ? portrait({ ...p, x: 2 - sx }, t) : null;
    const limit = useMemo(() => {
        const peak = (q: typeof p) => portrait(q, 10).points.reduce((m, [x, y]) => Math.max(x, y, m), 2.25);
        return Math.ceil(2.1 * Math.max(peak(p), peak(other))) / 2;
    }, [sx, sy, p.double, other.x, other.y, other.double]);
    const size = compact ? 195 : 218, left = compact ? 32 : 45, top = compact ? 58 : 60;
    const g = plane(w, h, -.12, limit, -.12, limit, { left, right: w - left - size, top, bottom: h - top - size, equal: true });
    const chart = plane(w, h, 0, 10, 0, limit, { left: compact ? 32 : 331, right: 31, top: compact ? 305 : 163, bottom: compact ? 38 : 56 });
    const { X, Y } = g, V = chart.X, W = chart.Y;
    const start = '(' + clean(sx, 4) + ', ' + clean(sy, 4) + ')', end = '(' + clean(a.x, 5) + ', ' + clean(a.y, 5) + ')';
    const lines = mirror ? [a.points, mirror.points] : [a.points, a.points];
    const key = d ? (mirror ? (zh ? '实线起点 x = ' : 'Solid x₀ = ') + clean(sx, 4) + (zh ? ' · 虚线从 ' : ' · dashed ') + clean(2 - sx, 4) :
        (zh ? '蓝线 x · 虚线 y' : 'Solid x · dashed y')) :
        (zh ? '猎物 x · 捕食者 y' : 'Prey x · predator y');
    const state = d ? (sx === 1 ? (zh ? '沿分界线' : 'On divider') : (zh ? '趋向 x = ' : 'To x = ') + (sx < 1 ? 0 : 2)) :
        'H = ' + clean(invariant(a.x, a.y), 6);
    const index = compact ? 320 : 465, room = compact ? 146 : 311;
    const desc = (zh ? '此刻 ' : 'Now ') + end;
    return _jsxs("g", { children: [_jsx(Options, { "control": "double", "at": "keep", "selected": p.double!, "items": zh ? ['捕食与被捕食', '双稳态'] : ['Predator–prey', 'Bistable'], "x": 7, "y": 20, "w": w - 14 }), d && _jsxs("g", { children: [_jsx("rect", { "x": X(0), "y": g.t, "width": X(1) - X(0), "height": Y(0) - g.t, "fill": teal, "opacity": .075 }), _jsx("rect", { "x": X(1), "y": g.t, "width": g.r - X(1), "height": Y(0) - g.t, "fill": blue, "opacity": .075 }), _jsx(Guide, { "x": X(1), "y": Y(0), "u": X(1), "v": g.t, "color": warm, "width": 2 })] }), _jsx(Guide, { "x": X(0), "y": g.t, "u": X(0), "v": Y(0), "dash": false }), _jsx(Guide, { "x": X(0), "y": Y(0), "u": g.r, "v": Y(0), "dash": false }), seq(81).map(i => {
                const x = (i % 9 + .5) * limit / 9, y = (Math.floor(i / 9) + .5) * limit / 9, [dx, dy] = direction(d, x, y);
                if (Math.hypot(dx, dy) < 1e-8)
                    return null;
                return _jsx("path", { "key": i, "d": "M-5 0H5l-3.5 -3m3.5 3-3.5 3", "stroke": muted, "opacity": .44, "fill": "none", "strokeWidth": 1.25, "transform": 'translate(' + X(x) + ' ' + Y(y) + ') rotate(' + (-Math.atan2(dy, dx) * 180 / Math.PI) + ')' });
            }), (g.sx < 16 ? [1] : [0, 1, 2]).map(x => _jsxs("g", { "key": x, children: [_jsx(Label, { "x": X(x), "y": g.b + 15, "width": 24, "size": 15, "tone": muted, "text": String(x) }), x !== 0 && _jsx(Label, { "x": g.l - 14, "y": Y(x) + 5, "width": 22, "size": 15, "tone": muted, "text": String(x) })] })), _jsx(Label, { "x": g.r + 11, "y": Y(0) + 5, "width": 18, "text": "x", "size": 16, "tone": muted }), _jsx(Label, { "x": X(0) - 14, "y": g.t + 1, "width": 21, "text": "y", "size": 16, "tone": muted }), (d ? [0, 1, 2] : [1]).map(x => _jsx("rect", { "x": X(x) - 4.5, "y": Y(1) - 4.5, "key": x, "width": 9, "height": 9, "fill": x === 1 ? warm : teal, "stroke": paper, ...spot('eq' + x, (zh ? '平衡点 ' : 'Equilibrium ') + x + ', 1') })), mirror && _jsxs("g", { children: [_jsx("polyline", { "points": mirror.points.map(([x, y]) => X(x) + ',' + Y(y)).join(' '), "fill": "none", "stroke": teal, "strokeWidth": 2.8, "strokeDasharray": "4 4" }), _jsx("circle", { "cx": X(2 - sx), "cy": Y(sy), "r": 5, "fill": paper, "stroke": teal, "strokeWidth": 2 }), _jsx(Pin, { "x": X(mirror.x), "y": Y(mirror.y), "id": "opposite", "word": 'x = ' + clean(mirror.x, 6), "color": teal, "r": 4.8 })] }), _jsx("polyline", { "points": a.points.map(([x, y]) => X(x) + ',' + Y(y)).join(' '), "fill": "none", "stroke": blue, "strokeWidth": 2.9 }), _jsx(Pin, { "x": X(a.x), "y": Y(a.y), "id": "tip", "word": end, "r": 5.5 }), _jsx(FreePoint, { "g": g, "x": sx, "y": sy, "label": start, "tone": warm }), compact ? _jsxs("g", { children: [_jsx(Label, { "x": index, "y": 71, "width": room, "text": zh ? '空心起点' : 'Open start', "tone": muted, "size": 15 }), _jsx(Label, { "x": index, "y": 95, "width": room, "text": start, "tone": warm, "size": 17 }), _jsx(Label, { "x": index, "y": 126, "width": room, "text": 't = ' + clean(t, 5), "tone": muted, "size": 15 }), _jsx(Label, { "x": index, "y": 151, "width": room, "text": end, "size": 17, "strong": true, "tone": blue, "id": "now" }), _jsx(Label, { "x": index, "y": 185, "width": room, "text": 'x′ = ' + clean(a.rate[0], 4), "size": 15, "tone": ink }), _jsx(Label, { "x": index, "y": 207, "width": room, "text": 'y′ = ' + clean(a.rate[1], 4), "size": 15, "tone": ink }), _jsx(Label, { "x": index, "y": 238, "width": room, "text": state, "size": 17, "tone": teal, "strong": true, "id": "state" })] }) : _jsxs("g", { children: [_jsx(Label, { "x": index, "y": 63, "width": room, "text": (zh ? '起点 ' : 'From ') + start + '   →   ' + desc, "size": 17, "tone": blue, "id": "now" }), _jsx(Label, { "x": index, "y": 91, "width": room, "text": 'x′ = ' + clean(a.rate[0], 5) + '   ·   y′ = ' + clean(a.rate[1], 5), "size": 16, "tone": ink }), _jsx(Label, { "x": index, "y": 117, "width": room, "text": state, "size": 18, "tone": teal, "strong": true, "id": "state" })] }), _jsx(Label, { "x": (chart.l + chart.r) / 2, "y": chart.t - 12, "width": chart.r - chart.l + 13, "size": 16, "text": key }), [0, 1, 2].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": chart.l, "y": W(v), "u": chart.r, "v": W(v), "color": v === 1 ? muted : faint, "dash": v === 1 }), (!compact || chart.sy >= 17 || v !== 1) && _jsx(Label, { "x": chart.l - 14, "y": W(v) + 5, "width": 21, "text": String(v), "size": 15, "tone": muted })] })), lines.map((points, j) => {
                const k = j && !mirror ? 1 : 0, color = j ? teal : blue;
                return _jsxs("g", { "key": j, children: [_jsx("polyline", { "points": points.map((pt, i) => V(Math.min(t, i / 96)) + ',' + W(pt[k])).join(' '), "stroke": color, "strokeWidth": j ? 2.3 : 2.8, "fill": "none", "strokeDasharray": j ? '5 4' : undefined }), _jsx("circle", { "cx": V(t), "cy": W(points.at(-1)![k]), "r": 4.5, "fill": j ? paper : color, "stroke": color, "strokeWidth": 2 })] });
            }), _jsx(Guide, { "x": V(t), "y": chart.t, "u": V(t), "v": chart.b, "color": muted }), _jsx(Drag, { "control": "time", "cx": V(t), "cy": W(a.x), "value": chart.u }), [0, 5, 10].map(n => _jsx(Label, { "key": n, "x": V(n), "y": chart.b + 26, "width": 46, "text": String(n), "size": 15, "tone": muted })), _jsx(Label, { "x": chart.r + 17, "y": chart.b + 6, "text": "t", "width": 20, "size": 16, "tone": muted })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */