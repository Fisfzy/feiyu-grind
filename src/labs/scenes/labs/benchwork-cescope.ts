// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/benchwork-cescope.tsx.
import {scope,scopeMoments} from "../../../core/model/lecture/labs/benchwork-cescope.js";
import {clamp,type Params} from "../../../core/model/lecture/labs/lab-kit.js";
import {npnName} from "../../../core/model/lecture/labs/silicon-bjtload.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {num} from "./benchwork-paper.js";
import {ScopeGrid,TimeCursor,tracePoints} from "./benchwork-traces.js";
import {axes,Ground,Junction,type Layout,layout,navy,Prediction,Resistor,Wire} from "./devices-paper.js";
import {Arrow,blue,Drag,Guide,muted,paper,Pin,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Label} from "./step-paper.js";
type Point = ReturnType<typeof scope>;
function Amplifier({ a, hide, trying }: {
    a: Point;
    hide: boolean;
    trying: boolean;
}) {
    const flow = hide || !a.ic ? navy : teal, word = `RC  ${num(a.rc)} kΩ`;
    return _jsxs("g", { children: [_jsxs(Tag, { "x": 119, "y": 17, "size": 17, "strong": true, "color": navy, "id": "supply", "word": `VCC ${num(a.vcc)} V`, children: ["VCC  ", num(a.vcc), "V"] }), _jsx(Wire, { "d": "M115 25h24m-12 0v62L98 103M98 115l29 20v5", "tone": flow }), _jsx(Wire, { "d": "M98 89v40", "width": 5 }), _jsx(Arrow, { "x1": 105, "y1": 120, "x2": 126, "y2": 134, "width": 2.65, "color": flow }), _jsx(Wire, { "d": "M127 79h54", "tone": teal }), _jsx(Junction, { "x": 127, "y": 79 }), _jsx("circle", { "cx": 181, "cy": 79, "r": 4, "fill": paper, "stroke": teal, "strokeWidth": 2.4 }), _jsx(Tag, { "x": 162, "y": 102, "color": teal, "size": 17, "strong": true, children: "VCE" }), _jsx(Ground, { "x": 127, "y": 140 }), _jsx("g", { "transform": "translate(127 52) rotate(90)", children: _jsx(Resistor, { "x": 0, "y": 0, "w": 38, "name": "rc", "label": word, "min": .5, "max": 3, "setting": a.rc, "hide": !trying }) }), _jsx(Label, { "x": 56, "y": 57, "width": 100, "text": word, "size": 17, "tone": navy }), _jsxs(Tag, { "x": 51, "y": 149, "size": 17, "color": navy, "id": "beta", "word": `β = ${a.beta}`, children: ["\u03B2 = ", num(a.beta)] }), _jsx(Wire, { "d": "M15 109h83", "tone": blue }), _jsx(Arrow, { "x1": 26, "y1": 109, "x2": 75, "y2": 109, "width": 2.5, "color": blue }), _jsx(Tag, { "x": 50, "y": 98, "color": blue, "size": 17, "strong": true, children: "IB" }), !hide && a.ib > 0 && _jsx("circle", { "cy": 109, "cx": 20 + 60 * clamp(a.ib / a.knee), "r": 4.8, "fill": blue, "stroke": paper, "strokeWidth": 1.8 })] });
}
function LoadLine({ a, q, compact, zh, hide }: {
    a: Point;
    q: Point;
    compact: boolean;
    zh: boolean;
    hide: boolean;
}) {
    const l = compact ? 242 : 54, r = compact ? 375 : 219, u = compact ? 43 : 204, b = compact ? 128 : 278;
    const X = (v: number) => l + (r - l) * v / a.vcc, Y = (i: number) => b - (b - u) * i * a.rc / a.vcc;
    const limit = a.vcc / a.rc, x = X(a.vce), y = Y(a.ic), c = a.region === 'active' ? teal : warm;
    return _jsxs("g", { children: [_jsx(Label, { "x": (l + r) / 2 - 7, "y": u - 24, "text": hide ? 'IC (mA)' : `IC  ${num(a.ic)} mA`, "tone": navy, "width": r - l + 25, "size": 17, "strong": true, "id": "collector" }), _jsx(Wire, { "d": `M${l} ${u - 6}V${b}H${r + 4}`, "width": 1.6, "tone": muted }), _jsx(Tag, { "x": l - 6, "y": b + 5, "anchor": "end", "size": 16, "color": muted, children: "0" }), _jsx(Tag, { "x": r, "y": b + 22, "color": muted, "size": 16, children: num(a.vcc) }), _jsx(Tag, { "x": (l + r) / 2 - 10, "y": b + 22, "color": navy, "size": 16, children: "VCE (V)" }), !hide && _jsxs("g", { children: [_jsx(Label, { "x": l - 25, "y": u + 5, "text": num(limit, 2), "tone": muted, "width": 45, "size": 16 }), _jsx(Guide, { "x": l, "y": u, "u": r, "v": b, "color": navy, "dash": false, "width": 2.8 }), _jsx(Guide, { "x": l, "y": y, "u": x, "v": y, "color": c }), _jsx(Guide, { "x": x, "y": y, "u": x, "v": b, "color": c }), _jsx(Pin, { "x": X(q.vce), "y": Y(q.ic), "id": "biasQ", "word": `Q  ${num(q.vce)} V · ${num(q.ic)} mA`, "color": muted, "r": 9.5, "outline": true }), _jsx(Pin, { "x": x, "y": y, "id": "instant", "word": `${npnName(a.region, zh)} · ${num(a.vce)} V · ${num(a.ic)} mA`, "color": c, "r": 6.7 })] })] });
}
function Traces({ box, a, hide, trying, p, zh, peer }: {
    box: Layout;
    a: Point;
    hide: boolean;
    trying: boolean;
    p: Params;
    zh: boolean;
    peer: Params | undefined;
}) {
    const compact = box.w === 400, l = compact ? 45 : 298, r = box.w - 23, u = compact ? 213 : 58, b = compact ? 268 : 135;
    // 对比时用相同的电流和电压刻度，避免把较小的输入峰值重新铺满图高。
    const drive = Math.max(a.bias + a.amp, (peer?.bias ?? 0) + (peer?.amp ?? 0));
    const cap = Math.max(16, Math.ceil(drive / 8) * 8), rail = Math.max(a.vcc, peer?.vcc ?? 0);
    const top = axes({ ...box, left: l, right: r, top: u, bottom: b }, 0, 6, 0, cap);
    const out = axes({ ...box, left: l, right: r, top: compact ? 310 : 196, bottom: compact ? 368 : 273 }, 0, 6, 0, rail);
    const { X, Y } = top, x = X(a.ms * 6), col = a.region === 'active' ? teal : warm;
    const rows = tracePoints(192, 6, scopeMoments(p).map(m => m.t).concat(...[0, 1].map(i => {
        const v = i ? a.knee : 0;
        if (!a.amp || Math.abs(v - a.bias) >= a.amp)
            return [];
        const d = 3 * Math.asin((v - a.bias) / a.amp) / Math.PI;
        return [d < 0 ? 6 + d : d, 3 - d];
    }))).map(t => ({ x: X(t), ...scope(p, t) }));
    const input = `IB = ${num(a.ib)} µA`, output = `VCE = ${num(a.vce, 4)} V`;
    const zero = Y(a.bias), peak = Y(a.amp + a.bias);
    return _jsxs("g", { children: [_jsx(ScopeGrid, { "axis": top, "high": cap, "ticks": [0, 1.5, 3, 4.5, 6] }), _jsx(ScopeGrid, { "axis": out, "high": rail, "ticks": [0, 1.5, 3, 4.5, 6], "labels": ['0', '0.25', '0.5', '0.75', '1'] }), _jsx(Label, { "x": l + (r - l) * .24, "y": u - 20, "width": (r - l) * .53, "text": hide ? 'IB (µA)' : input, "size": 18, "strong": true, "tone": blue, "id": "in" }), _jsx(Label, { "x": r - (r - l) * .22, "y": u - 20, "width": (r - l) * .5, "text": `t = ${num(a.ms, 4)} ms`, "size": 17, "tone": navy, "id": "time" }), _jsx(Guide, { "x": l, "u": r, "y": zero, "v": zero, "color": blue, "width": 1.3 }), _jsx("polyline", { "points": rows.map(s => [s.x, Y(s.ib)].join(',')).join(' '), "fill": "none", "stroke": blue, "strokeWidth": 3, ...spot('waveIn', zh ? '基极驱动电流' : 'Base drive current') }), !hide && _jsxs("g", { children: [_jsx("polyline", { "points": rows.map(s => [s.x, out.Y(s.vce)].join(',')).join(' '), "fill": "none", "stroke": teal, "strokeWidth": 3.5, ...spot('waveOut', zh ? '集电极对地电压' : 'Collector voltage') }), (['off', 'sat'] as const).map(region => _jsx("path", { "key": region, "fill": "none", "stroke": warm, "strokeWidth": 4.2, "d": rows.map((s, i) => s.region === region ? `${rows[i - 1]?.region === region ? 'L' : 'M'}${s.x} ${out.Y(s.vce)}` : '').join(' ') }))] }), _jsx(TimeCursor, { "axis": top, "bottom": out.b, "x": x, "y": hide ? out.b : out.Y(a.vce), "trying": !hide && trying, "duration": 6 }), _jsx("rect", { "x": l - 8, "y": b + 6, "width": r - l + 14, "height": out.u - b - 12, "fill": paper, "rx": 5 }), _jsx(Label, { "x": l + (r - l) * .25, "y": (out.u + b) / 2 + 6, "width": (r - l) * .54, "size": 18, "strong": true, "tone": teal, "text": hide ? 'VCE = ? V' : output, "id": "output" }), _jsx(Label, { "x": r - (r - l) * .2, "y": (out.u + b) / 2 + 6, "width": (r - l) * .46, "size": 17, "strong": true, "tone": hide ? muted : col, "text": hide ? (zh ? '输入正峰' : 'Drive crest') : npnName(a.region, zh), "id": "region" }), !hide && _jsxs("g", { "pointerEvents": "none", children: [_jsx(Pin, { "x": x, "y": Y(a.ib), "id": "drive", "word": input, "color": blue, "r": 5.7 }), _jsx(Pin, { "x": x, "y": out.Y(a.vce), "id": "operating", "word": output, "color": col, "r": 6.7 })] }), trying && _jsx(_Fragment, { children: [[{ key: 'bias', x: l, y: zero, base: 0 }, { key: 'amp', x: X(1.5), y: peak, base: a.bias }].map(k => _jsxs("g", { "key": k.key, children: [_jsx("circle", { "cx": k.x, "cy": k.y, "r": 7.6, "stroke": blue, "fill": paper, "strokeWidth": 2.3 }), _jsx(Wire, { "d": `M${k.x - 3} ${k.y - 1}l3 -3 3 3m-6 2l3 3 3 -3`, "tone": blue, "width": 1.45 }), _jsx(Drag, { "cx": k.x, "cy": k.y, "r": 19, "control": k.key, "fixed": true, "value": (_, y) => (b - y) / top.dy - k.base })] }))] }), _jsx(Prediction, { "axis": out, "x": X(1.5), "value": a.vce })] });
}
export function CeScope(props: SceneProps) {
    const { p, t, zh, compact, trying } = props, box = layout(props), hide = waitingForMark(useMark()), a = scope(p, hide ? 1.5 : t), q = scope(p, 0);
    return _jsxs("g", { children: [_jsx("g", { "transform": compact ? 'translate(0 2)' : 'translate(28 5)', children: _jsx(Amplifier, { "a": a, "hide": hide, "trying": !!trying }) }), _jsx(LoadLine, { "a": a, "q": q, "compact": !!compact, "hide": hide, "zh": zh }), _jsx(Traces, { "box": box, "peer": props.counterpart, "a": a, "hide": hide, "trying": !!trying, "zh": zh, "p": p })] });
}
