// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/fieldlab-spool.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {spoolAt,spoolScale} from "../../../core/model/lecture/labs/fieldlab-spool.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Grain,Measure,Rail,RingHandle,sign,value} from "./fieldlab-paper.js";
import {Dot,ochre,Pick,print,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
type Spool = ReturnType<typeof spoolAt>;
function Wheel({ a, R, shade, zh }: {
    a: Spool;
    R: number;
    shade: string;
    zh: boolean;
}) {
    const r = a.r / a.R * R;
    return _jsxs("g", { "transform": `rotate(${-a.phi * 180 / Math.PI})`, ...spot('rim', zh ? '轮缘刻痕，跟踪实际转角' : 'Rim tick follows the rotation'), children: [_jsx("circle", { "r": R, "fill": paper, "stroke": print, "strokeWidth": 2.6 }), _jsx("circle", { "r": R - 3.5, "stroke": blue, "strokeWidth": 4, "fill": blue, "fillOpacity": .12 }), _jsx("path", { "d": `M${R - 6} 0A${R - 6} ${R - 6} 0 0 1 ${-R + 6} 0Z`, "fill": `url(#${shade})` }), seq(24).map(i => _jsx("path", { "key": i, "transform": `rotate(${15 * i})`, "d": `M0 ${-R + 2}v${i % 3 ? 3 : 7}`, "stroke": print, "strokeWidth": 1.5 })), _jsx("circle", { "r": r, "fill": paper, "stroke": print, "strokeWidth": 2.2 }), _jsx("circle", { "r": r * .8, "fill": ochre, "fillOpacity": .34 }), _jsx("path", { "d": `M-6 ${-R + 2}h12l-6 10Z`, "stroke": paper, "strokeWidth": 1.2, "fill": warm }), _jsx("path", { "d": `M0 -4V${-R + 13}`, "stroke": print, "strokeWidth": 1.6 }), _jsx(Dot, { "x": 0, "y": 0, "r": 5.5, "c": print })] });
}
function GripLimit({ a, compact, zh, waiting }: {
    a: Spool;
    compact: boolean | undefined;
    zh: boolean;
    waiting: boolean;
}) {
    const x = compact ? 192 : 396, w = compact ? 183 : 220, y = compact ? 272 : 113;
    const X = (v: number) => x + v * w / (a.m * 10), current = X(a.limit), need = X(a.need);
    const word = zh ? '静摩擦上限' : 'Static limit', tag = zh ? '维持滚动所需' : 'Needed to roll';
    return _jsxs("g", { children: [_jsx(Txt, { "x": x + w / 2, "y": y - 27, "text": word + ' ' + value(a.limit, 4) + ' N', "c": teal, "id": "limit", "w": w + 15, "bold": true, "size": 16 }), _jsx("path", { "d": `M${x} ${y}h${w}`, "stroke": faint, "strokeWidth": 8, "strokeLinecap": "round" }), _jsx("path", { "d": `M${x} ${y}H${current}`, "stroke": teal, "strokeWidth": 6, "strokeLinecap": "round" }), !waiting && _jsxs("g", { ...spot('needed', tag + ' ' + value(a.need) + ' N'), children: [_jsx("path", { "d": `M${need} ${y - 14}v29`, "stroke": warm, "strokeWidth": 2.7 }), _jsx("path", { "d": `M${need - 5} ${y + 18}l5 -6 5 6Z`, "fill": warm })] }), _jsx(Txt, { "x": x + w / 2, "y": y + 38, "text": tag + ' ' + (waiting ? '?' : value(a.need, 4)) + ' N', "c": warm, "w": w + 18, "size": 16 }), _jsx(RingHandle, { "x": current, "y": y, "id": "friction-knob", "label": word, "c": teal }), _jsx(Drag, { "cx": current, "cy": y, "fixed": true, "control": "mu", "value": u => (u - x) * a.m * 10 / (w * a.N), "r": 20, "label": zh ? '拖动调整摩擦因数' : 'Drag to change friction' })] });
}
// 三支箭头取同一力尺。按施力点而不是按腕端的位置定拉力矩。
function HorizontalForces({ a, peer, zh, w, waiting }: {
    a: Spool;
    peer: Spool;
    zh: boolean;
    w: number;
    waiting: boolean;
}) {
    const x = w - 55, k = 41 / Math.max(.01, a.F * a.c, -a.friction, peer.F * peer.c, -peer.friction);
    return _jsxs("g", { ...spot('force-sum', zh ? '沿地面的拉力分量、摩擦力和合力' : 'Pull component, friction and net force along the floor'), children: [_jsx(Guide, { "x": x, "y": 67, "u": x, "v": 176, "color": muted }), ([['Fₓ', a.F * a.c, warm], ['f', a.friction, teal], ['ΣFₓ', a.ax * a.m, blue]] as const).map(([symbol, f, c], i) => {
                const y = 76 + 47 * i, hide = waiting && i > 0;
                return _jsxs("g", { "key": symbol, children: [_jsx(Txt, { "x": x, "y": y - 14, "text": symbol + ' ' + (hide ? '?' : sign(f, 4)) + ' N', "c": c, "size": 16, "bold": true, "w": 107, "id": 'force-' + i }), _jsx("path", { "d": `M${x - 43} ${y}h86`, "stroke": faint, "strokeWidth": 2 }), !hide && _jsx(Arrow, { "x1": x, "y1": y, "x2": x + k * f, "y2": y, "color": c, "width": 3.6 }), !hide && !f ? _jsx(Dot, { "x": x, "y": y, "r": 3.6, "c": ink }) : _jsx("path", { "d": `M${x} ${y - 4}v8`, "stroke": ink, "strokeWidth": 1.5 })] });
            })] });
}
export function SpoolPull({ p, t, compact, zh, uid, counterpart }: SceneProps) {
    const waiting = waitingForMark(useMark()), a = spoolAt(p, waiting ? 0 : t);
    const w = compact ? 400 : 378, R = compact ? 43 : 47, Y = compact ? 137 : 144, ground = Y + R;
    const unit = R / a.R, r = a.r * unit, D = compact ? 94 : 98;
    const initial = 136, X = Math.min(w - 212, Math.max(74, initial + a.dx * unit)), origin = X - a.dx * unit;
    const tx = X + r * a.s, ty = Y + r * a.c, hx = tx + D * a.c, hy = ty - D * a.s;
    const footX = X + unit * a.lever * a.s, footY = ground + unit * a.lever * a.c;
    const shade = uid + '-rim', status = !a.ax && !a.alpha ? (zh ? '静止' : 'At rest') : a.rolls ?
        (a.ax < 0 ? zh ? '向左滚' : 'Rolling left' : zh ? '向右滚' : 'Rolling right') : (zh ? '轮缘向右滑' : 'Rim slips right');
    const cap = compact ? 89 : 505, y = compact ? 237 : 36;
    const half = .1 * unit, offset = origin % half;
    const label = zh ? '拖绳端改仰角' : 'Pull angle at string end';
    const angle = (u: number, v: number) => {
        const dx = u - X, dy = Y - v, d = Math.max(r, Math.hypot(dx, dy));
        return (Math.atan2(dy, dx) + Math.asin(r / d)) * 180 / Math.PI;
    };
    const atThreshold = a.lever === 0;
    const tail = Math.min(70, (ground + 10 - ty) / (a.s || 1e-20));
    return _jsxs("g", { children: [_jsx(Grain, { "id": shade }), _jsx(Txt, { "x": 8, "y": 21, "w": 99, "align": "start", "text": 'θ ' + value(p.angle!, 5) + '°', "c": ochre, "bold": true, "id": "pull-angle" }), _jsx(Pick, { "x": 130, "y": 21, "w": 64, "control": "angle", "value": 0, "text": "0\u00B0", "active": p.angle === 0 }), _jsx(Pick, { "x": 234, "y": 21, "w": 148, "control": "angle", "value": a.critical, "text": (zh ? '临界 ' : 'Critical ') + value(a.critical, 4) + '°', "active": atThreshold }), _jsx(Pick, { "x": 341, "y": 21, "w": 61, "control": "angle", "value": 90, "text": "90\u00B0", "active": p.angle === 90 }), _jsx(Rail, { "x": 12, "y": ground, "width": w - 24, "notches": 18 }), seq(23).map(i => {
                const x = i * half + offset;
                if (x < 10 || x > w - 10)
                    return null;
                return _jsx("path", { "key": i, "d": `M${x} ${ground + 9}v${Math.abs(x - origin) < 1e-6 ? 11 : 5}`, "stroke": muted, "strokeWidth": 1.4 });
            }), origin > 10 && origin < w - 10 && _jsx("path", { "d": `M${origin} ${ground + 19}l-5 6h10Z`, "fill": print }), _jsx("g", { "transform": `translate(${X} ${Y})`, children: _jsx(Wheel, { "a": a, "R": R, "zh": zh, "shade": shade }) }), _jsx(Guide, { "x": tx, "y": ty, "u": X, "v": Y, "color": ochre, "dash": false, "width": 2.4 }), _jsx("path", { "d": `M${tx} ${ty}l${-8 * a.s} ${-8 * a.c}l${8 * a.c} ${-8 * a.s}l${8 * a.s} ${8 * a.c}`, "stroke": ink, "strokeWidth": 1.4, "fill": "none" }), _jsx(Guide, { "x": tx, "y": ty, "u": tx - tail * a.c, "v": ty + tail * a.s, "color": ochre, "width": 1.8 }), _jsx("path", { "d": `M${tx} ${ty}L${hx} ${hy}`, "stroke": print, "strokeWidth": 2.8, ...spot('tangent', zh ? '从小轴下方出来的切线' : 'String tangent below the hub', 'line') }), _jsx(Arrow, { "x1": tx, "y1": ty, "x2": tx + a.F * 10 * a.c, "y2": ty - a.F * 10 * a.s, "color": warm, "width": 3.8 }), _jsx(Txt, { "x": 8, "y": 51, "text": 'F ' + value(a.F, 3) + ' N', "c": warm, "w": 69, "size": 16, "align": "start", "bold": true, "id": "pull" }), _jsx(HorizontalForces, { "a": a, "peer": counterpart ? spoolAt(counterpart, 0) : a, "zh": zh, "w": w, "waiting": waiting }), _jsx(RingHandle, { "x": hx, "y": hy, "id": "string", "label": label, "c": ochre }), _jsx(Drag, { "cx": hx, "cy": hy, "fixed": true, "r": 22, "control": "angle", "value": angle, "label": label }), !waiting && _jsxs("g", { children: [_jsx(Guide, { "x": X, "y": ground, "u": footX, "v": footY, "dash": false, "width": 2.8, "color": ochre }), _jsx(Arrow, { "x1": X, "y1": ground, "x2": X + a.friction * 8, "y2": ground, "color": teal, "width": 3.6 })] }), _jsx(Dot, { "x": X, "y": ground, "r": 5, "c": print, "id": "contact", "name": zh ? '瞬时接地点 P' : 'Instantaneous contact P' }), _jsx(Txt, { "x": X + 14, "y": ground - 6, "text": "P", "w": 19, "c": print, "size": 16, "bold": true }), _jsx(Txt, { "x": cap, "y": y, "w": compact ? 159 : 245, "text": waiting ? '?' : status, "c": waiting ? ink : a.rolls ? blue : warm, "size": 19, "id": "motion", "bold": true }), _jsx(Txt, { "x": cap, "y": y + 25, "w": compact ? 161 : 231, "text": 'x = ' + (waiting ? '?' : sign(a.dx, 4)) + ' m', "id": "shift", "c": blue, "size": 17 }), _jsx(GripLimit, { "a": a, "compact": compact, "zh": zh, "waiting": waiting }), _jsx(Txt, { "x": cap, "y": compact ? 287 : 185, "text": (zh ? '滑移 ' : 'Slip ') + (waiting ? '?' : value(a.slip, 4)) + ' m', "c": teal, "id": "slip", "w": compact ? 161 : 219 }), _jsx(Txt, { "x": cap, "y": compact ? 312 : 216, "text": 'τₚ = ' + (waiting ? '?' : sign(a.moment, 4)) + ' N·m', "w": compact ? 166 : 241, "c": ochre, "id": "contact-torque" }), !compact && _jsx(Txt, { "x": 187, "y": 243, "w": 343, "size": 16, "text": zh ? '红标随轮转 · 地面每小格 0.1 m' : 'Rim mark turns · Ground ticks 0.1 m', "c": muted }), _jsx(Measure, { "compact": compact, "range": counterpart && spoolScale(counterpart).max > spoolScale(p).max ? spoolScale(counterpart) : spoolScale(p), "reading": a.ax, "id": "acceleration", "title": zh ? '轴心加速度 a' : 'Center acceleration', "unit": "m/s\u00B2", "color": blue })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */