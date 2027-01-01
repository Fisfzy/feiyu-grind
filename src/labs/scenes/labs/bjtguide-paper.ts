// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bjtguide-paper.tsx.
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Ground, Junction, navy, sky,Wire } from './devices-paper.js';
import { Arrow, blue, Drag, muted, paper, spot, Tag, teal, warm } from './paper.js';
import { Label } from './step-paper.js';
export function Port({ x, y, word, id, color = blue }: {
    x: number;
    y: number;
    word: string;
    id: string;
    color?: string;
}) {
    return _jsx("g", { ...spot(id, word), children: _jsx("circle", { cx: x, cy: y, r: 5, fill: paper, stroke: color, strokeWidth: 2.4 }) });
}
// 引脚坐标以 B 为原点。C 在 (+42,−38)，E 在 (+42,+38)，箭头始终从管内指向 E。
export function Npn({ x, y, left = false, word, id, base = blue, collector = teal, emitter = navy }: {
    x: number;
    y: number;
    left?: boolean;
    word: string;
    id: string;
    base?: string;
    collector?: string;
    emitter?: string;
}) {
    return _jsxs("g", { transform: `translate(${x} ${y}) scale(${left ? -1 : 1} 1)`, ...spot(id, word), children: [_jsx("circle", { cx: 20, cy: 0, r: 35, fill: sky, opacity: .35 }), _jsx(Wire, { d: "M0 -24V24", tone: base, width: 5 }), _jsx(Wire, { d: "M0 -10L42 -38", tone: collector, width: 2.8 }), _jsx(Wire, { d: "M0 10L42 38", tone: emitter, width: 2.8 }), _jsx(Arrow, { x1: 11, y1: 17.33, x2: 37.5, y2: 35, color: emitter, width: 3.7 })] });
}
type ResistorProps = {
    x: number;
    y: number;
    size?: number;
    word: string;
    id: string;
    tone?: string;
    hot?: boolean;
};
export function Resistor({ x, y, word, id, size = 42, tone = navy, hot = false }: ResistorProps) {
    return _jsxs("g", { ...spot(id, word), children: [hot && _jsx("rect", { x: x - 15, y: y - size / 2 - 5, width: 30, height: size + 10, fill: tone, opacity: .15, rx: 6 }), _jsx("rect", { x: x - 8.6, y: y - size / 2, width: 17.2, height: size, stroke: tone, fill: sky, strokeWidth: 2.35, rx: .8 })] });
}
export function Source({ x, y, word, id, tone = warm, dependent = false, small = false }: {
    x: number;
    y: number;
    word: string;
    id: string;
    tone?: string;
    dependent?: boolean;
    small?: boolean;
}) {
    const d = small ? 17 : 22;
    return _jsxs("g", { transform: `translate(${x} ${y})`, ...spot(id, word), children: [dependent ? _jsx("path", { d: "M0 -27L21 0 0 27 -21 0Z", fill: paper, strokeWidth: 2.5, stroke: tone }) :
                _jsx("circle", { r: d, stroke: tone, strokeWidth: 2.5, fill: paper }), _jsx(Arrow, { x1: 0, y1: -d * .61, x2: 0, y2: d * .62, color: tone, width: 2.7 })] });
}
export function Sweep({ x, y, left, right, label, end = 6 }: {
    x: number;
    y: number;
    left: number;
    right: number;
    label: string;
    end?: number;
}) {
    return _jsxs("g", { children: [_jsx(Wire, { d: `M${x - 10} ${y - 4}l-5 4 5 4m20 -8l5 4 -5 4`, width: 2.2, tone: blue }), _jsx(Drag, { cx: x, cy: y, r: 20, control: "time", fixed: true, label: label, value: px => {
                    const f = (px - left) / (right - left), tick = Math.round(4 * f) / 4;
                    return end * (Math.abs((f - tick) * (right - left)) < 2.5 ? tick : f);
                } })] });
}
export type PairInk = {
    left: string;
    right: string;
    arrow1: number;
    arrow2: number;
    hide?: boolean;
};
export function PairCircuit({ zh, ink, tail }: {
    zh: boolean;
    ink: PairInk;
    tail?: string;
}) {
    const { left, right, arrow1, arrow2, hide } = ink;
    return _jsxs("g", { children: [_jsx(Wire, { d: "M120 26H280M200 26V20" }), _jsx(Tag, { x: 200, y: 15, size: 17, color: navy, strong: true, children: "VCC" }), [true, false].map(first => {
                const x = first ? 120 : 280, b = first ? 78 : 322, pin = first ? 16 : 384, n = first ? '₁' : '₂';
                const color = first ? left : right, g = first ? 1 : -1, width = first ? arrow1 : arrow2;
                return _jsxs("g", { children: [_jsx(Wire, { d: `M${x} 26V82M${x} 158V166H200`, tone: color }), _jsx(Resistor, { x: x, y: 51, size: 32, id: 'load' + n, word: 'RC' + n, tone: color }), _jsx(Tag, { x: x - g * 38, y: 57, size: 16, color: navy, strong: true, children: "RC" }), _jsx(Wire, { d: `M${x} 79H${x - g * 91}`, tone: color }), _jsx(Junction, { x: x, y: 79, tone: color }), _jsx(Port, { x: x - g * 91, y: 79, word: `vC${n}`, id: 'collector' + n, color: color }), _jsxs(Tag, { x: x - g * 74, y: 69, size: 16, color: color, strong: true, children: ["vC", n] }), _jsx(Npn, { x: b, y: 120, left: !first, word: `Q${n} · NPN`, id: 'pair' + n, base: blue, collector: color, emitter: color }), _jsx(Wire, { d: `M${b} 120H${pin}`, tone: blue }), _jsx(Port, { x: pin, y: 120, word: `vB${n}`, id: 'base' + n }), _jsxs(Tag, { x: pin + g * 20, y: 108, size: 17, color: blue, strong: true, children: ["vB", n] }), _jsxs(Tag, { x: b, y: 157, size: 16.5, color: navy, strong: true, children: ["Q", n] }), !hide && _jsxs("g", { ...spot('flow' + n, (zh ? '集电极电流' : 'Collector current ') + n), children: [_jsx(Arrow, { x1: x + g * 23, y1: 56, x2: x + g * 23, y2: 94, width: width, color: color }), _jsxs(Tag, { x: x + g * 33, y: 114, size: 16, color: color, strong: true, children: ["IC", n] })] })] }, n);
            }), _jsx(Junction, { x: 200, y: 166 }), _jsx(Wire, { d: "M200 166V222m-12 0h24" }), _jsx(Source, { x: 200, y: 194, word: tail ?? (zh ? '恒定尾电流' : 'Fixed tail current'), id: "tail", tone: navy, small: true }), tail ? _jsx(Label, { x: 314, y: 200, size: 18, width: 164, strong: true, tone: navy, text: tail, id: "it" }) : _jsx(Tag, { x: 240, y: 200, size: 18, strong: true, color: navy, children: "IT" }), _jsx(Tag, { x: 200, y: 242, size: 16, color: navy, children: "−VEE" })] });
}
// 两种低频混合 π 接线共用节点。受控源的正参考箭头从 C 到 E。
export function Hybrid({ follower, zh, step = 3, hide = false, loadWord, piWord, onLoad }: {
    follower: boolean;
    zh: boolean;
    step?: number;
    hide?: boolean;
    loadWord?: string;
    piWord?: string;
    onLoad?: {
        key: string;
        value: number;
        span: number;
    };
}) {
    const load = follower ? 'RE' : 'RC', y = follower ? 142 : 50, e = follower ? 142 : 191, cy = follower ? 41 : 50;
    const ry = follower ? 177 : 119, dy = follower ? 91 : 119;
    const base = step >= 1 ? blue : navy, current = step >= 2 ? warm : navy, output = step >= 3 ? teal : navy;
    const letter = follower ? 'e' : 'o', axis = zh ? '交流地' : 'AC ground';
    return _jsxs("g", { children: [_jsx(Wire, { d: `M22 50H109V${e}H246V${cy}`, tone: navy }), _jsx(Wire, { d: "M22 50H109", tone: base }), _jsx(Wire, { d: `M246 ${y}H380M324 ${y}V${follower ? 212 : 191}`, tone: output }), _jsx(Port, { x: 22, y: 50, word: "vb", id: "base" }), _jsx(Tag, { x: 27, y: 33, size: 19, color: blue, strong: true, children: "vb" }), _jsx(Tag, { x: 109, y: 33, size: 18, color: navy, strong: true, children: "B" }), _jsx(Resistor, { x: 109, y: (50 + e) / 2, size: follower ? 37 : 48, id: "rpi", word: piWord ?? 'rπ', tone: base, hot: step === 1 }), _jsx(Tag, { x: 139, y: (50 + e) / 2 + 6, size: 19, color: base, strong: true, children: "rπ" }), _jsxs("g", { ...spot('pi', 'vπ = vb − ve'), children: [_jsx(Tag, { x: 59, y: 78, color: base, size: 19, strong: true, children: "+" }), _jsx(Tag, { x: 59, y: (50 + e) / 2 + 6, color: base, size: 21, strong: true, children: "vπ" }), _jsx(Tag, { x: 59, y: e - 12, color: base, size: 19, strong: true, children: "−" })] }), _jsx(Tag, { x: 246, y: follower ? 30 : 33, size: 18, color: navy, strong: true, children: "C" }), _jsx(Source, { x: 246, y: dy, dependent: true, id: "gm", word: "gm · vπ  (C → E)", tone: current }), _jsx(Label, { x: 188, y: dy - 10, size: 17, width: 73, text: "gm·vπ", tone: current, strong: true }), follower ? _jsxs("g", { children: [_jsx(Wire, { d: "M246 41H309V22" }), _jsx("g", { transform: "translate(309 22) rotate(180)", children: _jsx(Ground, { x: 0, y: 0 }) }), _jsx(Label, { x: 334, y: 62, width: 115, text: axis, tone: muted, size: 16 })] }) : _jsx(Wire, { d: "M246 191H324" }), _jsx(Junction, { x: 246, y: e }), _jsx(Tag, { x: 246, y: e + 23, size: 17, color: navy, strong: true, children: "E" }), _jsx(Junction, { x: 324, y: y, tone: output }), _jsx(Resistor, { x: 324, y: ry, id: "load", word: loadWord ?? load, tone: output, size: follower ? 33 : 48, hot: step === 3 }), _jsx(Tag, { x: 357, y: ry + 6, color: output, size: 18, strong: true, children: load }), _jsx(Port, { x: 380, y: y, word: 'v' + letter, id: "outNode", color: output }), _jsxs(Tag, { x: 374, y: y - 13, color: output, size: 19, strong: true, children: ["v", letter] }), follower ? _jsx(Ground, { x: 324, y: 212 }) : _jsxs("g", { children: [_jsx(Ground, { x: 184, y: 191 }), _jsx(Junction, { x: 184, y: 191 }), _jsx(Label, { x: 165, y: 235, width: 276, text: `VCC → ${axis}`, tone: muted, size: 16 })] }), step >= 3 && !hide && _jsx(Arrow, { x1: 290, x2: 290, y1: follower ? 153 : 145, y2: follower ? 198 : 94, width: 3.1, color: teal }), onLoad && _jsxs(_Fragment, { children: [_jsx(Wire, { d: `M318 ${ry - 8}l6 -6 6 6m-12 16l6 6 6 -6`, tone: blue, width: 1.8 }), _jsx(Drag, { cx: 324, cy: ry, r: 22, control: onLoad.key, fixed: true, value: (_, py) => onLoad.value + (ry - py) * onLoad.span / 110 })] })] });
}
