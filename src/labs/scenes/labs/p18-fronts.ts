// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-fronts.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {fronts} from "../../../core/model/lecture/labs/waveflow.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,num,Pick,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,Guide,ink,muted,type SceneProps,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
export function Doppler({ p, t, zh, compact, uid }: SceneProps) {
    const { w, h } = space(compact), a = fronts(p, t), id = uid + '-wave-window';
    const unit = (w - 46) / 11, X = (v: number) => 23 + unit * (v + 2.5), y = compact ? 141 : 111;
    const source = X(a.x), receive = X(a.observer), gap = Math.abs(a.x - a.observer) * a.lambda;
    const sub = a.ratio < 1, passing = t === 2 && a.v !== 0, forward = !a.v || t < 2, direction = forward ? 1 : -1;
    const frequency = a.measured !== null ? num(a.measured) + ' Hz' : passing ? zh ? '经过接收点' : 'At passage' :
        t < 2 ? zh ? '波还没到' : 'No arrival' : zh ? '不能读作单一音调' : 'No single tone';
    const sourceName = zh ? '声源' : 'Source', receiver = zh ? '接收点' : 'Receiver';
    const ma = 'Ma = ' + num(a.ratio, 4), label = zh ? '拖声源经过接收点' : 'Move the emitter';
    const inAir = a.waves.map(q => X(q.x + direction * q.r));
    const pick = inAir[2]! < 12 ? 0 : 1, one = inAir[pick]!, two = inAir[pick + 1]!;
    const front = (a.c - a.v) / a.f, rear = (a.c + a.v) / a.f;
    const spacing = forward ? front : rear;
    const dist = (zh ? '相距 ' : 'Gap ') + num(gap, 4) + ' m';
    const dY = y - (compact ? 70 : 49), height = h - 152, dim = zh ? '相邻波面' : 'Two fronts';
    const after = !a.v ? zh ? '波距' : 'Spacing' : forward ? zh ? '前方波距' : 'Ahead' : zh ? '后方波距' : 'Behind';
    const call = passing ? (a.angle ? 'μ = ' + num(a.angle * 180 / Math.PI) + '°' : zh ? '波距不适用' : 'No local spacing') :
        sub ? after + ' ' + num(spacing) + ' m' : a.angle ? 'μ = ' + num(a.angle * 180 / Math.PI) + '°' : zh ? '前方波面堆叠' : 'Fronts pile up';
    const spec = 'c = ' + num(a.c) + ' m/s', motion = 'v = ' + num(a.v) + ' m/s';
    return _jsxs("g", { "role": "group", "aria-label": [ma, dist, call, frequency].join(' · '), children: [_jsx(Txt, { "x": w * .23, "y": 23, "w": w * .43, "text": ma, "id": "mach", "bold": true }), _jsx(Txt, { "x": w * .726, "y": 23, "w": w * .52, "text": dist, "id": "separation" }), _jsx("defs", { children: _jsx("clipPath", { "id": id, children: _jsx("rect", { "x": 7, "y": 35, "width": w - 14, "height": height }) }) }), _jsxs("g", { "clipPath": `url(#${id})`, children: [_jsx(Guide, { "x": 12, "y": y, "u": w - 12, "v": y }), a.waves.map(v => _jsx("circle", { "key": v.i, "cx": X(v.x), "cy": y, "r": v.r * unit, "fill": "none", "stroke": v.i % 2 ? teal : blue, "strokeWidth": 1.75, "strokeOpacity": .57, ...spot('burst' + v.i, (zh ? '波面半径 ' : 'Wavefront radius ') + num(v.r * a.lambda) + ' m') })), sub && !passing && _jsxs("g", { ...spot('width', dim + ' ' + num(spacing) + ' m'), children: [[one, two].map((u, i) => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": u, "y": y, "u": u, "v": dY, "color": ink, "width": 1.3 }), _jsx(Dot, { "x": u, "y": y, "r": 4, "c": ink })] })), _jsx("path", { "d": `M${one} ${dY + 5}v-10m0 5H${two}m0 -5v10`, "stroke": ink, "strokeWidth": 2.4, "fill": "none" }), _jsx(Txt, { "x": (one + two) / 2, "y": dY - 10, "w": 60, "text": "\u03BB\u2032", "bold": true, "size": 17 })] }), a.angle !== null && [-1, 1].map(i => {
                        const angle = a.angle!;
                        return _jsx(Guide, { "key": i, "x": source, "y": y, "u": source - w * 4 * Math.cos(angle), "v": y + i * 4 * w * Math.sin(angle), "color": warm, "width": 3, "dash": false });
                    }), a.angle !== null && _jsxs("g", { children: [_jsx("path", { "d": `M${source - 42} ${y}a42 42 0 0 1 ${42 - 42 * Math.cos(a.angle)} ${-42 * Math.sin(a.angle)}`, "fill": "none", "stroke": warm, "strokeWidth": 2.3 }), _jsx(Guide, { "x": source - 60, "y": y, "u": source, "v": y, "color": warm, "width": 1.8 })] }), a.ratio === 1 && _jsx("path", { "d": `M${source} ${y - 36}v72`, "stroke": warm, "strokeWidth": 2.5, "strokeDasharray": "4 4" }), _jsx(Dot, { "x": receive, "y": y, "c": warm, "r": 11, "open": true, "id": "listener", "name": receiver }), _jsx(Dot, { "x": source, "y": y, "r": 7, "id": "source", "name": sourceName }), a.v > 0 && _jsx(Arrow, { "x1": source, "y1": y, "x2": source + 25, "y2": y, "color": blue, "width": 2.7 })] }), _jsx(Txt, { "x": source, "y": y - 19, "w": 88, "text": sourceName, "c": blue, "bold": true }), _jsx(Txt, { "x": receive, "y": y + 35, "w": 98, "text": receiver, "c": warm, "bold": true }), !!a.v && _jsx(Drag, { "cx": source, "cy": y, "control": "time", "value": u => (u - X(0)) / (1.5 * unit), "label": label }), _jsx(Txt, { "x": w * .24, "y": h - 92, "w": w * .45, "text": spec, "size": 16, "c": muted }), _jsx(Txt, { "x": w * .74, "y": h - 92, "w": w * .45, "text": motion, "size": 16, "c": muted }), sub && a.v > 0 ? _jsxs("g", { children: [[front, rear].map((z, i) => {
                        const active = !passing && forward === (i === 0);
                        const name = (i ? zh ? '后方 ' : 'Behind ' : zh ? '前方 ' : 'Ahead ') + num(z, 4) + ' m';
                        const x = w * (i + .5) / 3;
                        return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": x, "y": h - 58, "w": w * .32, "text": name, "c": active ? ink : muted, "bold": active, "id": 'spacing' + i, "size": 17 }), active && _jsx("path", { "d": `M${x - w * .095} ${h - 50}h${w * .19}`, "stroke": teal, "strokeWidth": 2.5 })] });
                    }), _jsx(Txt, { "x": w * 5 / 6, "y": h - 58, "w": w * .31, "text": frequency, "bold": true, "size": 20, "id": "pitch", "c": blue })] }) : _jsxs("g", { children: [_jsx(Txt, { "x": w * .24, "y": h - 58, "w": w * .46, "text": call, "c": sub ? ink : warm, "bold": true, "id": sub ? 'spacing' : 'angle' }), _jsx(Txt, { "x": w * .75, "y": h - 58, "w": w * .47, "text": frequency, "bold": true, "size": 20, "id": "pitch", "c": blue })] }), [.25, 1, 1.5].map((k, i) => k * a.c <= 1e6 && _jsx(Pick, { "key": k, "x": w * (i + .5) / 3, "y": h - 14, "w": w * .31, "text": 'Ma = ' + k, "value": k * a.c, "active": k === a.ratio, "control": "velocity" }))] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */