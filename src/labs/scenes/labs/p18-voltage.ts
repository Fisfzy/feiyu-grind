// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-voltage.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {opening,voltageAxis} from "../../../core/model/lecture/labs/crossover.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,Pin,PlaceOnAxis,poly,type SceneProps,spot,teal,useMark,
  waitingForMark,warm} from "./paper.js";
import {clean,Clipped,plane,space} from "./plot-paper.js";
export function Voltage({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = opening(p, t), mark = useMark(), wait = waitingForMark(mark);
    const axis = voltageAxis(p), b = counterpart ? voltageAxis(counterpart) : axis;
    const low = Math.min(b.min, axis.min), high = Math.max(b.max, axis.max);
    const g = plane(w, h, 0, 2 * a.width, low, high, { left: 54, right: 51, top: 64, bottom: compact ? 185 : 151 });
    const { X, Y } = g, mid = X(a.width);
    const word = (zh ? '膜电位 ' : 'Voltage ') + (wait ? '?' : clean(a.v, 6)) + ' mV';
    const peak = (q: typeof a) => Math.max(Math.abs(q.eb - q.ea) * q.ga, Math.abs(q.volts(q.width) - q.eb) * q.gb);
    const max = Math.max(peak(a), counterpart ? peak(opening(counterpart, t)) : 0);
    const x = compact ? 175 : 302, len = compact ? 108 : 207, unit = len / (max || 1);
    const baseline = compact ? 301 : 236, row = compact ? 38 : 32;
    const sum = a.na + a.k, almost = !!max && Math.abs(sum) < 1e-12 * max;
    const trend = almost || !sum ? zh ? '平稳' : 'Flat' : sum > 0 ? zh ? '下降' : 'Fall' : zh ? '上升' : 'Rise';
    const current = (v: number) => v > 0 ? '+' + clean(v, 6) : clean(v, 6);
    // 两个反转电位接近或重合时，两条线仍在真实高度，只把标注引开。
    const diff = Y(a.eb) - Y(a.ea), dy = Math.max(0, 22 - Math.abs(diff)) * (diff < 0 ? -1 : 1) / 2;
    const baseY = (Y(a.ea) + Y(a.eb)) / 2;
    const lift = dy ? Math.min(g.b - 14, Math.max(g.t + 14, baseY)) - baseY : 0;
    return _jsxs("g", { children: [_jsx(Txt, { "x": w / 2, "y": 22, "w": w - 20, "text": wait ? word : word + '  ·  ' + trend, "c": blue, "bold": true, "size": 19, "id": "membrane" }), [0, 1].map(i => _jsx(Txt, { "key": i, "x": X(a.width * (i + .5)), "y": 48, "w": (g.r - g.l) * .48, "size": 16, "text": i ? zh ? '钠通道关' : 'Na closed' : zh ? '钠通道开' : 'Na open', "c": !wait && a.open === !i ? blue : muted, "bold": !wait && a.open === !i })), !wait && _jsx("rect", { "x": a.open ? g.l : mid, "y": g.t, "width": mid - g.l, "height": g.b - g.t, "fill": blue, "opacity": .055 }), [low, ...(Y(0) > g.t + 20 && Y(0) < g.b - 20 ? [0] : []), high].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": g.l, "u": g.r, "y": Y(v), "v": Y(v), "color": v ? faint : muted, "dash": !!v }), _jsx(Txt, { "x": g.l - 10, "y": Y(v) + 5, "w": 40, "text": clean(v, 5), "size": 15, "c": muted, "align": "end" })] })), _jsx(Guide, { "x": g.l, "y": g.t, "u": g.l, "v": g.b, "color": muted, "dash": false }), _jsx(Guide, { "x": mid, "y": g.t, "u": mid, "v": g.b, "color": warm, "width": 2 }), [0, a.width, 2 * a.width].map(v => _jsx(Txt, { "key": v, "x": X(v), "y": g.b + 27, "w": 89, "c": muted, "text": clean(v, 6) + (v ? ' ms' : ''), "size": 15 })), _jsx(Guide, { "x": g.l, "u": g.r, "y": Y(a.ea), "v": Y(a.ea), "color": warm }), a.ea !== a.eb && _jsx(Guide, { "x": g.l, "u": g.r, "y": Y(a.eb), "v": Y(a.eb), "color": teal }), !!dy && _jsxs("g", { children: [_jsx(Guide, { "x": g.r, "u": g.r + 10, "y": Y(a.ea), "v": Y(a.ea) + lift - dy, "color": warm, "dash": false }), _jsx(Guide, { "x": g.r, "u": g.r + 10, "y": Y(a.eb), "v": Y(a.eb) + lift + dy, "color": teal, "dash": false })] }), _jsx(Txt, { "x": g.r + 28, "y": Y(a.ea) + lift - dy + 5, "w": 44, "c": warm, "text": "E\u2099\u2090", "size": 17, "id": "ena", "word": 'Eₙₐ = ' + a.ea + ' mV' }), _jsx(Txt, { "x": g.r + 28, "y": Y(a.eb) + lift + dy + 5, "w": 44, "c": teal, "text": "E\u2096", "size": 17, "id": "ek", "word": 'Eₖ = ' + a.eb + ' mV' }), wait ? _jsxs("g", { children: [_jsx(Pin, { "x": g.l, "y": Y(a.eb), "color": muted, "id": "initial", "word": 'V₀ = ' + a.eb + ' mV' }), _jsx(Txt, { "x": w / 2, "y": g.b + 63, "w": w - 20, "c": ink, "text": zh ? '在竖虚线上标出关闭前的电压' : 'Mark V just before closure on the vertical', "size": 17 }), mark?.phase === 'place' && _jsx(Txt, { "x": w / 2, "y": g.b + 96, "w": w - 24, "size": 16, "c": muted, "text": zh ? '点选高度，或用上下方向键微调' : 'Tap a height or adjust with ↑ and ↓' })] }) : _jsxs("g", { children: [_jsx(Clipped, { "g": g, children: [0, 1].map(i => {
                            const start = i * a.width, dt = Math.max(0, Math.min(a.ms - start, a.width));
                            if (!dt)
                                return null;
                            const tau = i ? (a.gb ? a.cap / a.gb : Infinity) : (a.tau ?? Infinity);
                            return _jsx(Trace, { "key": i, "points": poly(160, f => {
                                    const ms = start + f * Math.min(dt, 30 * tau);
                                    return [X(ms), Y(a.volts(ms))];
                                }) + ` ${X(start + dt)},${Y(a.volts(start + dt))}`, "width": 3, "id": 'interval' + i, "name": i ? zh ? '关钠后' : 'After closure' : zh ? '钠通道开启期' : 'Na open interval' });
                        }) }), _jsx(Guide, { "x": X(a.ms), "y": Y(a.v), "u": X(a.ms), "v": g.b, "color": blue }), _jsx("circle", { "data-answer": !mark || mark.phase === 'done' ? '' : undefined, "cx": X(a.ms), "cy": Y(a.v), "fill": blue, "r": 6.5, ...spot('voltage', word) }), _jsx(Drag, { "cx": X(a.ms), "cy": Y(a.v), "control": "time", "value": x => 3 * g.u(x) / a.width, "label": zh ? '时间' : 'Time' }), _jsx(Txt, { "x": x - len * .66, "y": baseline - 24, "w": len * .87, "c": muted, "size": 15, "text": zh ? '流入 −' : 'In −' }), _jsx(Txt, { "x": x + len * .66, "y": baseline - 24, "w": len * .87, "c": muted, "size": 15, "text": zh ? '+ 流出' : '+ Out' }), _jsx(Txt, { "x": w - 12, "y": baseline - 24, "w": w - x - len - 16, "c": muted, "size": 15, "align": "end", "text": "\u00B5A/cm\u00B2" }), _jsx("rect", { "x": x - 4, "width": 8, "y": baseline - 15, "height": row * 2 + 30, "fill": muted, "opacity": .2, "rx": 3 }), [a.na, a.k, sum].map((v, i) => {
                        const y = baseline + row * i, c = [warm, teal, blue][i]!, name = ['Na⁺', 'K⁺', zh ? '净流' : 'Net'][i]!;
                        const value = i === 2 && almost && sum ? '≈ 0' : current(v);
                        return _jsxs("g", { "key": i, ...spot(['Na', 'K', 'net'][i]!, name + '  ' + current(v) + ' µA/cm²'), children: [_jsx(Txt, { "x": 10, "y": y + 5, "w": x - len - 15, "text": name, "c": c, "align": "start", "bold": i === 2, "size": 17 }), _jsx(Guide, { "x": x - len, "u": x + len, "y": y, "v": y, "color": faint, "dash": false }), _jsx(Guide, { "x": x, "u": x, "y": y - 9, "v": y + 9, "color": muted, "dash": false }), _jsx(Arrow, { "x1": x, "x2": x + v * unit, "y1": y, "y2": y, "color": c, "width": i === 2 ? 4.2 : 3.4 }), _jsx(Txt, { "x": w - 12, "y": y + 5, "w": w - x - len - 20, "align": "end", "text": value, "size": 16, "c": c, "bold": i === 2 })] });
                    }), _jsx(Txt, { "x": x, "y": baseline - 24, "size": 15, "c": muted, "text": zh ? '膜' : 'Membrane', "w": len * .67 })] }), mark?.value !== undefined && _jsx("circle", { "data-mark": "", "cx": mid, "cy": Y(mark.value), "r": 11, "fill": "none", "stroke": warm, "strokeWidth": 2.7, "strokeDasharray": "5 3", ...spot('guess', mark.describe(mark.value)) }), _jsx(PlaceOnAxis, { "x": g.l, "y": g.t, "width": g.r - g.l, "height": g.b - g.t, "zero": Y(0), "unit": -g.sy, "vertical": true })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */