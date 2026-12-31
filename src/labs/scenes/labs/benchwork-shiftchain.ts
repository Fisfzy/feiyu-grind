// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/benchwork-shiftchain.tsx.
import {shifts} from "../../../core/model/lecture/labs/benchwork-shiftchain.js";
import {bit} from "../../../core/model/lecture/labs/digital.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {type Level,Timing} from "./benchwork-digital.js";
import {num,Scale} from "./benchwork-paper.js";
import {Junction,navy,sky,Wire} from "./devices-paper.js";
import {Arrow,blue,Drag,faint,Guide,muted,paper,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Label,Tap} from "./step-paper.js";
const names = ['Q₁', 'Q₂', 'Q₃'];
type State = ReturnType<typeof shifts>;
function Register({ a, zh, trying, hide }: {
    a: State;
    zh: boolean;
    trying: boolean;
    hide: boolean;
}) {
    const edge = a.events.flatMap(e => [e.edge, e.ready]).find(t => t > a.now) ?? 0;
    const clk = hide ? navy : a.busy ? warm : a.clock ? blue : muted;
    return _jsxs("g", { children: [_jsx(Label, { "x": 42, "y": 26, "width": 76, "size": 17, "strong": true, "text": zh ? '串入 →' : 'In →', "tone": navy }), a.stream.map((n, i) => {
                const x = 102 + 45 * i, lit = !hide && i === a.index;
                return _jsxs("g", { "key": i, ...spot('serial' + i, `D (${i + 1}) = ${n}`), children: [_jsx("rect", { "x": x - 18, "y": 5, "width": 36, "height": 31, "rx": 7, "fill": lit ? sky : paper, "stroke": lit ? blue : muted, "strokeWidth": lit ? 2.8 : 1.5 }), _jsx(Tag, { "x": x, "y": 27, "size": 20, "strong": true, "color": lit ? blue : navy, children: n }), trying && _jsx(Tap, { "x": x, "y": 21, "w": 41, "h": 38, "label": `${zh ? '串入第' : 'Serial bit '}${i + 1} → ${1 - n}`, "control": 's' + (i + 1), "at": "keep", "value": 1 - n })] });
            }), _jsx(Label, { "x": 301, "y": 26, "width": 158, "size": 18, "strong": true, "tone": navy, "text": `tCQ  ${num(a.delay)} ns`, "id": "delay" }), trying && _jsx(_Fragment, { children: [_jsx(Guide, { "x": 249, "y": 35, "u": 353, "v": 35, "color": blue, "dash": false, "width": 1.8 }), _jsx(Drag, { "control": "delay", "cx": 301, "cy": 21, "r": 19, "fixed": true, "value": x => a.delay + (x - 301) / 125 })] }), _jsx(Wire, { "d": "M54 144H321", "tone": clk, "width": 2.6 }), _jsx(Tag, { "x": 29, "y": 150, "size": 17, "strong": true, "color": clk, children: "CLK" }), names.map((name, i) => {
                const x = 34 + 119 * i, j = 2 - i, d = bit(a.d, j), q = bit(a.code, j), cx = x + 49;
                const c = hide ? navy : q ? teal : muted, label = `D = ${hide ? '?' : d}, ${name} = ${hide ? '?' : q}`;
                return _jsxs("g", { "key": name, children: [_jsx(Arrow, { "x1": x - 28, "x2": x - 2, "y1": 89, "y2": 89, "color": hide ? navy : d ? blue : muted, "width": 2.6 }), _jsxs("g", { ...spot('register' + i, label), children: [_jsx("rect", { "x": x, "y": 51, "width": 91, "height": 71, "rx": 6, "fill": sky, "stroke": a.busy && !hide ? warm : navy, "strokeWidth": 2.2 }), _jsx(Guide, { "x": x + 45, "y": 54, "u": x + 45, "v": 106, "color": faint, "dash": false, "width": 1.3 }), _jsx(Tag, { "x": x + 21, "y": 72, "size": 16, "strong": true, "color": blue, children: "D" }), _jsx(Tag, { "x": x + 68, "y": 72, "size": 16, "strong": true, "color": c, children: name }), _jsx(Tag, { "x": x + 21, "y": 98, "size": 22, "strong": true, "color": blue, children: hide ? '?' : d }), _jsx(Tag, { "x": x + 68, "y": 98, "size": 22, "strong": true, "color": c, children: hide ? '?' : q }), a.busy && !hide && _jsxs("g", { children: [_jsx(Guide, { "x": x + 21, "u": x + 68, "y": 105, "v": 105, "color": warm, "width": 1.7, "dash": false }), _jsx("circle", { "cx": x + 21 + 47 * a.phase, "cy": 105, "r": 4.4, "fill": warm, "stroke": paper, "strokeWidth": 1 })] })] }), _jsx(Wire, { "d": `M${cx - 8} 122l8 -9 8 9m-8 0v22`, "tone": clk, "width": 2.3 }), _jsx(Junction, { "x": cx, "y": 144, "tone": clk })] });
            }), _jsx(Wire, { "d": "M363 89H381", "tone": hide ? navy : a.code & 1 ? teal : muted }), trying && _jsx(Tap, { "control": "time", "value": edge, "x": 174, "y": 144, "w": 337, "h": 34, "label": zh ? '下一次采样或更新' : 'Next sample or update' })] });
}
export function ShiftChain(props: SceneProps) {
    const { p, t, zh, compact, trying } = props, hide = waitingForMark(useMark()), a = shifts(p, hide ? 0 : t);
    const word = hide ? 'Q₁Q₂Q₃ = ?' : `Q  ${a.word}₂ = ${a.code}`;
    const rows: Level[] = [
        { name: 'CLK', initial: 0, edges: [1, 2, 3, 4, 5, 6], color: navy },
        { name: 'In', initial: a.stream[0]!, edges: [2, 4].filter((_, i) => a.stream[i] !== a.stream[i + 1]), color: blue },
        ...names.map((name, i) => ({ name, initial: bit(a.seed, 2 - i), edges: a.flips[i]!, color: teal, hidden: hide })),
    ];
    const l = compact ? 77 : 425, r = compact ? 377 : 617, u = compact ? 166 : 38, b = compact ? 285 : 202;
    return _jsxs("g", { children: [_jsx("g", { "transform": compact ? 'translate(4 1)' : 'translate(1 52) scale(.94)', children: _jsx(Register, { "a": a, "zh": zh, "trying": !!trying, "hide": hide }) }), !hide && a.events.map(e => _jsx("rect", { "key": e.edge, "x": l + e.edge * (r - l) / 6, "y": u, "width": a.delay * (r - l) / 6, "height": b - u, "fill": warm, "opacity": e === a.edge && a.busy ? .22 : .09 })), _jsx(Timing, { "rows": rows, "l": l, "r": r, "u": u, "b": b, "end": 6, "t": a.now, "ticks": [0, 1, 2, 3, 4, 5, 6], "trying": !!trying, "hide": hide }), _jsx(Label, { "x": compact ? 115 : 179, "y": compact ? 333 : 245, "width": compact ? 213 : 275, "size": 19, "strong": true, "tone": teal, "id": "output", "text": word }), _jsx(Label, { "x": compact ? 302 : 516, "y": compact ? 333 : 254, "width": compact ? 177 : 215, "size": 17, "strong": true, "tone": a.busy ? warm : navy, "id": "clock", "text": hide ? (zh ? '时间 (ns)' : 'Time (ns)') : `t = ${num(a.now, 4)} ns` }), _jsx(Scale, { "x": compact ? 29 : 31, "y": compact ? 362 : 276, "w": compact ? 342 : 300, "min": 0, "max": 7, "ticks": [0, 1, 2, 3, 4, 5, 6, 7], "value": a.code, "word": word })] });
}
