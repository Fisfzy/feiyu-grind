// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/benchwork-sourceport.tsx.
import {port} from "../../../core/model/lecture/labs/benchwork-sourceport.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Fixed,num,Ohms,Scale,Supply} from "./benchwork-paper.js";
import {Junction,layout,navy,Resistor,Wire} from "./devices-paper.js";
import {Arrow,blue,Guide,muted,paper,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Label,Tap} from "./step-paper.js";
type Port = ReturnType<typeof port>;
function Original({ a, w, hide, trying, zh }: {
    a: Port;
    w: number;
    hide: boolean;
    trying: boolean;
    zh: boolean;
}) {
    const l = 18, x = w * .212, r = w * .498, node = w * .662, load = w * .927, y = 44, b = 201;
    return _jsxs("g", { children: [_jsx(Wire, { "d": `M${l} ${y}V${b}H${load}V${y}H${load - 20}M${node} ${y}V141` }), [true, false].map(one => {
                const i = one ? 1 : 2, v = one ? a.e1 : a.e2, d = one ? a.r1 : a.r2, h = one ? y : 141;
                const off = one ? a.short1 : a.short2, amps = one ? a.i1 : a.i2;
                const label = `E${one ? '₁' : '₂'} ${num(off ? 0 : v)} V`, c = off ? muted : one ? blue : warm;
                const active = one ? a.phase === 1 : a.phase === 2;
                return _jsxs("g", { "key": i, children: [_jsx(Wire, { "d": `M${l} ${h}H${node}`, "width": active ? 3.7 : 2.3, "tone": active ? c : navy }), off ? _jsxs("g", { ...spot('short' + i, zh ? '零伏理想源等效为导线' : 'Wire in place of a zero-volt source'), children: [_jsx(Guide, { "x": x - 23, "u": x + 23, "y": h, "v": h, "color": teal, "width": 4.6, "dash": false }), [x - 23, x + 23].map(u => _jsx(Junction, { "key": u, "x": u, "y": h, "tone": teal }))] }) : _jsx("g", { "transform": `translate(${x} ${h}) rotate(90)`, children: _jsx(Supply, { "id": 'e' + i, "value": v, "min": -12, "max": 12, "x": 0, "y": 0, "trying": trying }) }), _jsx(Label, { "x": x, "y": h + 42, "text": label, "tone": c, "width": w * .282, "size": 17, "strong": true, "id": 'source' + i }), trying && _jsx(_Fragment, { children: [_jsx(Guide, { "x": x - 25, "u": x + 25, "y": h + 47, "v": h + 47, "color": c, "dash": false, "width": 1.8 }), _jsx(Tap, { "x": x, "y": h + 38, "w": 90, "h": 32, "control": "time", "value": i, "label": zh ? '只留 E' + i : 'E' + i + ' only' })] }), _jsx(Ohms, { "id": 'r' + i, "x": r, "y": h, "w": w * .214, "word": `R${one ? '₁' : '₂'} ${num(d)} kΩ`, "n": d, "max": 10, "trying": trying }), !hide && amps !== 0 && _jsx(Arrow, { "x1": amps > 0 ? x + 31 : r - w * .107 - 2, "x2": amps > 0 ? r - w * .107 - 2 : x + 31, "y1": h, "y2": h, "color": amps > 0 ? teal : warm, "width": 2.6 })] });
            }), _jsx(Wire, { "d": `M${node} ${y}h16L${load - 20} ${a.open ? y - 24 : y}`, "tone": blue, "width": 3.1 }), [node + 16, load - 20].map(u => _jsx("circle", { "key": u, "cx": u, "cy": y, "r": 3.9, "fill": paper, "stroke": blue, "strokeWidth": 2.1 })), [y, b].map(h => _jsx(Junction, { "key": h, "x": node, "y": h })), _jsx(Junction, { "x": node, "y": 141 }), _jsx(Junction, { "x": l, "y": 141 }), _jsx(Tag, { "x": node, "y": 28, "size": 18, "color": navy, "strong": true, children: "A" }), _jsx(Tag, { "x": node, "y": 190, "size": 18, "color": navy, "strong": true, children: "B" }), _jsxs("g", { "opacity": a.open ? .55 : 1, children: [_jsx("g", { "transform": `translate(${load} 128) rotate(90)`, children: _jsx(Resistor, { "x": 0, "y": 0, "w": 65, "name": "rl", "label": `RL ${num(a.rl)} kΩ`, "setting": a.rl, "min": 1, "max": 10, "hide": !trying }) }), _jsx(Label, { "x": (node + load) / 2 - 3, "y": 113, "text": "RL", "size": 17, "width": 60, "tone": teal, "strong": true }), _jsx(Label, { "x": (node + load) / 2 - 3, "y": 137, "text": num(a.rl) + ' kΩ', "size": 16, "width": w * .2, "tone": navy })] }), !hide && !!a.i && _jsx(Arrow, { "x1": load, "y1": a.i > 0 ? 51 : 88, "x2": load, "y2": a.i > 0 ? 88 : 51, "color": teal, "width": 3 }), trying && _jsx(_Fragment, { children: [_jsx(Tap, { "x": (node + load) / 2 + 4, "y": 39, "w": w * .194, "h": 54, "control": "time", "value": a.open ? 6 : 4, "label": a.open ? (zh ? '接回 RL' : 'Reconnect RL') : (zh ? '断开 RL' : 'Open RL') }), _jsx(Tap, { "x": node - 5, "y": 25, "w": 38, "h": 44, "control": "time", "value": 5, "label": zh ? '看入电阻' : 'Look in' })] })] });
}
function Add({ a, w, zh }: {
    a: Port;
    w: number;
    zh: boolean;
}) {
    const mid = w / 2, f = (w - 38) / 24, X = (v: number) => mid + v * f;
    const first = a.phase !== 2, second = a.phase !== 1;
    const from = a.phase === 2 ? 0 : a.u1;
    return _jsxs("g", { ...spot('addition', zh ? '电压带符号相加' : 'Add signed contributions'), children: [_jsx(Guide, { "x": mid, "u": mid, "y": 26, "v": 61, "color": muted }), (!first || !second) && _jsx(Label, { "x": mid, "y": first ? 78 : 18, "size": 17, "width": w - 16, "tone": navy, "text": `P${first ? '₁' : '₂'} = ${num(a.power, 4)} mW` }), first && _jsx(_Fragment, { children: [_jsx(Label, { "x": mid, "y": 18, "size": 17, "width": w - 22, "strong": true, "text": `U₁ = ${num(a.u1, 4)} V`, "tone": blue }), _jsx(Arrow, { "x1": mid, "x2": X(a.u1), "y1": 33, "y2": 33, "width": 3.4, "color": blue })] }), second && _jsx(_Fragment, { children: [_jsx(Guide, { "x": X(from), "u": X(from), "y": 33, "v": 53, "color": warm }), _jsx(Arrow, { "x1": X(from), "x2": X(a.v), "y1": 53, "y2": 53, "width": 3.4, "color": warm }), _jsx(Label, { "x": mid, "y": 78, "size": 17, "width": w - 22, "strong": true, "text": `U₂ = ${num(a.u2, 4)} V`, "tone": warm })] })] });
}
function Replacement({ a, w, zh }: {
    a: Port;
    w: number;
    zh: boolean;
}) {
    const r = w - 30, l = 33, top = 28, b = 89;
    if (a.phase === 5)
        return _jsxs("g", { ...spot('rth', `Rth = ${num(a.rth, 4)} kΩ`), children: [_jsx(Label, { "x": w / 2, "y": 24, "width": w - 10, "size": 18, "strong": true, "tone": navy, "text": zh ? '从 A、B 看进去' : 'Looking into A and B' }), _jsx(Label, { "x": w / 2, "y": 53, "width": w - 10, "size": 18, "tone": teal, "text": `Rth = ${num(a.r1)} ∥ ${num(a.r2)} kΩ` }), _jsx(Label, { "x": w / 2, "y": 82, "width": w - 10, "size": 18, "tone": teal, "strong": true, "text": `Rth = ${num(a.rth, 4)} kΩ` })] });
    return _jsxs("g", { ...spot('equivalent', `Uth = ${num(a.uth, 4)} V · Rth = ${num(a.rth, 4)} kΩ`), children: [_jsx(Wire, { "d": `M${r} ${top}H${l}V${b}H${r}` }), _jsx("circle", { "cx": l, "cy": 58, "r": 16, "fill": paper, "stroke": navy, "strokeWidth": 2 }), _jsx(Wire, { "d": `M${l - 4} 52h8m-4 -4v8m-4 8h8`, "width": 1.8 }), _jsx(Label, { "x": w * .398, "y": 65, "width": w * .46, "text": `Uth ${num(a.uth, 4)} V`, "tone": navy, "size": 17 }), _jsx(Fixed, { "x": w * .445, "y": top, "w": w * .354, "word": `Rth ${num(a.rth, 4)} kΩ`, "tone": blue }), !a.open && _jsx(_Fragment, { children: [_jsx(Wire, { "d": `M${r} ${top}V${b}` }), _jsx("rect", { "x": r - 8, "y": 40, "width": 16, "height": 36, "stroke": teal, "strokeWidth": 2, "fill": paper }), _jsx(Tag, { "x": r - 29, "y": 64, "size": 16, "color": teal, children: "RL" })] }), [top, b].map((y, i) => _jsxs("g", { "key": i, children: [_jsx(Junction, { "x": r, "y": y }), _jsx(Tag, { "x": r + 16, "y": y + 5, "color": navy, "size": 16, "strong": true, children: i ? 'B' : 'A' })] }))] });
}
export function SourcePort(props: SceneProps) {
    const { p, t, zh, trying, compact } = props, { w, h } = layout(props), hide = waitingForMark(useMark()), a = port(p, hide ? 0 : t);
    const side = compact ? w : 349, left = compact ? 0 : side, rw = compact ? w : w - side;
    const word = `UAB = ${num(a.v, 4)} V`;
    return _jsxs("g", { children: [_jsx("g", { "transform": `translate(0 ${compact ? 0 : 47})`, children: _jsx(Original, { "a": a, "w": side, "hide": hide, "trying": !!trying, "zh": zh }) }), _jsx("g", { "transform": `translate(${left} ${compact ? 218 : 67})`, children: hide ? _jsx(Label, { "x": rw / 2, "y": 56, "width": rw - 20, "size": 18, "strong": true, "tone": navy, "text": zh ? '取 A 对 B 的电压，保留正负号' : 'Keep the sign of A relative to B' }) :
                    a.phase < 4 ? _jsx(Add, { "a": a, "w": rw, "zh": zh }) : _jsx(Replacement, { "a": a, "w": rw, "zh": zh }) }), _jsx(Label, { "x": left + rw / 2, "y": compact ? 337 : 203, "width": rw - 10, "size": 19, "strong": true, "tone": teal, "text": hide ? 'UAB = ? V' : word, "id": "output" }), _jsx(Scale, { "x": left + 25, "w": rw - 50, "y": h - (compact ? 37 : 72), "min": -12, "max": 12, "ticks": [-12, -6, 0, 6, 12], "value": a.v, "word": word })] });
}
