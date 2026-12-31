// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/devices-paper.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,Pin,PlaceOnAxis,type SceneProps,spot,Tag,useMark,warm} from "./paper.js";
import {Label} from "./step-paper.js";
export const navy = 'var(--lab-print)', sky = 'var(--lab-sky)';
export const voltage = (v: number) => fmt(v, 3) + ' V';
export function layout({ compact, pairHeight }: SceneProps) {
    const w = compact ? 400 : 640, h = pairHeight ?? (compact ? 400 : 320), cw = compact ? w : 326;
    return { w, h, cw, dy: compact ? 0 : 32, left: compact ? 49 : 379, right: w - 19,
        top: compact ? 229 : 64, bottom: h - (compact ? 65 : 81) };
}
export type Layout = ReturnType<typeof layout>;
export function axes(box: Layout, x0: number, x1: number, y0: number, y1: number) {
    const { left: l, right: r, top: u, bottom: b } = box;
    const dx = (r - l) / (x1 - x0), dy = (b - u) / (y1 - y0);
    return { l, r, u, b, dx, dy, X: (v: number) => l + (v - x0) * dx, Y: (v: number) => b - (v - y0) * dy,
        value: (x: number) => x0 + (x - l) / dx };
}
export type Plot = ReturnType<typeof axes>;
export function Axes({ axis, xTicks, yTicks, xTitle, yTitle, subtitle, tone = ink }: {
    axis: Plot;
    xTicks: number[];
    yTicks: number[];
    xTitle: string;
    yTitle: string;
    subtitle: string;
    tone?: string;
}) {
    const { X, Y, l, r, b, u } = axis;
    return _jsxs("g", { children: [_jsx(Tag, { "anchor": "start", "size": 16, "color": navy, "x": l - 39, "y": u - 17, children: yTitle }), _jsx(Label, { "x": (l + r + 55) / 2, "y": u - 17, "width": r - l - 55, "size": 17, "strong": true, "text": subtitle, "tone": tone, "id": "graphTitle" }), yTicks.map(k => _jsxs("g", { "key": k, children: [_jsx(Guide, { "x": l, "u": r, "y": Y(k), "v": Y(k), "dash": !!k, "color": k ? faint : muted, "width": k ? 1.4 : 1.65 }), _jsx(Tag, { "x": l - 8, "y": Y(k) + 5, "size": fmt(k).length > 4 ? 15 : 16, "color": muted, "anchor": "end", children: fmt(k) })] })), xTicks.map(k => _jsxs("g", { "key": k, children: [_jsx(Guide, { "x": X(k), "u": X(k), "y": u, "v": b, "width": k ? 1.2 : 1.65, "color": k ? faint : muted, "dash": !!k }), _jsx(Tag, { "x": X(k), "y": b + 21, "color": muted, "size": 16, children: fmt(k, 2) })] })), _jsx(Tag, { "x": (l + r) / 2, "y": b + 21, "color": navy, "size": 16, children: xTitle })] });
}
export function Prediction({ axis, x, value }: {
    axis: Plot;
    x: number;
    value: number;
}) {
    const m = useMark();
    if (!m)
        return null;
    const { l, r, u, b, Y, dy } = axis;
    return _jsxs("g", { children: [m.value !== undefined && _jsxs("g", { ...spot('guess', m.describe(m.value)), children: [_jsx(Guide, { "x": l, "u": r, "y": Y(m.value), "v": Y(m.value), "color": warm, "width": 2 }), _jsx("circle", { "cx": x, "cy": Y(m.value), "r": 11, "stroke": warm, "strokeWidth": 2.4, "strokeDasharray": "4 4", "fill": "none", "data-mark": "" })] }), m.phase === 'done' && _jsx("circle", { "cx": x, "cy": Y(value), "r": 6.2, "fill": blue, "stroke": paper, "strokeWidth": 2, "data-answer": "" }), _jsx(PlaceOnAxis, { "x": l - 9, "y": u - 10, "width": r - l + 18, "height": b - u + 20, "zero": Y(0), "unit": -dy, "vertical": true })] });
}
export function Wire({ d, tone = navy, width = 2.5 }: {
    d: string;
    tone?: string;
    width?: number;
}) {
    return _jsx("path", { "d": d, "stroke": tone, "strokeWidth": width, "strokeLinejoin": "round", "strokeLinecap": "round", "fill": "none" });
}
export function Ground({ x, y }: {
    x: number;
    y: number;
}) {
    return _jsx(Wire, { "d": `M${x} ${y}v7m-12 0h24m-19 5h14m-10 5h6`, "width": 2.2 });
}
export function Junction({ x, y, tone = navy }: {
    x: number;
    y: number;
    tone?: string;
}) {
    return _jsx("circle", { "cx": x, "cy": y, "r": 4.1, "fill": tone });
}
export function SourcePin({ x, y, keyName, word, value, span, hide }: {
    x: number;
    y: number;
    keyName: string;
    word: string;
    value: number;
    span: number;
    hide: boolean;
}) {
    return _jsxs("g", { children: [_jsx(Pin, { "x": x, "y": y, "r": 6.5, "id": "sourcePin", "word": word, "color": blue, "outline": hide }), !hide && _jsxs("g", { children: [_jsx(Wire, { "d": `M${x - 5} ${y - 13}l5 -5 5 5M${x - 5} ${y + 13}l5 5 5 -5`, "tone": blue, "width": 1.9 }), _jsx(Drag, { "cx": x, "cy": y, "r": 20, "control": keyName, "fixed": true, "at": "end", "value": (_, py) => value + (y - py) * span / 149 })] })] });
}
export function Resistor({ x, y, w, name, label, setting, min, max, hide }: {
    x: number;
    y: number;
    w: number;
    name: string;
    label: string;
    setting: number;
    min: number;
    max: number;
    hide: boolean;
}) {
    const slide = w - 18, x0 = x - slide / 2, cx = x0 + slide * (setting - min) / (max - min);
    return _jsxs("g", { ...spot(name, label), children: [_jsx("rect", { "x": x - w / 2, "y": y - 8.5, "width": w, "height": 17, "rx": 1.2, "fill": sky, "stroke": navy, "strokeWidth": 2.3 }), !hide && _jsxs("g", { children: [_jsx(Arrow, { "x1": cx + 9, "x2": cx - 9, "y1": y - 18, "y2": y + 18, "color": blue, "width": 2.1 }), _jsx(Drag, { "cx": cx, "cy": y, "r": 21, "control": name, "fixed": true, "at": "keep", "value": px => min + (px - x0) * (max - min) / slide })] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */