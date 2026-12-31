// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-circuits.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {alternating,capacitor,rcTime,scaled} from "../../../core/model/lecture/labs/electric.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Hatch,num,Pick,Trace,turn,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
type Traces = {
    t: number;
    end: number;
    compact: boolean | undefined;
    zh: boolean;
    read: (t: number) => [
        number,
        number
    ];
    peer: number;
    ac?: boolean;
    signedRange: boolean;
    delay?: number | undefined;
};
function Scope({ t, end, peer, compact, zh, read, ac, signedRange, delay }: Traces) {
    const { w, h } = space(compact), l = 33, r = w - 24, top = compact ? 181 : 145, b = h - 66;
    // 两组使用同一时间窗。频率相差很大时同时放大，避免把密集波峰画成低频波。
    const total = Math.max(end, peer), period = end / 2, span = ac && peer ? Math.min(total, 6 * Math.min(end, peer)) : total;
    const start = Math.max(0, Math.min(t - span / 2, total - span));
    const X = (time: number) => l + (r - l) * (time - start) / span;
    const fixed = ac ? ['0', '½T', 'T', '1½T', '2T'] : ['0', 'τ', '2τ', '3τ', '4τ', '5τ', '6τ'];
    const relative = start > span * 100;
    const ticks = !peer || peer === end ? fixed : seq(5).map(i => relative && i === 0 ? 'Δt' :
        num(((relative ? 0 : start) + span * i / 4) * (ac ? 1000 : 1), 4) + (i === 4 ? ac ? ' ms' : ' s' : ''));
    const first = Math.ceil(start / period) * period - start;
    const peaks = delay === undefined ? [] : seq(Math.floor(span / period) + 1).map(i => first + i * period)
        .filter(u => u <= span && u + delay >= 0 && u + delay <= span);
    const samples = ac ? Math.max(48, Math.ceil(80 * span / period)) : 128;
    const times = seq(samples + 1).map(i => start + span * i / samples);
    if (!ac && total > end)
        times.push(...seq(65).map(i => end * i / 64));
    times.push(t);
    const trace = times.sort((x, y) => x - y).map(time => ({ x: X(time), v: read(time) }));
    const amp = (b - top) / (signedRange ? 2 : 1), Y = (v: number) => top + amp * (1 - v);
    const values = read(t), now = X(t), label = zh ? '沿曲线拖时间' : 'Scrub the traces';
    return _jsxs("g", { children: [(signedRange ? [1, 0, -1] : [1, 0]).map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": l, "y": Y(v), "u": r, "v": Y(v), "color": v ? faint : muted, "dash": !!v }), _jsx(Txt, { "x": 13, "y": Y(v) + 5, "w": 25, "text": String(v), "size": 15, "c": muted })] })), ticks.map((v, i) => {
                const x = l + (r - l) * i / (ticks.length - 1), last = i === ticks.length - 1 && v.endsWith('s');
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": x, "y": top, "u": x, "v": b, "color": faint }), _jsx(Txt, { "x": last ? w - 5 : x, "y": b + 21, "w": last ? 80 : 56, "align": last ? 'end' : 'middle', "text": v, "size": 16, "c": muted })] });
            }), delay !== undefined && peaks.map(ref => _jsxs("g", { "key": ref, children: [_jsx("rect", { "x": X(start + ref + Math.min(0, delay)), "y": top, "width": Math.abs(delay) * (r - l) / span, "height": b - top, "fill": teal, "opacity": .14 }), _jsx(Guide, { "x": X(start + ref), "y": top - 5, "u": X(start + ref), "v": b, "color": blue }), _jsx(Guide, { "x": X(start + ref + delay), "y": top - 5, "u": X(start + ref + delay), "v": b, "color": warm }), _jsx("path", { "d": `M${X(start + ref)} ${top - 3}v-7H${X(start + ref + delay)}v7`, "stroke": teal, "strokeWidth": 2, "fill": "none" })] })), [blue, warm].map((c, i) => {
                const name = i ? zh ? '电流曲线' : 'Current' : zh ? '电压曲线' : 'Voltage';
                return _jsx(Trace, { "key": i, "c": c, "id": 'trace' + i, "name": name, "dash": i ? '6 4' : undefined, "points": trace.map(z => z.x + ',' + Y(z.v[i]!)).join(' ') });
            }), _jsx(Guide, { "x": now, "u": now, "y": top - 5, "v": b + 6, "color": ink, "dash": false, "width": 1.4 }), _jsx(Dot, { "x": now, "y": Y(values[1]), "c": warm, "r": 7, "open": true, "id": "probe1", "name": "I" }), _jsx(Dot, { "x": now, "y": Y(values[0]), "r": 4.8, "id": "probe0", "name": "U" }), _jsx(Drag, { "cx": now, "cy": Y(values[0]), "control": "time", "value": u => start + (u - l) * span / (r - l), "label": label, "fixed": true }), _jsx(Drag, { "cx": now, "cy": Y(values[1]), "control": "time", "value": u => start + (u - l) * span / (r - l), "label": label, "fixed": true })] });
}
export function RC({ p, t, zh, compact, counterpart, uid }: SceneProps) {
    const { w, h } = space(compact), a = capacitor(p, t), left = 22, x = compact ? 143 : 202, mid = (left + x) / 2;
    const top = compact ? 32 : 26, base = compact ? 120 : 105, y = (base + top) / 2, q = a.u ? a.fraction : 0;
    const ur = a.current * p.r!, dir = Math.sign(ur), x1 = compact ? 195 : 275, width = w - x1 - 14;
    const bipolar = a.release || counterpart?.mode === 1;
    const zero = x1 + (bipolar ? .5 : 0) * width;
    const gain = width / ((Math.max(a.u, counterpart?.volts ?? 0) || 1) * (bipolar ? 2 : 1)), split = zero + gain * a.voltage;
    const cLabel = 'U(C) = ' + scaled(a.voltage) + ' V', rLabel = 'U(R) = ' + scaled(ur) + ' V';
    const current = 'I = ' + scaled(1000 * a.current) + ' mA', pattern = uid + '-resistor';
    const b = compact ? 63 : 54, barY = b + 14;
    return _jsxs("g", { "role": "group", "aria-label": [cLabel, rLabel, current].join(' · '), children: [_jsx(Hatch, { "id": pattern, "c": warm, "step": 5 }), _jsxs("g", { "fill": "none", "stroke": ink, "strokeWidth": 2.2, "strokeLinejoin": "round", children: [_jsx("path", { "d": `M${left} ${a.release ? base : y - 5}V${top}H${mid - 20}m40 0H${x}V${y - 6}M${x} ${y + 6}V${base}H${left}V${y + 5}` }), _jsx("rect", { "x": mid - 20, "y": top - 9, "width": 40, "height": 18, "rx": 2 }), !a.release && _jsx("path", { "d": `M${left - 14} ${y - 5}h28M${left - 8} ${y + 5}h16` })] }), _jsx(Txt, { "x": mid, "y": top + 6, "w": 35, "text": "R", "c": warm, "bold": true }), _jsx(Txt, { "x": mid, "y": y + 6, "w": x - left - 47, "text": scaled(a.source) + ' V', "size": 16 }), _jsx(Txt, { "x": x + 29, "y": y + 6, "w": 21, "text": "C", "c": blue, "bold": true }), [blue, warm].map((tone, i) => _jsxs("g", { "key": i, children: [_jsx("rect", { "x": x - 17, "y": y - 9 + i * 12, "width": 34, "height": 6, "fill": paper, "stroke": ink }), _jsx("rect", { "x": x - 17, "y": y - 9 + i * 12, "width": 34 * q, "height": 6, "fill": tone })] })), dir !== 0 && _jsx(Arrow, { "x1": mid + dir * 16, "x2": mid - dir * 16, "y1": base, "y2": base, "color": warm, "width": 2.7 }), _jsx(Txt, { "x": x1, "y": 21, "w": width, "align": "start", "text": cLabel, "c": blue, "id": "voltage", "bold": true }), _jsx(Txt, { "x": x1, "y": b - 6, "w": width, "align": "start", "text": rLabel, "c": warm, "id": "drop", "bold": true }), _jsx("rect", { "x": x1, "y": barY - 11, "width": width, "height": 12, "fill": faint }), _jsx("rect", { "x": zero, "y": barY - 11, "width": gain * a.voltage, "height": 12, "fill": blue }), _jsx("rect", { "x": a.release ? zero + ur * gain : split, "y": barY - 11, "width": gain * Math.abs(ur), "height": 12, "fill": `url(#${pattern})`, ...spot('dropI', rLabel + ' · ' + current) }), _jsx("path", { "d": `M${a.release ? zero : split} ${barY + 5}v-20`, "stroke": ink, "strokeWidth": 2 }), _jsx(Txt, { "x": x1, "y": barY + 27, "w": width, "align": "start", "text": current, "c": warm, "id": "current", "bold": true }), _jsx(Txt, { "x": x1, "y": compact ? 139 : 124, "w": width, "align": "start", "text": 'Q = ' + scaled(a.charge) + ' µC', "id": "q", "c": blue }), _jsx(Txt, { "x": mid + 12, "y": compact ? 151 : 128, "w": x + 23, "text": 'τ = ' + scaled(a.tau) + ' s', "id": "tau" }), _jsx(Scope, { ...{ zh, compact, t }, "end": 6 * a.tau, "peer": counterpart ? 6 * rcTime(counterpart) : 0, "signedRange": bipolar, "read": time => {
                    const b = capacitor(p, time);
                    return b.u ? [b.fraction, b.current * p.r! / b.u] : [0, 0];
                } }), [0, 1].map(i => _jsx(Pick, { "key": i, "x": w * (.27 + i * .46), "y": h - 13, "w": w * .42, "control": "mode", "value": i, "text": i ? zh ? '放电' : 'Discharge' : zh ? '充电' : 'Charge', "active": p.mode === i }))] });
}
export function RLC({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = alternating(p, t), x = compact ? 53 : 73, y = compact ? 63 : 64, r = compact ? 43 : 48;
    const delta = a.phase / a.w * 1000, deg = a.phase * 360 / turn, drive = !!p.volts;
    const dx = compact ? 116 : 162, rw = w - dx - 9, mid = dx + rw / 2, zero = mid;
    const current = 'I = ' + scaled(a.current) + ' A', source = 'U = ' + scaled(a.source) + ' V';
    const phase = 'φ = ' + num(deg, 4) + '°', peak = 'Iₘ = ' + scaled(a.peak) + ' A';
    const label = !drive ? (zh ? '无电压，无可测峰差' : 'Zero drive · no peaks') :
        !delta ? (zh ? '同相 · 峰差 0 ms' : 'In phase · 0 ms') : (delta > 0 ? zh ? '电流滞后 ' : 'Current lags ' : zh ? '电流超前 ' : 'Current leads ') + num(Math.abs(delta), 4) + ' ms';
    const level = compact ? 108 : 85, scale = (rw * .46) / Math.max(a.Xc, a.Xl);
    const mode = zh ? '调到谐振' : 'Tune to resonance';
    return _jsxs("g", { "role": "group", "aria-label": [source, current, phase, label].join(' · '), children: [_jsx("circle", { "cx": x, "cy": y, "r": r, "fill": "none", "stroke": faint, "strokeWidth": 1.5 }), _jsx(Guide, { "x": x - r, "y": y, "u": x + r, "v": y }), _jsx(Guide, { "x": x, "y": y - r, "u": x, "v": y + r }), drive && _jsxs("g", { children: [_jsx("path", { "d": `M${x} ${y}L` + poly(40, f => [x + .7 * r * Math.cos(a.theta - f * a.phase), y - .7 * r * Math.sin(a.theta - f * a.phase)]) + 'Z', "fill": teal, "fillOpacity": .2 }), [a.theta, a.theta - a.phase].map((v, i) => _jsx(Arrow, { "key": i, "x1": x, "y1": y, "x2": x + r * Math.cos(v), "y2": y - r * Math.sin(v), "color": i ? warm : blue, "width": i ? 2.6 : 4, "dashed": !!i }))] }), [source, current, phase, peak].map((text, i) => _jsx(Txt, { "key": i, "x": dx + rw * (.25 + .5 * (i % 2)), "y": 22 + Math.floor(i / 2) * (compact ? 32 : 24), "w": rw * .48, "text": text, "c": i % 2 ? warm : i ? ink : blue, "bold": i < 2, "id": ['u', 'i', 'phase', 'max'][i]! })), [a.Xc, a.Xl].map((v, i) => {
                const c = i ? blue : teal;
                return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": dx + rw * (.25 + .5 * i), "y": level - 12, "w": rw * .48, "size": 16, "c": c, "text": (i ? 'X(L) ' : 'X(C) ') + num(v, 4) + ' Ω', "id": 'react' + i }), _jsx("rect", { "x": i ? zero : zero - scale * v, "y": level - 5, "width": scale * v, "height": 10, "fill": c })] });
            }), _jsx("path", { "d": `M${zero} ${level - 9}v18`, "stroke": ink, "strokeWidth": 1.5 }), _jsx(Txt, { "x": w / 2, "y": compact ? 153 : 124, "w": w - 30, "text": label, "c": teal, "bold": true, "id": "delay" }), _jsx(Scope, { ...{ t, zh, compact }, "end": 2 / a.f, "peer": counterpart ? 2 / counterpart.hertz! : 0, "ac": true, "signedRange": true, "delay": drive ? a.phase / a.w : undefined, "read": time => {
                    const b = alternating(p, time);
                    return p.volts ? [b.source / p.volts, b.current * p.r! / p.volts] : [0, 0];
                } }), _jsx(Pick, { "x": w * .25, "y": h - 13, "w": w * .46, "active": a.phase === 0, "control": "hertz", "value": a.f0, "at": "start", "text": mode }), _jsx(Txt, { "x": w * .74, "y": h - 13, "w": w * .47, "text": 'f₀ = ' + scaled(a.f0) + ' Hz', "c": muted, "id": "f0" })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */