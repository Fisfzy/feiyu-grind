// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/dynamicsys-paper.tsx.
import { fmt } from '../../../core/model/lecture/labs/lab-kit.js';
import { jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { blue, Drag, Guide, paper, PlaceOnAxis, spot, useMark, warm } from './paper.js';
// 只压缩画上的字，模型、预测及圈问均保留原量值。
export function num(v: number, places = 3) {
    const plain = fmt(v, places);
    const s = plain.length <= 6 ? plain : Math.abs(v) < .01 ? v.toExponential(0) : String(Number(v.toPrecision(3)));
    return s.replaceAll('-', '−');
}
export function TimeGrip({ x, y, read, label }: {
    x: number;
    y: number;
    read: (x: number) => number;
    label: string;
}) {
    return _jsxs("g", { children: [_jsx("circle", { cx: x, cy: y, r: 9, fill: paper, stroke: blue, strokeWidth: 2.2 }), _jsx("path", { d: `M${x - 1.5} ${y - 3}l-3 3 3 3m3 -6l3 3-3 3`, stroke: blue, strokeWidth: 1.9, fill: "none" }), _jsx(Drag, { cx: x, cy: y, r: 22, fixed: true, control: "time", label: label, value: (px: number) => read(px) })] });
}
type Axis = {
    left: number;
    right: number;
    top: number;
    bottom: number;
    x: number;
    Y: (n: number) => number;
    answer: number;
};
export function VerticalMark({ left, right, top, bottom, x, Y, answer }: Axis) {
    const mark = useMark();
    if (!mark)
        return null;
    return _jsxs("g", { children: [mark.value !== undefined && _jsxs("g", { ...spot('guess', mark.describe(mark.value)), children: [_jsx(Guide, { x: Math.max(left, x - 30), u: Math.min(right, x + 30), y: Y(mark.value), v: Y(mark.value), color: warm, width: 2.1 }), _jsx("circle", { cx: x, cy: Y(mark.value), r: 10.5, "data-mark": "", fill: "none", stroke: warm, strokeDasharray: "4 4", strokeWidth: 2.4 })] }), mark.phase === 'done' && _jsx("circle", { cx: x, cy: Y(answer), r: 6, fill: blue, stroke: paper, strokeWidth: 2, "data-answer": "" }), _jsx(PlaceOnAxis, { x: left - 11, y: top - 12, width: right - left + 22, height: bottom - top + 24, zero: Y(0), unit: Y(1) - Y(0), vertical: true })] });
}
