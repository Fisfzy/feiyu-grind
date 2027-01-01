// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/biomol-paper.tsx.
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Dot, ochre, print, Txt } from './p18-ink.js';
import { blue, faint, Guide, ink, muted, paper, spot, teal, warm } from './paper.js';
import { Tap } from './step-paper.js';
export const violet = 'color-mix(in srgb, #994ae8 68%, var(--lab-print))';
export const coral = 'color-mix(in srgb, #ff6254 75%, var(--lab-ink))';
export const leaf = 'color-mix(in srgb, #bbd933 82%, var(--lab-paper))';
export const sky = 'var(--lab-sky)';
/** 网点只在有实体的部分印一层，曲线、刻度和标签始终用实色。 */
export function Dots({ id, color = print, size = 4 }: {
    id: string;
    color?: string;
    size?: number;
}) {
    return _jsx("defs", { children: _jsx("pattern", { id: id, width: size, height: size, patternUnits: "userSpaceOnUse", patternTransform: "rotate(31)", children: _jsx("circle", { cx: size / 2, cy: size / 2, r: size * .204, fill: color, opacity: .68 }) }) });
}
export function Proton({ x, y, sign = 1, r = 8 }: {
    x: number;
    y: number;
    sign?: number;
    r?: number;
}) {
    const c = sign > 0 ? coral : blue;
    return _jsxs("g", { transform: `translate(${x} ${y})`, children: [_jsx("circle", { r: r, fill: paper, stroke: c, strokeWidth: 1.75 }), _jsx("path", { d: `M${-r * .56} 0H${r * .56}` + (sign > 0 ? `M0 ${-r * .56}V${r * .56}` : ''), stroke: c, strokeWidth: 1.8, strokeLinecap: "round" })] });
}
export function ActionWord({ x, y, w, control, value, label, active, second, c = blue, size = 16 }: {
    x: number;
    y: number;
    w: number;
    control: string;
    value: number;
    label: string;
    active?: boolean;
    second?: {
        key: string;
        value: number;
    };
    c?: string;
    size?: number;
}) {
    return _jsxs("g", { children: [_jsx("path", { d: `M${x - w * .36} ${y + 6}q${w * .36} 1 ${w * .72} 0`, stroke: c, strokeWidth: active ? 2.75 : 1.35, strokeDasharray: active ? undefined : '1 4', strokeLinecap: "round", fill: "none" }), _jsx(Txt, { x: x, y: y, w: w - 5, text: label, c: active ? print : c, bold: !!active, size: size }), _jsx(Tap, { x: x, y: y - 4, w: w - 1, h: 37, label: label, control: control, value: value, ...(second ? { second } : {}), at: "end" })] });
}
export function axes(x: number, y: number, w: number, h: number, xMax: number, yMax: number, yMin = 0) {
    const unit = -h / (yMax - yMin), zero = y + h - yMin * unit;
    const X = (u: number) => x + w * u / xMax, Y = (v: number) => zero + unit * v;
    return { x, y, w, h, bottom: y + h, right: x + w, xMax, yMax, yMin, unit, zero, X, Y, unX: (u: number) => (u - x) * xMax / w };
}
export type Axes = ReturnType<typeof axes>;
type Tick = (v: number) => string;
export function Grid({ g, xt, yt, xf = String, yf = String, yWidth = 40, xWidth = 42 }: {
    g: Axes;
    xt: number[];
    yt: number[];
    xf?: Tick;
    yf?: Tick;
    yWidth?: number;
    xWidth?: number;
}) {
    const { x, y, bottom, right, X, Y } = g;
    return _jsxs("g", { children: [yt.map(v => _jsxs("g", { children: [_jsx(Guide, { x: x, y: Y(v), u: right, v: Y(v), color: v === 0 ? muted : faint, dash: v !== 0, width: v === 0 ? 1.65 : 1.3 }), _jsx(Txt, { x: x - 8, y: Y(v) + 5, text: yf(v), w: yWidth, size: 15.5, align: "end", c: v === 0 ? ink : muted })] }, v)), _jsx("path", { d: `M${x} ${y}V${bottom}H${right}`, stroke: muted, strokeWidth: 1.3, fill: "none" }), xt.map(v => _jsxs("g", { children: [_jsx("path", { d: `M${X(v)} ${bottom}v5`, stroke: muted, strokeWidth: 1.45 }), _jsx(Txt, { x: X(v), y: bottom + 21, text: xf(v), w: xWidth, size: 15, c: muted })] }, v))] });
}
export function Cursor({ g, input, value, c = ochre, id = 'point', label }: {
    g: Axes;
    input: number;
    value: number;
    c?: string;
    id?: string;
    label: string;
}) {
    const x = g.X(input), y = g.Y(value);
    return _jsxs("g", { ...spot(id, label), children: [_jsx(Guide, { x: x, u: x, y: g.bottom, v: y, color: c, dash: true, width: 1.7 }), _jsx(Guide, { x: g.x, u: x, y: y, v: y, color: c, dash: true, width: 1.45 }), _jsx(Dot, { x: x, y: y, c: c, r: 6.9 }), _jsx("circle", { cx: x - 1.5, cy: y - 1.7, r: 1.45, fill: paper, opacity: .95 })] });
}
export function Key({ x, y, w, text, c = teal, dashed = false }: {
    x: number;
    y: number;
    w: number;
    text: string;
    c?: string;
    dashed?: boolean;
}) {
    return _jsxs(_Fragment, { children: [_jsx("path", { d: `M${x} ${y - 5}h22`, stroke: c, strokeWidth: 3, strokeDasharray: dashed ? '5 4' : undefined, strokeLinecap: "round" }), _jsx(Txt, { x: x + 29, y: y, text: text, align: "start", w: w - 29, c: c, bold: true, size: 15.5 })] });
}
export const ionColor = (z: number) => z > 0 ? warm : z < 0 ? blue : teal;
