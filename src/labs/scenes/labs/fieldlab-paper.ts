// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/fieldlab-paper.tsx.
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {HorizontalGuess} from "./drive-paper.js";
import {Dot,print,Txt} from "./p18-ink.js";
import {blue,faint,ink,muted,paper,seq,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
export const value = (n: number, k = 5) => digits(n, k);
export const sign = (n: number, k = 5) => (n > 0 ? '+' : '') + value(n, k);
export const tone = (n: number) => n < 0 ? warm : n > 0 ? blue : ink;
export function Grain({ id, c = blue }: {
    id: string;
    c?: string;
}) {
    return _jsx("defs", { children: _jsx("pattern", { "id": id, "width": 5, "height": 5, "patternUnits": "userSpaceOnUse", "patternTransform": "rotate(26)", children: _jsx("circle", { "cx": 1, "cy": 1, "r": 1.04, "fill": c, "fillOpacity": .54 }) }) });
}
export function SplitDot({ x, y, r = 6 }: {
    x: number;
    y: number;
    r?: number;
}) {
    return _jsxs("g", { "transform": `translate(${x} ${y})`, children: [_jsx("circle", { "r": r, "strokeWidth": 2, "stroke": ink, "fill": paper }), _jsx("path", { "d": `M0 0V${-r}A${r} ${r} 0 0 1 ${r} 0ZM0 0V${r}A${r} ${r} 0 0 1 ${-r} 0Z`, "fill": ink })] });
}
// 用题面给定量定标，不按正确答案调整范围。图内指针与键盘、触控预测共用同一把尺。
export function Measure({ compact, range, reading, title, unit, id = 'measurement', color = teal, y, precision = 5, secondary }: {
    compact: boolean | undefined;
    range: {
        min: number;
        max: number;
    };
    reading: number;
    title: string;
    unit: string;
    id?: string;
    color?: string;
    y?: number;
    precision?: number;
    secondary?: {
        title: string;
        reading: number;
        id: string;
    };
}) {
    const mark = useMark(), waiting = waitingForMark(mark);
    const W = compact ? 400 : 640, Y = y ?? (compact ? 367 : 286), x = 34, w = W - 2 * x;
    const { min, max } = mark?.axis ?? range;
    const scale = w / (max - min), zero = x - min * scale, X = (n: number) => zero + n * scale;
    const now = X(reading), both = min < 0 && max > 0;
    const text = title + '  ' + (waiting ? '?' : (both ? sign(reading, precision) : value(reading, precision))) + (unit ? ' ' + unit : '');
    return _jsxs("g", { children: [_jsx(Txt, { "x": secondary ? W * .25 : W / 2, "y": Y - 21, "w": secondary ? W * .49 : W - 34, "text": text, "size": 18, "bold": true, "c": color, "id": id }), secondary && _jsx(Txt, { "x": W * .75, "y": Y - 21, "w": W * .49, "text": secondary.title + '  ' + (waiting ? '?' : sign(secondary.reading, precision)) + ' ' + unit, "c": blue, "id": secondary.id, "size": 18, "bold": true }), _jsx("path", { "d": `M${x} ${Y}h${w}`, "stroke": muted, "strokeWidth": 1.4 }), seq(21).map(i => {
                const u = x + i * w / 20, v = min + (max - min) * i / 20, major = i % 5 === 0;
                return _jsxs("g", { "key": i, children: [_jsx("path", { "d": `M${u} ${Y - (major ? 6 : 3)}v${major ? 12 : 6}`, "stroke": major ? ink : muted, "strokeWidth": major ? 1.6 : 1 }), major && _jsx(Txt, { "x": u, "y": Y + 24, "w": compact ? 66 : 104, "text": value(v, 4), "c": v ? muted : ink, "size": 15 })] });
            }), !waiting && _jsx(_Fragment, { children: [_jsx("path", { "d": `M${zero} ${Y}H${now}`, "stroke": color, "strokeWidth": 4.2, "strokeLinecap": "round" }), _jsx(Dot, { "x": now, "y": Y, "r": 6, "c": color }), secondary && _jsxs("g", { children: [_jsx("path", { "d": `M${zero} ${Y - 4}H${X(secondary.reading)}`, "stroke": blue, "strokeWidth": 2.6 }), _jsx("path", { "d": `M${X(secondary.reading)} ${Y - 1}l-6 -10h12Z`, "fill": blue, "stroke": paper, "strokeWidth": 1.1 })] })] }), _jsx(HorizontalGuess, { "x": x, "y": Y, "w": w, "unit": scale, "zero": zero, "value": reading })] });
}
export function Rail({ x, y, width, notches = 16 }: {
    x: number;
    y: number;
    width: number;
    notches?: number;
}) {
    return _jsxs("g", { children: [_jsx("path", { "d": `M${x} ${y}h${width}v7H${x}Z`, "fill": faint }), _jsx("path", { "d": `M${x} ${y}h${width}`, "stroke": print, "strokeWidth": 2.6 }), seq(notches).map(i => _jsx("path", { "key": i, "d": `M${x + 5 + i * width / notches} ${y + 1}l-5 6`, "stroke": muted, "strokeWidth": 1.25 }))] });
}
export function RingHandle({ x, y, id, label, c = blue, r = 8 }: {
    x: number;
    y: number;
    id: string;
    label: string;
    c?: string;
    r?: number;
}) {
    return _jsxs("g", { ...spot(id, label), children: [_jsx("circle", { "cx": x, "cy": y, "r": r, "fill": paper, "stroke": c, "strokeWidth": 2.6 }), _jsx("circle", { "cx": x, "cy": y, "r": r * .4, "fill": c })] });
}
