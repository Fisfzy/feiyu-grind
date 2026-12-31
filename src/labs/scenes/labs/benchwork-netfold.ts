// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/benchwork-netfold.tsx.
import {fold,foldName} from "../../../core/model/lecture/labs/benchwork-netfold.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Fixed,num,Ohms,Scale,Supply} from "./benchwork-paper.js";
import {Junction,layout,navy,Wire} from "./devices-paper.js";
import {Arrow,muted,paper,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Label,Tap} from "./step-paper.js";
type Net = ReturnType<typeof fold>;
function Original({ a, w, zh, trying, hide }: {
    a: Net;
    w: number;
    zh: boolean;
    trying: boolean;
    hide: boolean;
}) {
    const source = 32, x = .4 * w, m = .677 * w, b = w - 23, top = 45, leg = 111, ret = 186;
    const hi = hide ? -1 : a.phase, same = hi === 3, low = hi === 1 || hi === 2 || same;
    // 题面给出开关状态。等学生答完，再标哪两个节点等电位、哪只电阻被短接。
    const bypass = a.short && !hide;
    const active = teal, upper = hi >= 2 ? active : navy, lower = low ? active : navy;
    const s = a.short ? (zh ? 'S 闭合' : 'S closed') : (zh ? 'S 断开' : 'S open');
    return _jsxs("g", { children: [_jsx(Wire, { "d": `M${source} ${top}V${ret}H${b}V${leg}` }), _jsx(Wire, { "d": `M${source} ${top}H${x}`, "tone": same ? active : navy, "width": same ? 3.5 : 2.4 }), _jsx(Wire, { "d": `M${x} ${top}H${b}V${leg}`, "width": hi >= 2 ? 3.5 : 2.4, "tone": upper }), _jsx(Wire, { "d": `M${x} ${top}V${leg}H${m}`, "width": low ? 3.5 : 2.4, "tone": lower }), _jsx(Wire, { "d": `M${m} ${leg}H${b}`, "tone": bypass ? muted : lower, "width": low && !a.short ? 3.5 : 2.4 }), _jsx(Supply, { "id": "volts", "x": source, "y": 111, "value": a.volts, "min": 1, "max": 18, "trying": trying }), _jsx(Label, { "x": 88, "y": 116, "width": 65, "size": 17, "text": num(a.volts) + ' V', "strong": true, "tone": navy }), _jsx(Ohms, { "id": "r1", "w": (x - source) * .58, "x": (x + source) / 2, "y": top, "word": `R₁ ${num(a.r1)} Ω`, "n": a.r1, "trying": trying, "tone": same ? active : navy }), _jsx(Ohms, { "id": "r2", "w": (b - x) * .43, "x": (x + b) / 2, "y": top, "word": `R₂ ${num(a.r2)} Ω`, "n": a.r2, "trying": trying, "tone": upper }), _jsx(Ohms, { "id": "r3", "w": (m - x) * .64, "x": (x + m) / 2, "y": leg, "word": `R₃ ${num(a.r3)} Ω`, "n": a.r3, "trying": trying, "tone": lower }), _jsx(Ohms, { "id": "r4", "w": (b - m) * .64, "x": (m + b) / 2, "y": leg, "word": `R₄ ${num(a.r4)} Ω`, "n": a.r4, "trying": trying, "tone": bypass ? muted : lower }), _jsxs("g", { ...spot('link', s), children: [_jsx(Wire, { "d": `M${m} ${leg}V135L${m + (a.short ? 0 : 20)} 166M${m} 166V${ret}`, "tone": warm, "width": 3.2 }), [135, 166].map(y => _jsx("circle", { "key": y, "cx": m, "cy": y, "r": 3.8, "stroke": warm, "strokeWidth": 2, "fill": paper })), _jsx(Label, { "x": m - 60, "y": 157, "width": 96, "text": s, "strong": true, "size": 17, "tone": warm }), trying && _jsx(Tap, { "x": m - 31, "y": 153, "w": 126, "h": 43, "control": "link", "at": "keep", "label": a.short ? (zh ? '断开 S' : 'Open S') : (zh ? '闭合 S' : 'Close S'), "value": a.short ? 0 : 1 })] }), [[source, top, 'A'], [x, top, 'X'], [b, leg, 'B'], [m, leg, 'M']].map(([cx, cy, n]) => {
                const dot = Number(cx), h = Number(cy), node = String(n);
                const tone = bypass && (node === 'M' || node === 'B') ? warm : navy;
                return _jsxs("g", { "key": node, children: [_jsx(Junction, { "x": dot, "y": h, "tone": tone }), _jsx(Tag, { "x": node === 'B' ? dot + 13 : dot, "y": h - 13, "size": 17, "strong": true, "color": tone, children: node })] });
            }), _jsx(Junction, { "x": m, "y": ret, "tone": bypass ? warm : navy }), bypass && _jsx(Wire, { "d": `M${m} ${ret}H${b}V${leg + 5}`, "width": 3.2, "tone": warm }), !hide && _jsx(_Fragment, { children: [_jsx(Arrow, { "x1": 132, "x2": 66, "y1": ret, "y2": ret, "color": teal, "width": 3.2 }), _jsx(Label, { "x": 92, "y": 172, "width": 139, "tone": teal, "size": 17, "strong": true, "text": `I = ${num(a.total, 4)} A`, "id": "current" })] })] });
}
function Reduction({ a, w, zh, hide }: {
    a: Net;
    w: number;
    zh: boolean;
    hide: boolean;
}) {
    const r = w - 22, l = 22, x = w * .4, mid = (x + r) / 2;
    const n = a.phase, bypass = a.short, leg = num(a.leg) + ' Ω', par = num(a.parallel) + ' Ω';
    const text = hide ? (zh ? '电源看到多大电阻？' : 'What does the source see?') : n === 0 ? (bypass ? 'M = B   ·   U₄ = 0 V' : (zh ? 'M 处不分流，X 处分流' : 'X branches. M joins two parts.')) :
        n === 1 ? (bypass ? `R₃ = ${leg}   ·   I₄ = 0 A` : `R₃ + R₄ = ${leg}`) :
            n === 2 ? `${num(a.r2)} ∥ ${num(a.leg)} = ${par}` : `R₁ + RXB = ${num(a.r1)} Ω + ${num(a.parallel)} Ω`;
    return _jsxs("g", { children: [hide ? _jsxs("g", { children: [_jsx(Wire, { "d": `M${l} 54H${r}` }), _jsx(Fixed, { "x": w / 2, "y": 54, "w": 92, "word": "R = ?", "tone": muted })] }) : n < 2 ? _jsxs("g", { children: [_jsx(Wire, { "d": `M${l} 54H${x}V33H${r - 15}V80H${x}V54M${r - 15} 54H${r}` }), _jsx(Junction, { "x": x, "y": 54 }), _jsx(Tag, { "x": x - 8, "y": 28, "size": 16, "strong": true, "color": navy, children: "X" }), _jsx(Junction, { "x": r - 15, "y": 54 }), _jsx(Fixed, { "x": (l + x) / 2, "y": 54, "w": (x - l) * .58, "word": "R\u2081" }), _jsx(Fixed, { "x": mid - 7, "y": 33, "w": (r - x) * .47, "word": "R\u2082" }), n === 0 && !bypass ? _jsx(_Fragment, { children: [[.24, .68].map((f, i) => _jsx(Fixed, { "key": i, "x": x + (r - x) * f, "y": 80, "w": (r - x) * .29, "word": i ? 'R₄' : 'R₃', "tone": teal }))] }) : _jsx(Fixed, { "x": mid - 7, "y": 80, "w": (r - x) * .49, "word": leg, "tone": teal })] }) : _jsxs("g", { children: [_jsx(Wire, { "d": `M${l} 54H${r}` }), n === 2 ? _jsx(_Fragment, { children: [_jsx(Fixed, { "x": w * .28, "y": 54, "w": w * .235, "word": num(a.r1) + ' Ω' }), _jsx(Fixed, { "x": w * .7, "y": 54, "w": w * .26, "word": par, "tone": teal })] }) : _jsx(Fixed, { "x": w / 2, "y": 54, "w": w * .36, "word": "RAB", "tone": teal })] }), [l, r].map((x, i) => _jsxs("g", { "key": x, children: [_jsx(Junction, { "x": x, "y": 54 }), _jsx(Tag, { "x": x, "y": 39, "size": 16, "color": navy, "strong": true, children: i ? 'B' : 'A' })] })), _jsx(Label, { "x": w / 2, "y": 113, "width": w - 8, "text": text, "strong": true, "size": 18, "tone": navy, "id": "equation" })] });
}
export function NetFold(props: SceneProps) {
    const { p, t, zh, compact, trying } = props, { w, h } = layout(props), hide = waitingForMark(useMark());
    const a = fold(p, t), side = compact ? w : 342, rw = compact ? w : w - side, left = compact ? 0 : side;
    const ans = `RAB = ${num(a.resistance, 4)} Ω`, ready = !hide && a.phase === 3;
    return _jsxs("g", { children: [_jsx("g", { "transform": `translate(0 ${compact ? 0 : 43})`, children: _jsx(Original, { "a": a, "w": side, "zh": zh, "trying": !!trying, "hide": hide }) }), _jsxs("g", { "transform": `translate(${left} ${compact ? 195 : 47})`, children: [_jsx(Reduction, { "a": a, "w": rw, "zh": zh, "hide": hide }), trying && _jsx(Tap, { "x": rw / 2, "y": 57, "w": rw - 16, "h": 99, "control": "time", "value": a.phase === 3 ? 0 : 2 * (a.phase + 1), "label": a.phase === 3 ? (zh ? '重新辨认节点' : 'Trace nodes again') : (zh ? '下一步化简' : 'Next reduction') })] }), _jsx(Label, { "x": left + rw / 2, "y": compact ? 338 : 209, "text": hide ? 'RAB = ? Ω' : ready ? ans : foldName(t, zh), "width": rw - 15, "size": 18, "tone": teal, "strong": true, "id": "output" }), _jsx(Scale, { "x": left + 24, "y": h - (compact ? 37 : 72), "w": rw - 48, "min": 0, "max": 20, "value": a.resistance, "ticks": [0, 5, 10, 15, 20], "word": ans, "ready": ready })] });
}
