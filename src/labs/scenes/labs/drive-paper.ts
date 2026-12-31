// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/drive-paper.tsx.
/* eslint-disable @typescript-eslint/restrict-template-expressions -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {cosD,sinD} from "../../../core/model/lecture/labs/drive-angles.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,print} from "./p18-ink.js";
import {blue,paper,PlaceOnAxis,teal,useMark,warm} from "./paper.js";
/** 切面一律从轴端正看。数学角从右起逆时针，SVG 纵轴向下。 */
export const polar = (r: number, a: number): [
    number,
    number
] => [r * cosD(a), -r * sinD(a)];
export const shift = (r: number, a: number) => `translate(${polar(r, a)})`;
const bend = (r: number, a: number, b: number) => `A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b < a ? 1 : 0} ${polar(r, b)}`;
export const arc = (r: number, a: number, b: number) => `M${polar(r, a)} ${bend(r, a, b)}`;
export const band = (inner: number, outer: number, a: number, b: number) => `${arc(outer, a, b)} L${polar(inner, b)} ${bend(inner, b, a)}Z`;
export function Shaft({ angle = 0, r = 10 }: {
    angle?: number;
    r?: number;
}) {
    return _jsxs("g", { "transform": `rotate(${-angle}) scale(${r / 10})`, children: [_jsx("circle", { "r": 10, "fill": paper, "stroke": print, "strokeWidth": 1.8 }), _jsx("circle", { "r": 7.5, "fill": print, "fillOpacity": .17, "stroke": print, "strokeWidth": .7 }), _jsx("path", { "d": "M-5 1A5 5 0 0 1 0 -5", "fill": "none", "stroke": paper, "strokeWidth": 2.8 }), _jsx("path", { "d": "M5 -1.6H10V1.6H5Z", "fill": print })] });
}
// 标记与揭晓共用曲线的纵坐标系，横向落点由目标时刻固定。
export function VerticalGuess({ x, y, h, zero, unit, value, reach = 26 }: {
    x: number;
    y: number;
    h: number;
    zero: number;
    unit: number;
    value: number;
    reach?: number;
}) {
    const mark = useMark();
    if (!mark)
        return null;
    const at = (v: number) => zero + unit * v;
    return _jsx(_Fragment, { children: [_jsx("path", { "d": `M${x} ${y}v${h}`, "stroke": blue, "strokeWidth": 2, "strokeDasharray": "5 4" }), mark.value !== undefined && _jsxs("g", { "data-mark": "", "transform": `translate(${x} ${at(mark.value)})`, children: [_jsx("path", { "d": "M-16 0H16", "stroke": warm, "strokeWidth": 2.2 }), _jsx(Dot, { "x": 0, "y": 0, "r": 8, "c": warm, "open": true })] }), mark.phase === 'done' && _jsx("g", { "data-answer": "", children: _jsx(Dot, { "x": x, "y": at(value), "r": 5.5, "c": teal }) }), _jsx(PlaceOnAxis, { "x": x - reach, "y": y - 9, "width": 2 * reach, "height": h + 18, "zero": zero, "unit": unit, "vertical": true })] });
}
export function HorizontalGuess({ x, y, w, zero, unit, value }: {
    x: number;
    y: number;
    w: number;
    zero: number;
    unit: number;
    value: number;
}) {
    const mark = useMark();
    if (!mark)
        return null;
    const at = (v: number) => zero + unit * v;
    return _jsx(_Fragment, { children: [mark.value !== undefined && _jsxs("g", { "data-mark": "", "transform": `translate(${at(mark.value)} ${y})`, children: [_jsx("path", { "d": "M0 -12V12", "stroke": warm, "strokeWidth": 2.2 }), _jsx(Dot, { "x": 0, "y": 0, "r": 8, "c": warm, "open": true })] }), mark.phase === 'done' && _jsx("g", { "data-answer": "", children: _jsx(Dot, { "x": at(value), "y": y, "r": 5.5, "c": teal }) }), _jsx(PlaceOnAxis, { "x": x - 10, "y": y - 22, "width": w + 20, "height": 44, "zero": zero, "unit": unit })] });
}

/* eslint-enable @typescript-eslint/restrict-template-expressions -- End of generated scene lint override. */