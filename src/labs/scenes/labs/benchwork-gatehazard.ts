// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/benchwork-gatehazard.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {hazard} from "../../../core/model/lecture/labs/benchwork-gatehazard.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {type Level,Timing} from "./benchwork-digital.js";
import {num,Scale} from "./benchwork-paper.js";
import {Junction,layout,navy,sky,Wire} from "./devices-paper.js";
import {blue,Drag,muted,paper,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Label,Tap} from "./step-paper.js";
type State = ReturnType<typeof hazard>;
function Network({ a, zh, trying, hide }: {
    a: State;
    zh: boolean;
    trying: boolean;
    hide: boolean;
}) {
    const tone = (v: number) => hide ? navy : v ? blue : muted;
    const arrow = a.rise ? '0→1' : '1→0';
    return _jsxs("g", { children: [_jsx(Wire, { "d": "M42 75H59V49H143M59 75V99H78", "tone": tone(a.a) }), _jsx(Junction, { "x": 59, "y": 75, "tone": tone(a.a) }), _jsx(Label, { "x": 26, "y": 68, "width": 40, "size": 19, "strong": true, "tone": blue, "text": "A" }), _jsx("circle", { "cx": 39, "cy": 75, "r": 4, "fill": tone(a.a) }), _jsx(Label, { "x": 26, "y": 98, "width": 51, "size": 17, "strong": true, "tone": blue, "text": arrow, "id": "edge" }), trying && _jsx(Tap, { "x": 27, "y": 78, "w": 51, "h": 58, "control": "rise", "at": "keep", "value": 1 - a.rise, "label": zh ? '换 A 的方向' : 'Reverse A' }), _jsxs("g", { ...spot('inverter', zh ? '反相器的延迟计入 N 路' : 'Inverter delay is included in N'), children: [_jsx("path", { "d": "M78 86L102 99 78 112Z", "fill": sky, "stroke": navy, "strokeWidth": 2.1 }), _jsx("circle", { "cx": 106, "cy": 99, "r": 4.2, "fill": paper, "stroke": navy, "strokeWidth": 2.1 }), _jsx(Wire, { "d": "M111 99H143" }), _jsx(Tag, { "x": 103, "y": 83, "size": 16, "color": navy, children: "A\u2032" })] }), _jsx(Tag, { "x": 99, "y": 32, "size": 16, "color": navy, children: "B=1" }), _jsx(Tag, { "x": 99, "y": 126, "size": 16, "color": navy, children: "C=1" }), _jsx(Wire, { "d": "M120 27H143M120 121H143" }), [true, false].map(first => {
                const y = first ? 38 : 110, dt = first ? a.dp : a.dn, c = tone(first ? a.ab : a.nc), key = first ? 'dp' : 'dn';
                const desc = `${first ? 'P' : 'N'}  ${num(dt, 3)} ns`, x = 194 + 62 * (dt - .5) / 3.5;
                return _jsxs("g", { "key": key, ...spot(key, desc), children: [_jsx("path", { "d": `M143 ${y - 22}h19a22 22 0 0 1 0 44h-19Z`, "stroke": navy, "strokeWidth": 2.3, "fill": sky }), _jsx(Tag, { "x": 161, "y": y + 6, "size": 17, "color": navy, "strong": true, children: "&amp;" }), _jsx(Wire, { "d": `M184 ${y}H268V${first ? 61 : 85}H308`, "tone": c, "width": 2.8 }), _jsx(Label, { "x": 226, "y": y - 14, "width": 94, "size": 17, "strong": true, "text": desc, "tone": c }), trying && _jsxs("g", { children: [_jsx("circle", { "cx": x, "cy": y, "r": 6.5, "fill": paper, "stroke": blue, "strokeWidth": 2.5 }), _jsx(Drag, { "control": key, "cx": x, "cy": y, "r": 20, "fixed": true, "value": px => .5 + (px - 194) * 3.5 / 62 })] })] });
            }), _jsxs("g", { ...spot('guard', a.guard ? (zh ? 'BC 已接入' : 'BC connected') : (zh ? 'BC 未接入' : 'BC disconnected')), children: [_jsx(Label, { "x": 88, "y": 157, "width": 148, "size": 17, "strong": true, "text": a.guard ? (zh ? 'BC  接通' : 'BC  connected') : (zh ? 'BC  断开' : 'BC  open'), "tone": a.guard ? teal : muted }), _jsx(Wire, { "d": `M157 151H188L224 ${a.guard ? 151 : 135}`, "tone": a.guard ? teal : muted, "width": 2.6 }), a.guard ? _jsx(Wire, { "d": "M224 151H286V99H303", "tone": teal, "width": 2.6 }) : _jsx("path", { "d": "M224 151H286V99H295", "fill": "none", "stroke": muted, "strokeWidth": 1.6, "strokeDasharray": "4 5" }), [188, 224].map(x => _jsx("circle", { "key": x, "cx": x, "cy": 151, "r": 4, "stroke": a.guard ? teal : muted, "strokeWidth": 2, "fill": paper })), trying && _jsx(Tap, { "x": 143, "y": 152, "w": 220, "h": 33, "control": "guard", "at": "keep", "value": 1 - a.guard, "label": zh ? '接入或断开 BC' : 'Toggle BC' })] }), _jsx("path", { "d": "M294 47Q317 77 294 107Q340 107 354 77Q340 47 294 47Z", "fill": sky, "stroke": navy, "strokeWidth": 2.3 }), _jsx(Tag, { "x": 325, "y": 83, "color": navy, "size": 16, "strong": true, children: "\u22651" }), _jsx(Label, { "x": 327, "y": 27, "width": 108, "size": 17, "tone": navy, "text": `OR  ${num(a.load)} ns`, "id": "delay" }), _jsx(Wire, { "d": "M354 77H381", "tone": hide ? navy : a.out ? teal : warm, "width": 3.2 }), _jsx(Tag, { "x": 375, "y": 65, "size": 18, "strong": true, "color": navy, children: "F" })] });
}
export function GateHazard(props: SceneProps) {
    const { p, t, zh, compact, trying } = props, hide = waitingForMark(useMark()), a = hazard(p, hide ? 0 : t), { w } = layout(props);
    const word = `${zh ? '低脉宽' : 'Low pulse'}  ${hide ? '?' : num(a.width, 4)} ns`;
    const band: [
        number,
        number
    ] = a.up > a.fall ? [a.fall, a.up] : [0, 0];
    const rows: Level[] = [
        { name: 'A', initial: 1 - a.rise, edges: [1], color: navy },
        { name: 'P', initial: 1 - a.rise, edges: [a.tp], color: blue, hidden: hide, shade: band },
        { name: 'N', initial: a.rise, edges: [a.tn], color: blue, hidden: hide, shade: band },
        { name: 'F', initial: 1, edges: a.width ? [a.lo, a.hi] : [], color: !hide && a.width ? warm : teal, hidden: hide, shade: a.width ? [a.lo, a.hi] : [0, 0] },
    ];
    return _jsxs("g", { children: [_jsx("g", { "transform": compact ? 'translate(6 0)' : 'translate(0 47) scale(.94)', children: _jsx(Network, { "a": a, "hide": hide, "zh": zh, "trying": !!trying }) }), _jsx(Timing, { "rows": rows, "l": compact ? 55 : 407, "r": w - 22, "u": compact ? 178 : 43, "b": compact ? 281 : 204, "end": 8, "t": a.now, "ticks": [0, 2, 4, 6, 8], "trying": !!trying, "hide": hide, "links": !hide && a.width ? [[a.fall, a.lo], [a.up, a.hi]] : [] }), _jsx(Label, { "x": compact ? 115 : 179, "y": compact ? 332 : 245, "text": word, "id": "output", "tone": teal, "width": compact ? 213 : 270, "size": 19, "strong": true }), _jsx(Label, { "x": compact ? 305 : 512, "y": compact ? 332 : 259, "width": compact ? 162 : 209, "size": 17, "strong": true, "tone": navy, "id": "now", "text": hide ? (zh ? '时间 (ns)' : 'Time (ns)') : `t = ${num(a.now, 4)} ns` }), _jsx(Scale, { "x": compact ? 30 : 32, "w": compact ? 340 : 294, "y": compact ? 362 : 274, "min": 0, "max": 4, "ticks": [0, 1, 2, 3, 4], "value": a.width, "word": word })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */