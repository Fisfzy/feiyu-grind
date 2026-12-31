// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/drive-foc.tsx.
import {rad} from "../../../core/model/lecture/labs/drive-angles.js";
import {focAt,focPeriod} from "../../../core/model/lecture/labs/drive-foc.js";
import {phaseNames} from "../../../core/model/lecture/labs/drive-phase.js";
import {fmt,type Params} from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {arc,band,polar,VerticalGuess} from "./drive-paper.js";
import {Dot,ochre,Pick,print,signed,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Tap} from "./step-paper.js";
type State = ReturnType<typeof focAt>;
const colors = [blue, warm, ochre];
const scale = 9;
function Frame() {
    return _jsx(_Fragment, { children: [_jsx("circle", { "r": 66, "fill": paper, "stroke": print, "strokeWidth": 1.4 }), _jsx("circle", { "r": 63, "fill": "none", "stroke": print, "strokeWidth": 4.5, "opacity": .08 }), _jsx("circle", { "r": scale * 5, "fill": "none", "stroke": faint, "strokeDasharray": "3 5", "strokeWidth": 1.5 }), seq(24).map(i => _jsx("path", { "transform": `rotate(${15 * i})`, "key": i, "d": i % 3 ? 'M62 0H65' : 'M58 0H65', "stroke": print, "strokeWidth": i % 3 ? .8 : 1.6, "opacity": .55 }))] });
}
// 左图比较的是两组分量数值。实际电流已投影到真实 d、q，空心点始终编辑给定值。
function RotorFrame({ p, a, zh }: {
    p: Params;
    a: State;
    zh: boolean;
}) {
    const x = a.d * scale, y = -a.q * scale, cx = p.idref! * scale, cy = -p.iqref! * scale;
    const from = Math.atan2(-cy, cx) / rad;
    return _jsx(_Fragment, { children: [_jsx(Frame, {}), _jsx(Guide, { "x": -63, "u": 66, "y": 0, "v": 0, "dash": false, "color": muted }), _jsx(Guide, { "x": 0, "u": 0, "y": 63, "v": -66, "dash": false, "color": muted }), _jsx(Txt, { "x": 78, "y": 5, "text": "d", "w": 17, "c": ink, "bold": true }), _jsx(Txt, { "x": 11, "y": -68, "text": "q", "w": 17, "c": ink, "bold": true }), _jsxs("g", { ...spot('true-dq', zh ? '真实转子轴上的电流分量' : 'Current components in the true rotor frame', 'line'), children: [_jsx(Guide, { "x": x, "y": y, "u": x, "v": 0, "color": blue }), _jsx(Guide, { "x": x, "y": y, "u": 0, "v": y, "color": teal }), _jsx(Guide, { "x": 0, "y": 0, "u": x, "v": 0, "color": blue, "dash": false, "width": 3 }), _jsx(Guide, { "x": 0, "y": 0, "u": 0, "v": y, "color": teal, "dash": false, "width": 3 })] }), !!p.error && a.magnitude > 0 && _jsx(_Fragment, { children: [_jsx("path", { "d": arc(a.magnitude * scale, from, from + p.error), "stroke": ochre, "strokeWidth": 2, "fill": "none", "strokeDasharray": "3 3" }), _jsx(Guide, { "x": 0, "y": 0, "u": cx, "v": cy, "color": print, "width": 2 })] }), _jsx(Arrow, { "x1": 0, "y1": 0, "x2": x, "y2": y, "color": teal, "width": 3.8 }), _jsx(Dot, { "x": 0, "y": 0, "r": 3, "c": ink }), _jsx("circle", { "cx": cx, "cy": cy, "r": 8.5, "fill": blue, "fillOpacity": .04, "stroke": blue, "strokeWidth": 2.3, ...spot('command', zh ? '给定 d、q 电流' : 'Commanded d and q currents') }), _jsx(Drag, { "cx": cx, "cy": cy, "control": "idref", "vertical": { control: 'iqref', value: (_, v) => -v / scale }, "value": u => u / scale, "label": zh ? '左右调 d 给定，上下调 q 给定' : 'Left or right for commanded d, up or down for commanded q', "r": 22 })] });
}
function FixedFrame({ p, a, zh }: {
    p: Params;
    a: State;
    zh: boolean;
}) {
    const x = a.alpha * scale, y = -a.beta * scale, i = p.probe!, phase = i * 120;
    const [d, e] = polar(60, a.theta), [u, v] = polar(a.current * scale, phase);
    return _jsx(_Fragment, { children: [_jsx(Frame, {}), phaseNames.map((name, index) => {
                const angle = 120 * index, [x, y] = polar(64, angle), [ax, ay] = polar(77, angle), c = colors[index]!;
                const tx = index === 2 ? ax - 5 : ax, ty = index === 2 ? ay - 5 : ay;
                return _jsxs("g", { "key": name, children: [_jsx(Guide, { "x": -x, "y": -y, "u": x, "v": y, "color": index === i ? c : faint, "width": index === i ? 1.7 : 1.2, "dash": false }), _jsx("path", { "d": band(60, 65, angle - 10, angle + 10), "fill": c, "opacity": index === i ? 1 : .52 }), _jsx(Txt, { "x": tx, "y": ty + 5, "w": 22, "text": name, "size": 18, "c": c, "bold": true }), _jsx(Tap, { "control": "probe", "value": index, "label": zh ? name + ' 相投影' : 'Project onto ' + name, "x": tx, "y": ty, "h": 30, "w": 35, "at": "keep" })] });
            }), _jsxs("g", { ...spot('rotating-d', zh ? '真实 d 轴' : 'True rotating d axis', 'line'), children: [_jsx("path", { "d": `M${-d} ${-e}L${d} ${e}`, "stroke": ochre, "strokeWidth": 2.2, "opacity": .8 }), _jsx("path", { "transform": `rotate(${-a.theta})`, "d": "M63 0L52 -5V5Z", "fill": ochre })] }), _jsxs("g", { ...spot('picked-axis', zh ? '相轴投影' : 'Signed phase projection', 'line'), children: [_jsx(Guide, { "x": x, "y": y, "u": u, "v": v, "color": colors[i]!, "width": 2 }), _jsx(Guide, { "x": 0, "y": 0, "u": u, "v": v, "color": colors[i]!, "dash": false, "width": 4 }), _jsx(Dot, { "x": u, "y": v, "r": 5.1, "c": colors[i]! })] }), _jsx(Arrow, { "x1": 0, "y1": 0, "x2": x, "y2": y, "color": teal, "width": 3.8 }), _jsx(Dot, { "x": 0, "y": 0, "r": 3.1, "c": ink })] });
}
export function VectorFOC({ p, t, zh, compact }: SceneProps) {
    const waiting = waitingForMark(useMark()), now = waiting ? 0 : t, a = focAt(p, now), probe = p.probe!;
    const left = compact ? 46 : 299, w = compact ? 319 : 310, mid = compact ? 330 : 242, h = compact ? 34 : 44;
    const X = (t: number) => left + w * t / focPeriod, Y = (i: number) => mid - h * i / 8;
    const samples = waiting ? [] : [...seq(121).map(i => i * focPeriod / 120), now].sort((l, r) => l - r).map(t => ({ x: X(t), abc: focAt(p, t).abc }));
    const x0 = compact ? 146 : 452, x1 = compact ? 374 : 612, bar = compact ? 246 : 113, error = x0 + (x1 - x0) * (p.error! + 180) / 360;
    const x = compact ? 99 : 127, y = compact ? 190 : 234, row = compact ? 278 : 168;
    const fx = compact ? 18 : 31, fw = compact ? 160 : 192;
    return _jsx(_Fragment, { children: [_jsx(Txt, { "x": compact ? 8 : 18, "y": 19, "w": compact ? 87 : 108, "align": "start", "text": zh ? '转子系' : 'Rotor', "size": 17, "bold": true }), _jsx(Txt, { "x": compact ? 296 : 532, "y": 19, "w": 180, "text": zh ? '静止系   α β' : 'Stationary   α β', "size": 17, "bold": true }), _jsx("g", { "transform": compact ? 'translate(96 102)' : 'translate(126 124) scale(1.35)', children: _jsx(RotorFrame, { "p": p, "a": a, "zh": zh }) }), _jsx("g", { "transform": compact ? 'translate(296 102)' : 'translate(354 85) scale(.91)', children: _jsx(FixedFrame, { "p": p, "a": a, "zh": zh }) }), _jsx(Txt, { "x": x, "y": y, "w": compact ? 182 : 239, "text": `d ${signed(a.d, 4)} A   q ${signed(a.q, 4)} A`, "c": teal, "bold": true, "id": "dq-current" }), _jsx(Txt, { "x": compact ? 296 : 532, "y": compact ? 190 : 48, "w": compact ? 190 : 193, "text": `θₑ ${fmt(a.theta, 2)}°   θₘ ${fmt(a.shaft, 2)}°`, "size": 16, "id": "angles" }), _jsx(Txt, { "x": x, "y": y + 23, "w": compact ? 182 : 220, "text": `ψd  ${fmt(a.psiD, 2)} mWb`, "c": blue, "id": "flux-axis" }), _jsx(Guide, { "x": fx, "y": y + 33, "u": fx + fw, "v": y + 33, "color": faint, "width": 4, "dash": false }), _jsx(Guide, { "x": fx, "y": y + 33, "u": fx + fw * a.psiD / 180, "v": y + 33, "color": blue, "width": 4, "dash": false }), _jsx("path", { "d": `M${fx + fw * 100 / 180} ${y + 28}v10`, "stroke": print, "strokeWidth": 1.8, ...spot('pm', zh ? '永磁磁链 100 mWb' : 'Magnet linkage 100 mWb') }), _jsx(Txt, { "x": compact ? 296 : 127, "y": compact ? 217 : 297, "w": compact ? 186 : 232, "text": `T = ${signed(a.torque)} N·m`, "c": teal, "size": 19, "bold": true, "id": "torque" }), _jsx(Txt, { "x": compact ? 72 : 532, "y": compact ? 251 : 87, "w": compact ? 132 : 184, "text": (zh ? '角误差 ' : 'Error ') + signed(p.error!) + '°', "c": ochre, "bold": true, "id": "angle-error" }), _jsx(Guide, { "x": x0, "y": bar, "u": x1, "v": bar, "dash": false, "color": faint, "width": 4 }), seq(5).map(i => _jsx("path", { "key": i, "d": `M${x0 + i * (x1 - x0) / 4} ${bar - 5}v10`, "stroke": ochre, "strokeWidth": i === 2 ? 2.2 : 1.1 })), _jsx(Dot, { "x": error, "y": bar, "c": ochre, "r": 7 }), _jsx(Drag, { "cx": error, "cy": bar, "control": "error", "r": 19, "value": u => 360 * (u - x0) / (x1 - x0) - 180 }), phaseNames.map((name, i) => {
                const c = colors[i]!;
                return _jsx("g", { "key": name, children: _jsx(Pick, { "x": compact ? 70 + 130 * i : 316 + 124 * i, "y": row, "w": compact ? 128 : 120, "active": i === probe, "text": name + '  ' + (waiting ? '?' : signed(a.abc[i]!, 4)) + ' A', "control": "probe", "value": i, "c": c, "size": 17 }) });
            }), [-8, 0, 8].map(i => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": left, "y": Y(i), "u": left + w, "v": Y(i), "color": i ? faint : muted, "dash": !!i }), _jsx(Txt, { "x": left - 8, "y": Y(i) + 5, "w": 36, "text": String(i), "size": 15, "c": muted, "align": "end" })] })), [0, 5, 10, 15, 20].map(ms => _jsxs("g", { "key": ms, children: [_jsx(Guide, { "x": X(ms / 1000), "y": mid - h, "u": X(ms / 1000), "v": mid + h, "color": faint, "width": 1, "dash": false }), _jsx(Txt, { "x": X(ms / 1000), "y": mid + h + 23, "w": 61, "text": ms + ' ms', "size": 15, "c": waiting && ms === 5 ? blue : muted })] })), !waiting && _jsx(_Fragment, { children: [[...seq(3).filter(i => i !== probe), probe].map(i => _jsx(Trace, { "key": i, "c": colors[i]!, "id": 'phase-' + i, "name": phaseNames[i]! + (zh ? ' 相电流' : ' current'), "width": i === probe ? 2.8 : 1.8, "opacity": i === probe ? 1 : .66, "points": samples.map(s => [s.x, Y(s.abc[i]!)].join(',')).join(' ') })), _jsx(Guide, { "x": X(now), "y": mid - h, "u": X(now), "v": mid + h, "color": muted }), seq(3).map(i => i !== probe && _jsx(Dot, { "key": i, "x": X(now), "y": Y(a.abc[i]!), "r": 4, "c": colors[i]! })), _jsx(Dot, { "x": X(now), "y": Y(a.current), "r": 6, "c": colors[probe]! }), _jsx(Drag, { "cx": X(now), "cy": Y(a.current), "control": "time", "r": 19, "label": zh ? '拖动三相电流时间点' : 'Scrub three-phase currents', "value": u => {
                            const f = (u - left) / w, notch = Math.round(f * 12) / 12;
                            return (Math.abs(notch - f) * w < 4 ? notch : f) * focPeriod;
                        } })] }), _jsx(VerticalGuess, { "x": X(.005), "y": mid - h, "h": 2 * h, "zero": mid, "unit": -h / 8, "value": focAt(p, .005).current })] });
}
