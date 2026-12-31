// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/waves-motor.tsx.
/* eslint-disable @typescript-eslint/restrict-template-expressions -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {motorAt,motorEnd,slipAt,speedScale} from "../../../core/model/lecture/labs/waves-motor.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Hatch,ochre,print,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,paper,PlaceOnAxis,type SceneProps,seq,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
type Point = [
    number,
    number
];
type Frame = ReturnType<typeof motorAt>;
const polar = (r: number, deg: number): Point => [r * Math.cos(Math.PI * deg / 180), -r * Math.sin(Math.PI * deg / 180)];
const arc = (r: number, from: number, to: number) => `M${polar(r, from)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${polar(r, to)}`;
const rpm = (n: number) => digits(n, 6) + ' r/min';
const degree = (n: number) => digits(n, 5) + '°';
const rate = (n: number) => digits(n, 4) + '%';
// 定子槽和外壳不随场转。N/S 标的是气隙中的磁场波，转子上只有一枚对准键槽的机械标记。
function Section({ scene: v, a }: {
    scene: SceneProps;
    a: Frame;
}) {
    const { p, uid, zh, compact } = v, poles = 2 * p.pairs!, step = 360 / poles;
    const rotor = a.rotor, field = a.mechanical, [nx, ny] = polar(77, field), id = uid + '-laminations', fill = `url(#${id})`;
    const x = compact ? 106 : 135, y = compact ? 121 : 137, s = compact ? .88 : 1.01;
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${s})`, children: [_jsx(Hatch, { "id": id, "c": print, "step": 5, "tilt": 42 }), _jsxs("g", { ...spot('housing', zh ? '固定的定子和外壳' : 'Fixed stator and frame'), children: [seq(4).map(i => _jsxs("g", { "key": i, "transform": `rotate(${45 + 90 * i})`, children: [_jsx("rect", { "x": 91, "y": -13, "width": 21, "height": 26, "rx": 6, "stroke": print, "fill": paper, "strokeWidth": 1.8 }), _jsx("circle", { "cx": 105, "r": 3.1, "fill": faint, "stroke": print })] })), _jsx("circle", { "r": 101, "stroke": print, "fill": paper, "strokeWidth": 2.3 }), _jsx("circle", { "r": 96, "fill": "none", "stroke": fill, "strokeWidth": 7, "opacity": .58 }), seq(24).map(i => _jsxs("g", { "key": i, "transform": `rotate(${i * 15})`, children: [_jsx("path", { "d": "M99 -5H88V5H99", "fill": paper, "stroke": print, "strokeWidth": 1.35 }), _jsx("rect", { "x": 90, "y": -2.8, "width": 6.5, "height": 5.6, "fill": ochre, "fillOpacity": .68, "rx": 1.5 })] })), _jsx("circle", { "r": 87, "fill": paper, "stroke": print, "strokeWidth": 2 })] }), _jsx("g", { ...spot('field', zh ? '蓝三角跟随同一个磁极' : 'Blue triangle tracks the same field pole'), children: seq(poles).map(i => {
                    const angle = field + i * step, [u, b] = polar(77, angle), north = i % 2 === 0;
                    return _jsxs("g", { "key": i, children: [_jsx("path", { "d": arc(77, angle - step * .46, angle + step * .46), "stroke": north ? blue : muted, "opacity": north ? .25 : .15, "strokeLinecap": "butt", "strokeWidth": 17, "fill": "none" }), _jsx("path", { "d": arc(85, angle - step * .46, angle + step * .46), "stroke": north ? blue : muted, "strokeWidth": 2.5, "fill": "none" }), i > 0 && _jsx(Txt, { "x": u, "y": b + 5.6, "w": 18, "c": north ? blue : ink, "text": north ? 'N' : 'S', "size": 15.5, "bold": true })] });
                }) }), _jsxs("g", { "transform": `rotate(${-rotor})`, ...spot('rotor', zh ? '转子和轴的机械标记' : 'Rotor and shaft mark'), children: [_jsx("circle", { "r": 53.5, "stroke": print, "fill": paper, "strokeWidth": 2.1 }), _jsx("circle", { "r": 50, "fill": print, "opacity": .06 }), seq(18).map(i => _jsx("g", { "key": i, "transform": `rotate(${10 + i * 20})`, children: _jsx("rect", { "x": 37, "y": -3, "width": 13, "height": 6, "rx": 3, "stroke": ochre, "strokeWidth": 1.2, "fill": ochre, "fillOpacity": .46 }) })), _jsx("circle", { "r": 32, "fill": "none", "stroke": print, "strokeWidth": 1.5, "opacity": .48 }), _jsx("circle", { "r": 21, "fill": fill, "opacity": .35 }), _jsx("path", { "d": "M13 -4H51V4H13Z", "fill": warm }), _jsx("path", { "d": "M13 -4H10V4H13A14 14 0 1 1 13 -4Z", "fill": paper, "stroke": print, "strokeWidth": 2 }), _jsx("circle", { "cx": 51, "r": 7.3, "fill": warm, "stroke": paper, "strokeWidth": 1.9 })] }), a.gap > 0 && _jsx("path", { "d": arc(62, rotor, field), "stroke": ochre, "strokeWidth": 4, "fill": "none", ...spot('gap', zh ? '磁极与转子标记的累计夹角' : 'Accumulated lag of the rotor mark', 'line') }), _jsxs("g", { ...spot('pole', zh ? '被跟踪的北极' : 'Tracked north pole'), children: [_jsx("path", { "transform": `rotate(${-field})`, "d": "M85 -13L59 0L85 13Z", "fill": blue, "stroke": paper, "strokeWidth": 1.3 }), _jsx(Txt, { "x": nx, "y": ny + 5, "w": 16, "c": paper, "text": "N", "size": 14, "bold": true })] })] });
}
function Numbers({ v, a, hide }: {
    v: SceneProps;
    a: Frame;
    hide: boolean;
}) {
    const { compact, zh, p } = v;
    const line = (id: string, x: number, y: number, w: number, text: string, c = ink, bold = false, size = 17) => _jsx(Txt, { "key": id, "x": x, "y": y, "w": w, "text": text, "c": c, "size": size, "bold": bold, "id": id });
    const sync = (zh ? '磁场 ' : 'Field ') + (hide ? '? r/min' : rpm(a.sync));
    const rotor = (zh ? '转子 ' : 'Rotor ') + (hide ? '? r/min' : rpm(a.rpm));
    const slip = (zh ? '转差率 ' : 'Slip ') + (hide ? '?' : rate(a.slip));
    const gap = (zh ? '落后 ' : 'Lag ') + (hide ? '?' : degree(a.gap));
    const load = (zh ? '负载转矩 ' : 'Load torque ') + rate(p.load!);
    const clock = 't = ' + digits(a.ms, 5) + ' ms';
    const data = digits(p.hz!, 5) + ' Hz  ·  ' + 2 * p.pairs! + (zh ? ' 极' : ' poles');
    const electric = (zh ? '电角 ' : 'Electrical ') + degree(a.electrical), mechanical = (zh ? '磁场机械角 ' : 'Field angle ') + degree(a.mechanical);
    return _jsxs("g", { children: [line('poles', compact ? 106 : 135, 19, 204, data, print, true), line('clock', compact ? 305 : 135, compact ? 22 : 275, 184, clock, ink, true), line('sync', compact ? 305 : 345, compact ? 53 : 25, 181, sync, blue, true, 18), line('rpm', compact ? 305 : 540, compact ? 81 : 25, 181, rotor, warm, true, 18), line('slip', compact ? 305 : 450, compact ? 111 : 220, compact ? 170 : 113, slip, print, true), line('gap', compact ? 305 : 570, compact ? 138 : 220, compact ? 170 : 123, gap, ochre, true), line('load', compact ? 218 : 320, compact ? 235 : 220, compact ? 260 : 145, load, warm, true), line('electrical', compact ? 305 : 349, compact ? 170 : 257, 178, electric, muted), line('mechanical', compact ? 305 : 535, compact ? 195 : 257, 188, mechanical, muted)] });
}
export function SlipMotor(v: SceneProps) {
    const { p, t, zh, compact, counterpart } = v, { w, h } = space(compact);
    const m = useMark(), hide = waitingForMark(m), a = motorAt(p, hide ? 0 : t);
    const scale = speedScale(p), peer = counterpart ? speedScale(counterpart) : scale;
    const max = Math.max(scale.max, peer.max), min = Math.min(scale.min, peer.min);
    const x = compact ? 65 : 333, end = compact ? 371 : 612, top = compact ? 248 : 62, bottom = compact ? 315 : 166;
    const X = (load: number) => x + (end - x) * load / 100, Y = (n: number) => bottom - (n - min) * (bottom - top) / (max - min);
    const speed = (load: number) => Y(a.sync * (1 - slipAt(p, load) / 100));
    const u = X(p.load!), b = Y(a.rpm), by = h - 30, T = (s: number) => 34 + (w - 68) * s / motorEnd;
    const timeAt = (px: number) => {
        const target = (px - 34) * motorEnd / (w - 68);
        const tick = Math.round(target * p.hz!) / p.hz!;
        return tick <= motorEnd && Math.abs(px - T(tick)) < 3 ? tick : target;
    };
    return _jsxs("g", { children: [_jsx(Section, { "scene": v, "a": a }), _jsx(Numbers, { "v": v, "a": a, "hide": hide }), _jsx(Txt, { "x": x - 10, "y": top - 15, "w": 58, "align": "end", "text": "r/min", "c": muted, "size": 16 }), [min, (min + max) / 2, max].map(n => _jsxs("g", { "key": n, children: [_jsx(Txt, { "x": x - 10, "y": Y(n) + 5, "w": 53, "text": digits(n, 5), "c": ink, "align": "end", "size": 16 }), _jsx(Guide, { "x": x, "u": end, "y": Y(n), "v": Y(n), "color": faint, "dash": false })] })), [0, 25, 50, 75, 100].map(load => _jsxs("g", { "key": load, children: [_jsx(Guide, { "x": X(load), "y": top, "u": X(load), "v": bottom, "color": faint, "dash": false }), _jsx(Txt, { "x": X(load), "y": bottom + 21, "w": 53, "text": load + '%', "c": muted, "size": 16 })] })), _jsx(Guide, { "x": u, "y": top - 3, "u": u, "v": bottom + 2, "color": warm, "width": 1.6 }), hide ? _jsx(PlaceOnAxis, { "vertical": true, "x": x - 5, "y": top - 8, "width": end - x + 14, "height": bottom - top + 16, "zero": Y(0), "unit": (top - bottom) / (max - min) }) : _jsx(_Fragment, { children: [_jsx("path", { "d": `M${x} ${Y(a.sync)}H${end}V${speed(100)}L${x} ${speed(0)}Z`, "fill": warm, "fillOpacity": .08 }), _jsx("path", { "d": `M${x} ${Y(a.sync)}H${end}`, "strokeWidth": 2.5, "stroke": blue, ...spot('ns', zh ? '同步转速' : 'Synchronous speed', 'line') }), _jsx("path", { "d": `M${x} ${speed(0)}L${end} ${speed(100)}`, "stroke": warm, "strokeWidth": 3, ...spot('load-line', zh ? '负载转矩与稳态转速' : 'Load torque vs steady rotor speed', 'line') }), _jsx(Guide, { "x": u, "y": Y(a.sync), "u": u, "v": b, "color": ochre, "width": 3.6, "dash": false }), _jsx(Dot, { "x": u, "y": Y(a.sync), "c": blue, "r": 5 }), _jsx(Dot, { "x": u, "y": b, "c": warm, "r": 7, "id": "operating", "name": zh ? '当前稳态工作点' : 'Operating point' }), _jsx(Drag, { "cx": u, "cy": b, "r": 25, "control": "load", "value": px => (px - x) * 100 / (end - x), "fixed": true })] }), m?.value !== undefined && _jsxs("g", { "data-mark": "", "pointerEvents": "none", children: [_jsx(Guide, { "x": x, "y": Y(m.value), "u": end, "v": Y(m.value), "color": teal, "width": 2 }), _jsx(Dot, { "x": u, "y": Y(m.value), "c": teal, "open": true, "r": 9.5 })] }), m?.phase === 'done' && _jsx("circle", { "data-answer": "", "cx": u, "cy": b, "r": 6.5, "fill": warm, "stroke": paper, "strokeWidth": 1.6 }), hide ? _jsx(Txt, { "x": w / 2, "y": by + 9, "w": w - 23, "c": warm, "bold": true, "text": zh ? '沿橙色竖线标出转子转速' : 'Mark rotor speed on the orange line' }) : _jsx(_Fragment, { children: [_jsx(Guide, { "x": T(0), "y": by, "u": T(motorEnd), "v": by, "color": muted, "dash": false }), _jsx(Guide, { "x": T(0), "y": by, "u": T(t), "v": by, "color": print, "width": 3, "dash": false }), seq(5).map(i => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": T(i * .04), "u": T(i * .04), "y": by - 5, "v": by + 5, "color": muted, "dash": false }), _jsx(Txt, { "x": T(i * .04), "y": by + 23, "w": 63, "text": String(i * 40) + (i === 4 ? ' ms' : ''), "c": muted, "size": 16 })] })), _jsx(Dot, { "x": T(t), "y": by, "c": print, "r": 7.5 }), _jsx(Drag, { "control": "time", "cx": T(t), "cy": by, "r": 23, "value": timeAt, "fixed": true })] })] });
}

/* eslint-enable @typescript-eslint/restrict-template-expressions -- End of generated scene lint override. */