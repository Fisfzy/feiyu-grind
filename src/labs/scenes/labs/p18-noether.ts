// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-noether.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {symmetric} from "../../../core/model/lecture/labs/mechanics-symmetry.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,ochre,Trace,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,Clipped,plane,space} from "./plot-paper.js";
import {Options} from "./step-paper.js";
export function Noether({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = symmetric(p, t), b = symmetric(p, 0);
    // 横向可以自由飞行。两组都把轨迹、量程和曲线算到同一时刻。
    const other = counterpart ? symmetric(counterpart, 0) : b;
    const end = Math.max(a.end, other.end), duration = Math.min(end, 6 * Math.min(a.end, other.end));
    const from = Math.max(0, Math.min(end - duration, t - duration / 2)), to = from + duration;
    const sample = (q: typeof p) => {
        const z = symmetric(q, 0), n = Math.max(40, Math.ceil(160 * duration / z.end));
        const times = seq(n + 1).map(i => from + duration * i / n);
        if (z.switchAt >= from && z.switchAt <= to)
            times.push(z.switchAt);
        return [...new Set(times)].sort((u, v) => u - v).map(at => ({ ...symmetric(q, at), at }));
    };
    const line = sample(p), both = [...line, b, other, ...(counterpart ? sample(counterpart) : [])];
    const R = Math.max(...both.map(v => Math.max(Math.abs(v.x), Math.abs(v.y)))) * 1.18 || 1;
    const width = compact ? 205 : 277, top = compact ? 59 : 66, base = compact ? 196 : 273;
    const g = plane(width, base, -R, R, -R, R, { top, bottom: 0, left: 22, right: 22, equal: true }), { X, Y } = g;
    const info = 'kx = ' + clean(a.kx, 4) + '  ·  ky = ' + clean(a.ky, 4) + ' N/m';
    const rows = [
        ['px', 'px', 'kg·m/s', p.kind === 0],
        ['L', 'Lz', 'kg·m²/s', p.kind === 1 || p.kind === 3],
        ['energy', 'E', 'J', p.kind !== 3],
    ] as const;
    const left = compact ? 168 : 434, right = w - 20, meter = compact ? 240 : 85, step = compact ? 52 : 74;
    const time = (v: number) => left + (v - from) * (right - left) / duration, now = time(t);
    const work = (zh ? '外界做功 ' : 'Work in ') + clean(a.work, 5) + ' J';
    const past = [...line.filter(z => z.at < t), { ...a, at: t }], change = symmetric(p, a.switchAt);
    const switched = p.kind === 3 && t >= a.switchAt, inView = p.kind === 3 && a.switchAt >= from && a.switchAt <= to;
    const start = compact ? 8 : width + 4, span = left - start - 9;
    return _jsxs("g", { children: [_jsx(Options, { "x": 6, "y": 21, "w": w - 12, "control": "kind", "at": "keep", "selected": p.kind!, "items": zh ? ['横向自由', '各向相同', '横向更硬', '定时加硬'] : ['Free x', 'Equal', 'Stiff x', 'Switch'] }), _jsx(Txt, { "x": width / 2, "y": 49, "w": width - 12, "text": info, "size": 16, "c": muted, "id": "potential" }), _jsxs(Clipped, { "g": g, children: [_jsx(Guide, { "x": g.l, "y": Y(0), "u": g.r, "v": Y(0), "color": muted, "dash": false }), _jsx(Guide, { "x": X(0), "y": g.t, "u": X(0), "v": g.b, "color": muted, "dash": false }), [.2, .4, .6, .8, 1].map(v => {
                        const r = R * v * g.sx * Math.sqrt(p.k!);
                        return a.kx ? _jsxs("g", { "key": v, children: [switched && _jsx("circle", { "cx": X(0), "cy": Y(0), "r": R * v * g.sx, "stroke": muted, "strokeDasharray": "3 4", "strokeOpacity": .5, "fill": "none" }), _jsx("ellipse", { "cx": X(0), "cy": Y(0), "rx": r / Math.sqrt(a.kx), "ry": r / Math.sqrt(a.ky), "stroke": teal, "strokeOpacity": .53, "strokeWidth": 1.8, "fill": "none" })] }) : _jsx("g", { "key": v, children: [-1, 1].map(j => _jsx(Guide, { "key": j, "x": g.l, "y": Y(j * v * R), "u": g.r, "v": Y(j * v * R), "color": teal, "dash": false })) });
                    }), _jsx(Trace, { "points": past.map(z => X(z.x) + ',' + Y(z.y)).join(' '), "c": blue, "width": 3.1, "id": "path", "name": zh ? '运动轨迹' : 'Path' }), _jsx(Guide, { "x": X(0), "y": Y(0), "u": X(a.x), "v": Y(a.y), "color": ink })] }), _jsx(Txt, { "x": g.r + 16, "y": Y(0) + 5, "text": "x", "size": 16, "c": muted, "w": 22 }), _jsx(Txt, { "x": g.l - 17, "y": g.t + 13, "text": "y", "size": 16, "c": muted, "w": 22 }), _jsx("circle", { "cx": X(b.x), "cy": Y(0), "r": 9, "stroke": warm, "strokeWidth": 2.5, "fill": "none" }), switched && _jsx("circle", { "cx": X(change.x), "cy": Y(change.y), "r": 7, "fill": "none", "stroke": ochre, "strokeWidth": 2.4 }), _jsx(Dot, { "x": X(a.x), "y": Y(a.y), "c": blue, "r": 5.6, "id": "body", "name": '(' + clean(a.x, 5) + ', ' + clean(a.y, 5) + ') m' }), _jsx(Drag, { "cx": X(b.x), "cy": Y(0), "control": "start", "value": g.u, "label": zh ? '起点的横坐标' : 'Initial x', "fixed": true }), _jsx(Txt, { "x": compact ? 294 : width / 2, "y": compact ? 143 : h - 15, "w": compact ? 184 : width - 12, "text": work, "c": a.work ? ochre : muted, "id": "work", "size": 16 }), _jsx(Txt, { "x": compact ? 294 : (left + right) / 2, "y": compact ? 83 : 49, "w": compact ? 185 : right - left, "text": 'τ = ' + clean(a.torque, 5) + ' N·m', "size": 16, "c": muted, "id": "torque" }), compact && _jsx(Txt, { "x": 294, "y": 113, "w": 184, "text": switched ? zh ? '虚线是原等高线' : 'Dashed old contours' : zh ? '势能等高线' : 'Potential contours', "size": 16, "c": muted }), inView && _jsx(Guide, { "x": time(a.switchAt), "y": meter - 19, "u": time(a.switchAt), "v": meter + 2 * step + 20, "color": ochre }), _jsx(Guide, { "x": now, "y": meter - 18, "u": now, "v": meter + 2 * step + 20, "color": muted, "dash": false }), rows.map(([key, symbol, unit, kept], i) => {
                const y = meter + i * step, c = kept ? teal : blue;
                const initial = b[key], v = a[key], valuesAll = both.map(z => z[key]);
                const high = Math.max(...valuesAll), low = Math.min(...valuesAll);
                const origin = key === 'energy' ? (high + low) / 2 : 0;
                const spanValue = Math.max(1e-24, high - origin, origin - low, .05 * Math.abs(origin));
                const coord = (amount: number) => y - (amount - origin) * (compact ? 15 : 23) / spanValue;
                // 加硬时只有势能跳变，在同一横坐标分别放左右极限。
                const points = (path: typeof past) => path.map(z => {
                    const x = time(z.at);
                    const before = p.kind === 3 && key === 'energy' && z.at === a.switchAt ? x + ',' + coord(change.energy - change.work) + ' ' : '';
                    return before + x + ',' + coord(z[key]);
                }).join(' ');
                const title = symbol + (kept ? zh ? ' 守恒' : ' fixed' : '');
                const values = clean(initial, 5) + ' → ' + clean(v, 5);
                return _jsxs("g", { "key": key, ...spot(key, title + ' · ' + values + ' ' + unit), children: [_jsx(Txt, { "x": start + span / 2, "y": y - 6, "w": span, "text": title + '  ' + unit, "c": kept ? teal : ink, "size": 16, "bold": true }), _jsx(Txt, { "x": start + span / 2, "y": y + 14, "w": span, "text": values, "c": c, "size": 16 }), key !== 'energy' && _jsx(Guide, { "x": left, "u": right, "y": y, "v": y, "color": faint, "dash": false }), _jsx(Trace, { "points": points(line), "c": c, "width": 2, "opacity": .27 }), _jsx(Trace, { "points": points(past), "c": c, "width": 2.7 }), key === 'energy' && switched && inView && _jsx(Guide, { "x": time(a.switchAt), "u": time(a.switchAt), "y": coord(change.energy - change.work), "v": coord(change.energy), "color": ochre, "width": 3.4, "dash": false }), _jsx(Dot, { "x": left, "y": coord(line[0]![key]), "c": c, "open": true, "r": 4.5 }), _jsx(Dot, { "x": now, "y": coord(v), "c": c, "r": 5.3 }), _jsx(Drag, { "cx": now, "cy": coord(v), "control": "time", "value": u => from + (u - left) * duration / (right - left), "r": 18, "fixed": true, "label": (zh ? '回看 ' : 'Scrub ') + symbol })] });
            }), _jsx(Txt, { "x": (left + right) / 2, "y": h - 12, "w": right - left, "text": duration === end ? (zh ? '时间 ' : 'Time ') + clean(t, 5) + ' s' : clean(from, 5) + ' – ' + clean(to, 5) + ' s', "size": 16, "c": muted })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */