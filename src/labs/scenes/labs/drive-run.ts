// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/drive-run.tsx.
import {inductionRun,inductionTorque,runEnd,runningAt,syncRPM} from "../../../core/model/lecture/labs/drive-run.js";
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {arc,band,Shaft,shift,VerticalGuess} from "./drive-paper.js";
import {Dot,Hatch,ochre,print,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
type State = ReturnType<typeof runningAt>;
// 制动盘和轴端白点共用积分角，卡钳固定。外圈箭头方向分开，弧长代表力矩大小。
function Disc({ a, uid, zh }: {
    a: State;
    uid: string;
    zh: boolean;
}) {
    const metal = uid + '-disc', pressed = a.brake > 0;
    return _jsxs("g", { ...spot('shaft', zh ? '轴端制动盘和固定卡钳' : 'Shaft disc and fixed caliper'), children: [_jsx(Hatch, { "id": metal, "c": print, "step": 4, "tilt": 50 }), _jsx("circle", { "r": 52, "fill": paper, "stroke": print, "strokeWidth": 1.6 }), _jsx("circle", { "r": 50, "fill": print, "fillOpacity": .07, "stroke": print, "strokeWidth": .8 }), [34, 37, 42, 49].map(r => _jsx("circle", { "key": r, "r": r, "stroke": print, "strokeOpacity": .42, "strokeWidth": .8, "fill": "none" })), _jsx("circle", { "r": 30, "fill": `url(#${metal})`, "fillOpacity": .5, "stroke": print, "strokeWidth": 1.6 }), _jsx("circle", { "r": 26, "fill": paper, "stroke": print, "strokeWidth": 1.2 }), _jsx("circle", { "r": 21, "fill": blue, "fillOpacity": .12, "stroke": print, "strokeWidth": 1 }), seq(6).map(i => _jsx("circle", { "key": i, "transform": shift(17, i * 60), "r": 2, "fill": print })), _jsx(Shaft, { "angle": a.angle, "r": 11 }), _jsxs("g", { "transform": shift(32, a.angle), children: [_jsx("circle", { "r": 5, "fill": paper, "stroke": print, "strokeWidth": 1.5 }), _jsx("circle", { "r": 2.2, "fill": blue })] }), _jsxs("g", { "transform": pressed ? '' : 'translate(5 0)', children: [_jsx("path", { "d": band(36, 55, -30, 30), "fill": paper, "stroke": print, "strokeWidth": 1.7 }), _jsx("path", { "d": band(37, 54, -29, 29), "fill": pressed ? warm : muted, "fillOpacity": pressed ? .72 : .14 }), _jsx("path", { "d": arc(43, -23, 23), "stroke": print, "strokeWidth": 3, "fill": "none" }), [-20, 20].map(u => _jsx("circle", { "key": u, "transform": shift(47, u), "r": 2.1, "fill": print }))] }), [a.torque, a.brake].map((m, i) => {
                const dir = i ? -1 : 1, start = dir * 37, beta = dir * 5 * m, c = i ? warm : teal;
                if (!m)
                    return null;
                return _jsxs("g", { "key": i, "transform": `rotate(${-start})`, children: [_jsx("path", { "d": arc(62, 0, beta), "fill": "none", "stroke": c, "strokeWidth": 3 }), _jsx("path", { "transform": `rotate(${-beta}) scale(1 ${dir * Math.min(1, m / 2)})`, "d": "M56 1h12l-6 -10Z", "fill": c })] });
            })] });
}
function stateText(a: State, zh: boolean) {
    if (a.held)
        return zh ? '静止 · 制动保持' : 'Held at rest';
    if (!a.alpha)
        return zh ? '转矩平衡' : 'In balance';
    if (a.alpha > 0)
        return zh ? '转速上升' : 'Speed rising';
    return zh ? '转速下降' : 'Speed falling';
}
export function InductionRun({ p, t, zh, uid, compact }: SceneProps) {
    const mark = useMark(), waiting = waitingForMark(mark), u = waiting ? 0 : t, a = runningAt(p, u);
    const run = inductionRun(p), load = p.load!, delay = p.after!, limit = run.limit;
    const x = compact ? 182 : 312, r = compact ? 365 : 605, w = r - x, zero = compact ? 153 : 133, top = compact ? 43 : 32;
    const X = (v: number) => x + w * v / syncRPM, Y = (n: number) => zero - (zero - top) * n / 30;
    const left = compact ? 58 : 312, base = compact ? 329 : 256, height = compact ? 98 : 81;
    const U = (s: number) => left + (r - left) * s / runEnd, V = (v: number) => base - v * height / syncRPM;
    const unstable = a.on && run.outcome === 'unstable' && !a.held;
    const show = waiting ? '' : unstable ? (zh ? '不稳定平衡' : 'Unstable balance') : stateText(a, zh), info = compact ? 208 : 269;
    const label = zh ? '加载' : 'Brake', lit = a.on;
    const brakeTime = `${label} ${unstable ? '≈ ' : ''}${fmt(delay, unstable ? 6 : 4)} s`;
    const ticks = [0, 750, 1500];
    return _jsx(_Fragment, { children: [_jsx("g", { "transform": compact ? 'translate(74 95)' : 'translate(126 126) scale(1.37)', children: _jsx(Disc, { "a": a, "zh": zh, "uid": uid }) }), _jsx(Txt, { "x": compact ? 66 : 65, "y": 21, "w": 120, "text": `Tₑ ${fmt(a.torque, 2)} N·m`, "c": teal, "size": 17, "bold": true, "id": "motor-t" }), _jsx(Txt, { "x": 198, "y": 21, "w": 125, "text": `${lit ? (zh ? '负载' : 'Load') : (zh ? '预设' : 'Set')} ${fmt(load, 2)} N·m`, "c": warm, "size": 17, "bold": true, "id": "brake-t" }), _jsx(Txt, { "x": compact ? 334 : 463, "y": 21, "w": compact ? 120 : 300, "text": `${zh ? '峰值' : 'Peak'} ${fmt(a.peak, 2)} N·m`, "size": 16, "c": ink, "id": "peak-t" }), _jsx(Txt, { "x": compact ? 74 : 126, "y": compact ? 181 : 244, "w": compact ? 142 : 235, "text": show, "size": compact ? 16 : 19, "c": a.held ? warm : blue, "bold": true, "id": "shaft-state" }), [0, 10, 20, 30].map(n => _jsxs("g", { "key": n, children: [_jsx(Guide, { "x": x, "y": Y(n), "u": r, "v": Y(n), "color": n ? faint : muted, "dash": !!n }), _jsx(Txt, { "x": x - 8, "y": Y(n) + 5, "w": 30, "align": "end", "text": String(n), "size": 15, "c": muted })] })), ticks.map((v, i) => _jsx(Txt, { "key": i, "x": X(v), "y": zero + 22, "w": 66, "text": i === 1 ? 'r/min' : String(v), "size": 16, "c": muted })), _jsx(Trace, { "points": poly(120, f => [X(f * syncRPM), Y(inductionTorque(a.peak, f * syncRPM))]), "c": teal, "id": "available", "width": 3, "name": zh ? '电机转矩随速度变化' : 'Motor torque versus speed' }), _jsx(Dot, { "x": X(1125), "y": Y(a.peak), "c": teal, "r": 4 }), _jsx(Guide, { "x": x, "y": Y(load), "u": r, "v": Y(load), "color": warm, "dash": !lit, "width": 2.4 }), !waiting && lit && _jsx(_Fragment, { children: ['barrier' in limit && limit.barrier !== undefined && _jsx(Dot, { "x": X(limit.barrier), "y": Y(load), "r": 5, "c": warm, "open": true }), 'upper' in limit && _jsx(Dot, { "x": X(limit.upper), "y": Y(load), "r": 5, "c": teal, "open": true })] }), _jsx(Guide, { "x": X(a.rpm), "y": Y(a.torque), "u": X(a.rpm), "v": zero, "color": blue }), !waiting && _jsx(Arrow, { "x1": X(a.rpm), "y1": Y(a.load), "x2": X(a.rpm), "y2": Y(a.torque), "color": blue, "width": 3.4 }), _jsx(Dot, { "x": X(a.rpm), "y": Y(a.torque), "c": blue, "r": 6.5, "id": "running", "name": zh ? '当前工作点' : 'Operating point' }), _jsx(Dot, { "x": r + 12, "y": Y(load), "c": warm, "r": 7 }), _jsx(Drag, { "control": "load", "cx": r + 12, "cy": Y(load), "r": 19, "value": (_, py) => (zero - py) * 30 / (zero - top) }), _jsx(Txt, { "x": compact ? 11 : 126, "y": info, "w": compact ? 215 : 242, "text": waiting ? 'n   /   r/min' : `n = ${fmt(a.rpm, 2)} r/min`, "align": compact ? 'start' : 'middle', "size": 19, "c": blue, "bold": true, "id": "shaft-rpm" }), _jsx(Txt, { "x": compact ? 383 : 126, "y": compact ? info : 296, "w": 141, "text": `t = ${fmt(u, 4)} s`, "align": compact ? 'end' : 'middle', "size": 17, "bold": true }), ticks.map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": left, "y": V(v), "u": r, "v": V(v), "color": v ? faint : muted, "dash": !!v }), _jsx(Txt, { "x": left - 9, "y": V(v) + 5, "w": 44, "align": "end", "text": String(v), "c": muted, "size": 16 })] })), [0, .6, 1.2, 1.8, 2.4].map(s => _jsxs("g", { "key": s, children: [_jsx(Guide, { "x": U(s), "y": base - height, "u": U(s), "v": base, "color": faint, "width": 1, "dash": false }), _jsx(Txt, { "x": U(s), "y": base + 21, "w": 59, "text": s + ' s', "c": s === runEnd && waiting ? blue : muted, "size": 15 })] })), !waiting && _jsx(_Fragment, { children: [_jsx(Trace, { "points": [...seq(201).map(i => runEnd * i / 200), delay, u].sort((a, b) => a - b)
                            .map(time => [U(time), V(run.at(time).rpm)].join(',')).join(' '), "c": blue, "width": 2.8, "id": "motion", "name": zh ? '实算转速与时间' : 'Computed speed over time' }), _jsx(Guide, { "x": U(u), "y": base - height, "u": U(u), "v": base, "color": blue }), _jsx(Dot, { "x": U(u), "y": V(a.rpm), "c": blue, "r": 6.5 }), _jsx(Drag, { "cx": U(u), "cy": V(a.rpm), "r": 23, "control": "time", "label": zh ? '沿转速曲线拖时间' : 'Scrub shaft speed over time', "value": px => {
                            const time = (px - left) * runEnd / (r - left);
                            return Math.abs(time - delay) < .033 ? delay : time;
                        } })] }), _jsx(Guide, { "x": U(delay), "y": base - height, "u": U(delay), "v": base + 4, "color": ochre, "width": 2 }), _jsx("path", { "d": `M${left} ${base + 47}H${U(1.2)}`, "stroke": ochre, "strokeWidth": 2, "strokeLinecap": "round", "opacity": .48 }), _jsx("path", { "d": `M${U(delay)} ${base + 32}l9 16h-18Z`, "fill": ochre, ...spot('apply', brakeTime) }), _jsx(Txt, { "x": r + 20, "y": base + 49, "w": 145, "align": "end", "text": brakeTime, "c": ochre, "bold": true, "size": 17 }), _jsx(Drag, { "cx": U(delay), "cy": base + 43, "r": 21, "control": "after", "value": px => (px - left) * runEnd / (r - left) }), _jsx(VerticalGuess, { "x": r, "y": base - height, "h": height, "zero": base, "unit": -height / syncRPM, "value": run.at(runEnd).rpm })] });
}
