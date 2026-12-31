// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/fieldlab-strip.tsx.
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {value} from "./fieldlab-paper.js";
import {Dot,Txt} from "./p18-ink.js";
import {Drag,faint,Guide,muted,seq,spot,teal} from "./paper.js";
export type StripLine = {
    name: string;
    color: string;
    values: number[];
    current: number;
    dash?: string;
    width?: number;
};
/** 保留已经走过的有符号曲线。最后一点由同一时刻的模型直接给出。 */
export function Strip({ x, right, top, bottom, max, t, duration, labels, lines, waiting, label, zh }: {
    x: number;
    right: number;
    top: number;
    bottom: number;
    max: number;
    t: number;
    duration: number;
    labels: [
        string,
        string,
        string
    ];
    lines: StripLine[];
    waiting: boolean;
    label: string;
    zh: boolean;
}) {
    const f = Math.min(1, t / duration), Y = (n: number) => (bottom + top - (bottom - top) * n / max) / 2;
    const X = (n: number) => x + n * (right - x), center = Y(0), short = right - x < 160;
    function path(l: StripLine) {
        const last = l.values.length - 1, n = Math.ceil(last * f);
        let d = '';
        for (let j = 0; j < n; j++)
            d += (j ? 'L' : 'M') + X(j / last) + ' ' + Y(l.values[j]!);
        return d + (n ? 'L' : 'M') + X(f) + ' ' + Y(l.current);
    }
    return _jsxs("g", { ...spot('progress-plot', label, 'line'), children: [[max, 0, -max].map(k => _jsxs("g", { "key": k, children: [_jsx(Guide, { "x": x, "y": Y(k), "u": right, "v": Y(k), "color": k ? faint : muted, "dash": !!k }), _jsx(Txt, { "x": x - 7, "y": Y(k) + 5, "w": short ? 36 : 51, "align": "end", "text": value(k, 3), "size": 15, "c": muted })] })), seq(3).map(i => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(i / 2), "y": top, "u": X(i / 2), "v": bottom, "color": faint, "dash": false }), _jsx(Txt, { "x": X(i / 2), "y": bottom + 18, "w": short ? 51 : 75, "text": labels[i]!, "size": 14, "c": muted })] })), !waiting && _jsx(_Fragment, { children: [lines.map(l => _jsx("path", { "key": l.name, "d": path(l), "fill": "none", "stroke": l.color, "strokeWidth": l.width ?? 2.6, "strokeDasharray": l.dash, "strokeLinecap": "round", "strokeLinejoin": "round", ...spot('plot-' + l.name, l.name, 'line') })), _jsx(Guide, { "x": X(f), "y": top - 4, "u": X(f), "v": bottom + 3, "color": muted, "width": 1.45 }), lines.map((l, i) => _jsx(Dot, { "x": X(f), "y": Y(l.current), "key": l.name, "c": l.color, "r": 3.7 + i * .35 })), _jsx("path", { "d": `M${X(f)} ${top + 6}l-5 -10h10Z`, "fill": teal }), _jsx(Drag, { "cx": X(f), "cy": center, "r": Math.min(30, (bottom - top) * .36), "control": "time", "value": u => (u - x) * duration / (right - x), "label": zh ? '沿图线拖动进度' : 'Drag through the curve' })] })] });
}
