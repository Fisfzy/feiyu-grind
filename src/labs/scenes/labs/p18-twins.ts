// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-twins.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {doublePendulum,pendulumLimit} from "../../../core/model/lecture/labs/mechanics-double.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Ball} from "../physics/mechanics-art.js";
import {Dot,ochre,Trace,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,Grip,space} from "./plot-paper.js";
export function Double({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = doublePendulum(p), r = a.at(t), b = a.at(0).a;
    const other = counterpart ? doublePendulum(counterpart) : a, L = Math.max(a.L, other.L);
    const cx = compact ? 108 : 142, cy = compact ? 135 : 150, s = (compact ? 88 : 110) / L;
    const X = (x: number) => cx + s * x, Y = (y: number) => cy + s * y;
    const heading = (x: number, y: number) => Math.atan2(x, y) * 180 / Math.PI;
    const last = Math.min(r.time, 2), trail = seq(111).map(j => a.at(r.time - last + j * last / 110));
    const left = compact ? 50 : 320, right = w - 24, top = compact ? 254 : 166, bottom = h - 67;
    const end = Math.max(.001, a.end, other.end), amp = 2 * L;
    const sx = (t: number) => left + (right - left) * t / end, sy = (d: number) => bottom - (bottom - top) * d / amp;
    const error = (zh ? '步长减半，最大偏差 ' : 'Peak change at half step ') + clean(r.check, 5) + ' m';
    const large = r.check > .01 * a.L;
    const warning = r.issue ? pendulumLimit(r.issue, zh) : large ?
        (zh ? '步长偏差大，只看趋势 ' : 'Trend only · peak step gap ') + clean(r.check, 5) + ' m' : error;
    const scale = r.dx * s, zoom = scale ? Math.min(1024, 2 ** Math.floor(Math.log2(84 / scale))) : 1;
    const Zx = compact ? 303 : 365, Zy = compact ? 118 : 85;
    const vx = s * zoom * (r.b.X - r.a.X) / 2, vy = s * zoom * (r.b.Y - r.a.Y) / 2;
    const title = (zh ? '起角差 ' : 'Angle gap ') + p.gap + '°';
    const separation = r.issue ? (zh ? '停在 ' : 'Stopped at ') + clean(r.time, 6) + ' s' : (zh ? '下球间距 ' : 'Tip gap ') + clean(r.dx, 6) + ' m';
    const zoomLabel = scale ? (zh ? '下球连线 ×' : 'Tip line ×') + clean(zoom, 5) : zh ? '两下球重合' : 'Tips coincide';
    const data = seq(201).map(j => a.at(j * r.time / 200));
    return _jsxs("g", { children: [_jsx(Txt, { "x": w * .23, "y": 21, "w": w * .435, "text": title, "bold": true }), _jsx(Txt, { "x": w * .72, "y": 21, "w": w * .52, "text": separation, "bold": true, "c": teal, "id": "tip-gap" }), _jsx(Guide, { "x": cx, "y": Y(-a.L), "u": cx, "v": Y(a.L), "color": faint }), [r.a, r.b].map((z, i) => {
                const tone = i ? warm : blue, upper = i ? 6.5 : 8.5, lower = i ? 7.5 : 10.5;
                return _jsxs("g", { "key": i, ...spot('pendulum' + i, (i ? 'B' : 'A') + '  E = ' + clean(z.energy, 7) + ' J'), children: [_jsx(Trace, { "points": trail.map(q => { const v = i ? q.b : q.a; return X(v.X) + ',' + Y(v.Y); }).join(' '), "c": tone, "opacity": .52, "width": 2.4, "dash": i ? '4 4' : undefined }), _jsx(Guide, { "x": cx, "y": cy, "u": X(z.x), "v": Y(z.y), "color": tone, "dash": !!i, "width": i ? 2.6 : 3.5 }), _jsx(Guide, { "x": X(z.x), "y": Y(z.y), "u": X(z.X), "v": Y(z.Y), "color": tone, "dash": !!i, "width": i ? 2.6 : 3.5 }), _jsx(Ball, { "x": X(z.x), "y": Y(z.y), "r": upper, "color": tone }), _jsx(Ball, { "x": X(z.X), "y": Y(z.Y), "r": lower, "color": tone })] });
            }), _jsx(Dot, { "x": cx, "y": cy, "c": ink, "r": 4 }), _jsx(Guide, { "x": X(r.a.X), "y": Y(r.a.Y), "u": X(r.b.X), "v": Y(r.b.Y), "color": teal, "dash": false, "width": 2.6 }), [0, 1].map(i => {
                const x = X(i ? b.X : b.x), y = Y(i ? b.Y : b.y), key = i ? 'theta2' : 'theta1';
                const avoid = { x: X(b.x), y: Y(b.y), w: compact ? 215 : 284, h: compact ? 222 : 278, name: 'θ₂', tone: blue };
                return _jsxs("g", { "key": i, children: [_jsx("circle", { "cx": x, "cy": y, "r": 12.3, "fill": "none", "stroke": muted, "strokeWidth": 1.7, "strokeDasharray": "4 3" }), _jsx(Grip, { "cx": x, "cy": y, ...(i ? { avoid } : {}), "fixed": true, "control": key, "at": "start", "r": 19, "value": (u, v) => heading(u - (i ? X(b.x) : cx), v - (i ? Y(b.y) : cy)) })] });
            }), _jsxs("g", { ...spot('detail', separation + ' · ' + zoomLabel), children: [_jsx("circle", { "cx": Zx, "cy": Zy, "r": 51, "stroke": faint, "strokeWidth": 1.6, "fill": "none" }), _jsx(Guide, { "x": Zx - 45, "y": Zy, "u": Zx + 45, "v": Zy, "color": faint }), _jsx(Guide, { "x": Zx, "y": Zy - 45, "u": Zx, "v": Zy + 45, "color": faint }), _jsx(Guide, { "x": Zx - vx, "y": Zy - vy, "u": Zx + vx, "v": Zy + vy, "color": teal, "dash": false, "width": 3 }), _jsx(Dot, { "x": Zx - vx, "y": Zy - vy, "c": blue, "r": 6.4 }), _jsx(Dot, { "x": Zx + vx, "y": Zy + vy, "c": warm, "r": 4.5 })] }), _jsx(Txt, { "x": compact ? Zx : 521, "y": compact ? 49 : 50, "w": compact ? 182 : 194, "text": zoomLabel, "c": teal, "bold": true, "id": "line-scale" }), _jsx(Txt, { "x": compact ? Zx : 521, "y": compact ? 190 : 76, "w": compact ? 182 : 206, "text": zh ? '甲实线 · 乙虚线' : 'Solid A · dashed B', "c": muted, "size": 16 }), _jsx(Txt, { "x": compact ? Zx : 521, "y": compact ? 212 : 102, "w": compact ? 182 : 221, "text": zh ? '虚圈标起点' : 'Rings mark start', "c": muted, "size": 16, "id": "start-rings" }), _jsx(Txt, { "x": compact ? Zx : 521, "y": compact ? 234 : 128, "w": compact ? 182 : 221, "text": zh ? '摆球单独放大' : 'Bobs enlarged', "c": muted, "size": 16, "id": "bob-size" }), _jsxs("g", { ...spot('distance-time', zh ? '两下球间距随时间变化' : 'Tip separation over time'), children: [_jsx("path", { "d": `M${left} ${top}V${bottom}H${right}`, "stroke": muted, "strokeWidth": 1.3, "fill": "none" }), _jsx(Guide, { "x": left, "y": sy(a.L / 4), "u": right, "v": sy(a.L / 4), "color": ochre }), _jsx(Txt, { "x": left, "y": top - 8, "w": 176, "text": zh ? '间距 / m' : 'Tip gap / m', "c": muted, "size": 15, "align": "start" }), _jsx(Txt, { "x": left - 7, "y": top + 5, "w": Math.min(70, left - 13), "text": clean(amp, 4), "c": muted, "size": 15, "align": "end" }), _jsx(Txt, { "x": left - 7, "y": bottom + 4, "w": 25, "text": "0", "c": muted, "size": 15, "align": "end" }), _jsx(Txt, { "x": right, "y": bottom + 22, "w": 100, "text": clean(end, 4) + ' s', "c": muted, "size": 15, "align": "end" }), _jsx(Trace, { "points": data.map(v => sx(v.time) + ',' + sy(v.dx)).join(' '), "c": teal }), a.split !== undefined && a.split <= t && _jsx(Dot, { "x": sx(a.split), "y": sy(a.at(a.split).dx), "c": ochre, "r": 4.4 }), _jsx(Dot, { "x": sx(r.time), "y": sy(r.dx), "c": teal, "r": 5.7, "open": true }), _jsx(Drag, { "cx": sx(r.time), "cy": sy(r.dx), "control": "time", "value": x => (x - left) * end / (right - left), "label": zh ? '回拨下球间距' : 'Scrub tip gap' })] }), _jsx(Txt, { "x": left, "y": bottom + 22, "w": right - left - 66, "text": (zh ? '虚线为总长的 ¼' : 'Dashed at ¼ length') + ' · ' + clean(a.L / 4, 4) + ' m', "align": "start", "c": ochre, "size": 15 }), _jsx(Txt, { "x": w / 2, "y": h - 13, "w": w - 16, "text": warning, "c": r.issue || large ? warm : muted, "bold": true, "size": 16, "id": "step-test" })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */