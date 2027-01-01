// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/sysarch-sheet.tsx.
import { digits } from '../../../core/model/lecture/physics/controls.js';
import { jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { navy } from './c01-ink.js';
import { Txt } from './p18-ink.js';
import { blue, ink, muted, paper,PlaceOnAxis, seq, spot, useMark, waitingForMark, warm } from './paper.js';
// 隐藏的不只是终点数字。预猜时用原始状态重画，连时间尺、后续分支与圈问文字也不提前揭晓。
export function useSheet(compact: boolean | undefined, t: number) {
    const mark = useMark(), hide = waitingForMark(mark);
    return { w: compact ? 400 : 640, h: compact ? 400 : 320, mark, hide, time: hide ? 0 : t };
}
// 预测在图上完成。数轴边界只依赖题设，整数刻度才画小格。作答后保留原标记。
export function GuessRail({ w, h, answer, left = 32, right = 32, keepLabel = false }: {
    w: number;
    h: number;
    answer: number;
    left?: number;
    right?: number;
    keepLabel?: boolean;
}) {
    const mark = useMark();
    if (!mark || mark.choice)
        return null;
    const { min, max, step, unit } = mark.axis, width = w - left - right, dx = width / (max - min), X = (n: number) => left + dx * (n - min), y = h - 32;
    const count = Math.round((max - min) / step), whole = step === 1 && count <= 72;
    const major = whole ? [1, 2, 3, 4, 5, 10].find(k => k * 8 >= count) ?? 10 : 1, divisions = whole ? count : 4;
    const full = waitingForMark(mark);
    return _jsxs("g", { children: [(full || keepLabel) && _jsx(Txt, { x: w / 2, y: y - 25, w: w - 20, text: mark.label + (unit ? ' / ' + unit : ''), c: navy, size: 18, bold: true }), _jsx("path", { d: `M${left} ${y}h${width}`, stroke: navy, strokeWidth: 2 }), seq(divisions + 1).map(i => {
                const n = min + i * (max - min) / divisions, on = i === 0 || i === divisions || i % major === 0 && divisions - i >= major * .66;
                const px = X(n);
                return _jsxs("g", { children: [_jsx("path", { d: `M${px} ${y}v${on ? 7 : 3}`, stroke: on ? ink : muted, strokeWidth: 1.45 }), on && _jsx(Txt, { x: px, y: y + 25, w: Math.min(60, width * major / divisions - 2), text: digits(n, 6), c: muted, size: 16 })] }, i);
            }), mark.value !== undefined && _jsxs("g", { "data-mark": "", ...spot('guess', mark.describe(mark.value)), children: [_jsx("path", { d: `M${X(mark.value)} ${y - 15}v23`, stroke: warm, strokeWidth: 2.5, strokeDasharray: "4 3" }), _jsx("path", { d: `M${X(mark.value)} ${y - 8}l-7 -10h14Z`, fill: warm })] }), mark.phase === 'done' && _jsx("circle", { "data-answer": "", cx: X(answer), cy: y, r: 6.4, fill: blue, stroke: paper, strokeWidth: 1.8, ...spot('answer', mark.label + ' ' + answer + (unit ? ' ' + unit : '')) }), full && _jsx(PlaceOnAxis, { x: left - 18, y: y - 22, width: width + 36, height: 52, zero: X(0), unit: dx })] });
}
