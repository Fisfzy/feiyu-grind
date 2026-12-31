// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/benchwork-ripplecount.tsx.
import {counter} from "../../../core/model/lecture/labs/benchwork-ripplecount.js";
import {bit} from "../../../core/model/lecture/labs/digital.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {type Level,Timing} from "./benchwork-digital.js";
import {num,Scale} from "./benchwork-paper.js";
import {Junction,navy,sky,Wire} from "./devices-paper.js";
import {Arrow,blue,Drag,faint,Guide,muted,paper,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Label,Tap} from "./step-paper.js";
type State = ReturnType<typeof counter>;
const names = ['Q₀', 'Q₁', 'Q₂'];
function CounterRig({ a, trying, zh, hide }: {
    a: State;
    trying: boolean;
    zh: boolean;
    hide: boolean;
}) {
    const mode = a.sync ? (zh ? '同步' : 'Synchronous') : (zh ? '异步' : 'Ripple'), clk = hide ? navy : a.now >= 1 ? blue : muted;
    const x = (i: number) => 51 + i * 114;
    return _jsxs("g", { children: [_jsx(Label, { "x": 27, "y": 25, "width": 50, "text": zh ? '初值' : 'Start', "size": 16, "tone": navy }), [2, 1, 0].map((i, j) => {
                const n = bit(a.seed, i), cx = 71 + 34 * j;
                return _jsxs("g", { "key": i, ...spot('seed' + i, `${names[i]} (0 ns) = ${n}`), children: [_jsx("rect", { "x": cx - 14, "y": 5, "width": 28, "height": 29, "rx": 6, "fill": n ? sky : paper, "stroke": blue, "strokeWidth": 1.65 }), _jsx(Tag, { "x": cx, "y": 26, "size": 18, "color": navy, "strong": true, children: n }), trying && _jsx(Tap, { "x": cx, "y": 20, "w": 33, "h": 37, "label": `${names[i]} (0 ns) → ${1 - n}`, "control": "seed", "value": a.seed ^ (1 << i), "at": "keep" })] });
            }), _jsx(Label, { "x": 224, "y": 26, "width": 119, "size": 17, "strong": true, "text": mode, "tone": blue, "id": "mode" }), _jsx(Label, { "x": 335, "y": 26, "width": 98, "size": 17, "strong": true, "text": `Δ ${num(a.delay)} ns`, "tone": navy, "id": "delay" }), trying && _jsx(_Fragment, { children: [_jsx(Guide, { "x": 176, "u": 272, "y": 34, "v": 34, "dash": false, "color": blue, "width": 1.7 }), _jsx(Guide, { "x": 295, "u": 375, "y": 34, "v": 34, "dash": false, "color": blue, "width": 1.7 }), _jsx(Tap, { "x": 224, "y": 20, "w": 120, "h": 38, "control": "sync", "value": 1 - a.sync, "at": "keep", "label": a.sync ? (zh ? '改成异步' : 'Use ripple clocks') : (zh ? '改成同步' : 'Use one clock') }), _jsx(Drag, { "control": "delay", "cx": 335, "cy": 20, "r": 19, "fixed": true, "value": px => a.delay + (px - 335) / 91 })] }), _jsx(Tag, { "x": 24, "y": 90, "color": clk, "size": 16, "strong": true, children: "CLK" }), _jsx(Wire, { "d": "M9 109H51", "tone": clk }), !!a.sync && _jsxs("g", { children: [_jsx(Wire, { "d": "M28 109V149H260V109H279M146 149V109H165", "tone": clk }), _jsx(Junction, { "x": 28, "y": 109, "tone": clk }), _jsx(Junction, { "x": 146, "y": 149, "tone": clk })] }), names.map((name, i) => {
                const l = x(i), n = bit(a.code, i), active = !hide && a.moving(i), neg = i > 0 && !a.sync;
                const c = hide ? navy : active ? warm : n ? teal : muted;
                const logic = a.sync ? ['T=1', 'T=Q₀', 'T=Q₁Q₀'][i]! : 'T=1';
                const word = `${name} = ${hide ? '?' : n}`, light = active ? warm : navy;
                return _jsxs("g", { "key": name, children: [_jsx(Label, { "x": l + 38, "y": 57, "size": 16.5, "strong": true, "width": 99, "text": logic, "tone": navy, "id": 'toggle' + i }), _jsx(Wire, { "d": `M${l + 38} 62v9`, "width": 2 }), _jsxs("g", { ...spot('q' + i, word), children: [_jsx("rect", { "x": l, "y": 71, "width": 76, "height": 62, "rx": 6, "fill": sky, "stroke": light, "strokeWidth": active ? 3 : 2.1 }), _jsx(Tag, { "x": l + 42, "y": 91, "size": 16, "strong": true, "color": navy, children: name }), _jsx(Tag, { "x": l + 42, "y": 118, "size": 23, "strong": true, "color": c, children: hide ? '?' : n }), _jsx(Wire, { "d": `M${l} 102l11 7 -11 7`, "width": 2.2, "tone": light }), neg && _jsx("circle", { "cx": l - 5, "cy": 109, "r": 4.6, "stroke": light, "strokeWidth": 2.2, "fill": paper }), active && _jsx(_Fragment, { children: [_jsx(Guide, { "x": l + 10, "u": l + 66, "y": 125, "v": 125, "color": faint, "dash": false, "width": 3 }), _jsx(Guide, { "x": l + 10, "u": l + 10 + 56 * (a.now - a.from(i)) / a.delay, "y": 125, "v": 125, "color": warm, "dash": false, "width": 3 })] })] }), i < 2 && !a.sync ? _jsx(Arrow, { "x1": l + 76, "y1": 109, "x2": x(i + 1) - 10, "y2": 109, "color": a.moving(i + 1) && !hide ? warm : hide ? navy : n ? teal : muted, "width": 2.7 }) : _jsxs("g", { children: [_jsx(Wire, { "d": `M${l + 76} 91h14`, "tone": c }), _jsx("circle", { "cx": l + 90, "cy": 91, "r": 3.1, "fill": c })] })] });
            }), trying && _jsx(Tap, { "x": 27, "y": 105, "w": 45, "h": 65, "control": "time", "value": a.now < 1 ? 1 : a.changes.find(v => v > a.now) ?? 0, "label": zh ? '下一个翻转事件' : 'Next toggle' })] });
}
export function RippleCount(props: SceneProps) {
    const { p, t, zh, trying, compact } = props, hide = waitingForMark(useMark()), a = counter(p, hide ? 0 : t);
    const word = hide ? 'Q₂Q₁Q₀ = ?' : `Q₂Q₁Q₀  ${a.word}₂ = ${a.code}`;
    const rows: Level[] = [{ name: 'CLK', initial: 0, edges: [1], color: navy },
        ...names.map((name, i): Level => {
            const at = a.changes[i];
            return { name, initial: bit(a.seed, i), edges: at ? [at] : [], color: a.moving(i) && !hide ? warm : teal, hidden: hide, shade: at ? [a.from(i), at] : [0, 0] };
        })];
    return _jsxs("g", { children: [_jsx("g", { "transform": compact ? 'translate(5 1)' : 'translate(0 44) scale(.94)', children: _jsx(CounterRig, { "a": a, "trying": !!trying, "zh": zh, "hide": hide }) }), _jsx(Timing, { "rows": rows, "l": compact ? 77 : 425, "r": compact ? 377 : 617, "u": compact ? 169 : 38, "b": compact ? 285 : 202, "end": 6, "t": a.now, "ticks": [0, 1, 2, 3, 4, 5, 6], "trying": !!trying, "hide": hide }), _jsx(Label, { "x": compact ? 115 : 179, "y": compact ? 333 : 245, "width": compact ? 216 : 295, "size": 19, "strong": true, "tone": hide || !a.transient ? teal : warm, "id": "output", "text": word }), _jsx(Label, { "x": compact ? 302 : 516, "y": compact ? 333 : 254, "width": compact ? 169 : 212, "size": 17, "strong": true, "tone": navy, "id": "clock", "text": hide ? (zh ? '时间 (ns)' : 'Time (ns)') : `t = ${num(a.now, 4)} ns` }), _jsx(Scale, { "x": compact ? 29 : 31, "y": compact ? 362 : 276, "w": compact ? 342 : 300, "min": 0, "max": 7, "ticks": [0, 1, 2, 3, 4, 5, 6, 7], "value": a.code, "word": word })] });
}
