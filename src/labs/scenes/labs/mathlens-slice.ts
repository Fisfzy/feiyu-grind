// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/mathlens-slice.tsx.
import { sliceAt } from '../../../core/model/lecture/labs/mathlens-slice.js';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Knob, measure, mixInk, plum, points, Prediction, Screen, SumLine, val } from './mathlens-ink.js';
import { Hatch, ochre, print, Txt } from './p18-ink.js';
import { blue, Drag, Guide, muted, type SceneProps,seq, spot, teal, useMark, waitingForMark } from './paper.js';
import { space } from './plot-paper.js';
const percent = (n: number) => measure(100 * n, 4) + '%';
const topDensity = (a: number, b: number) => Math.max(1 / a, 2 / (a + b));
export function JointSlice({ p, t, zh, uid, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), waiting = waitingForMark(mark);
    const s = sliceAt(p, waiting ? 0 : t), { a, b, l, r, c, line, density, height } = s, edge = p.edge!;
    // 中途与 A/B 对比都用共同的密度尺，同一块总面积 1 不应跟着条带宽度缩放。
    const max = Math.max(topDensity(a, edge), counterpart ? topDensity(counterpart.anchor!, counterpart.edge!) : 0);
    const top = 72, bottom = h - 144, y0 = bottom - top, Y = (v: number) => bottom - y0 * v;
    const left = 31, end = w * .473, start = w * .56, right = w - 33, k = end - left;
    const X = (v: number) => left + k * v, G = (v: number) => start + (right - start) * v / max;
    const lineY = Y(c), base = mixInk(print, 16), edgeX = X(b);
    const bounds = line ? 'X = ' + val(a) : val(l) === val(r) ? 'Δx = ' + val(s.width) : `${val(l)} ≤ X ≤ ${val(r)}`;
    const peak = measure(height);
    const peakText = line ? `max f(y|a)=2/${val(s.marginal)}${peak.startsWith('≈') ? '' : '='}${peak.replace('≈ ', '≈')}` :
        (zh ? '密度峰值 ' : 'Peak density ') + peak;
    // 两边用相同的 y 截断。左边横截线长为 r−max(y,l)，右边除以带内总面积。
    const band = (limit: number) => points([
        [X(l), bottom], [X(r), bottom], [X(r), Y(Math.min(limit, r))],
        [X(Math.max(l, Math.min(limit, r))), Y(Math.min(limit, r))], [X(l), Y(Math.min(limit, l))],
    ]);
    const graph = (limit: number) => points([
        [start, bottom], [G(height), bottom], [G(height), Y(Math.min(l, limit))],
        [G(density(Math.min(r, limit))), Y(Math.min(r, limit))], [start, Y(Math.min(r, limit))],
    ]);
    const kind = zh ? '条件概率' : 'Conditional';
    return _jsxs("g", { "data-mathlens": "jointslice", children: [_jsx(Screen, { id: uid + '-band' }), _jsx(Hatch, { id: uid + '-inside', c: ochre, step: 7, tilt: 35 }), _jsx(Txt, { x: w * .25, y: 22, w: w * .46, c: blue, size: 19, text: bounds, bold: true, id: "range" }), _jsx(Txt, { x: w * .75, y: 22, w: w * .46, c: ochre, size: 19, text: 'Y ≤ ' + val(c), bold: true, id: "cut" }), _jsx(Txt, { x: w * .25, y: 47, w: w * .46, c: print, size: 17, bold: true, id: "support", text: line && !waiting ? 'P(X = a) = 0' : (zh ? '三角形内密度 2' : 'Joint density 2') }), _jsx(Txt, { x: w * .75, y: 47, w: w * .46, c: print, size: 17, bold: true, id: "peak", text: waiting ? (zh ? '条件密度' : 'Conditional density') : peakText }), seq(5).map(i => _jsx("path", { d: `M${left} ${Y(i / 4)}H${end}M${start} ${Y(i / 4)}H${right}`, fill: "none", stroke: base, strokeDasharray: "3 5", strokeWidth: 1.5 }, i)), _jsx("path", { d: `M${left} ${bottom}L${end} ${top}V${bottom}Z`, stroke: print, strokeWidth: 1.8, fill: mixInk(blue, 6), ...spot('support-area', zh ? '联合密度的三角形区域' : 'Triangular support') }), !line && _jsxs(_Fragment, { children: [_jsx("polygon", { points: band(1), fill: `url(#${uid}-band)`, stroke: blue, strokeWidth: 1.8, ...spot('band', zh ? '带内的全部概率' : 'Whole conditioning band') }), !waiting && c > 0 && _jsx("polygon", { points: band(c), fill: `url(#${uid}-inside)`, stroke: ochre, strokeWidth: 1.6, ...spot('joint', zh ? '带内且低于或等于门槛' : 'In the band at or below the cutoff') })] }), _jsx("path", { d: `M${X(a)} ${bottom}V${top}`, stroke: blue, strokeDasharray: "4 4", strokeWidth: 1.8 }), !line && _jsx("path", { d: `M${edgeX} ${top}V${bottom}`, stroke: plum, strokeDasharray: "3 4", strokeWidth: 2 }), line && _jsxs(_Fragment, { children: [_jsx("path", { d: `M${X(a)} ${bottom}V${Y(a)}`, stroke: blue, strokeWidth: 6, ...spot('slice', zh ? '给定 X 后的截线' : 'Slice for the given X', 'line') }), !waiting && c > 0 && _jsx("path", { d: `M${X(a)} ${bottom}V${Y(s.span)}`, stroke: ochre, strokeWidth: 5, ...spot('slice-part', zh ? '门槛以内的截线' : 'Included length', 'line') }), _jsx("circle", { cx: X(a), cy: Y(a), r: 4, fill: blue })] }), !waiting && _jsxs(_Fragment, { children: [_jsx("polygon", { points: graph(1), fill: `url(#${uid}-band)`, stroke: blue, strokeWidth: 2.2, ...spot('density', zh ? '面积为 1 的条件密度' : 'Conditional density with unit area') }), c > 0 && _jsx("polygon", { points: graph(c), fill: `url(#${uid}-inside)`, stroke: ochre, strokeWidth: 1.8, ...spot('probability', zh ? '条件概率对应的面积' : 'Area for the conditional probability') })] }), [left, start].map((x, i) => {
                const width = (i ? right : end) - x;
                return _jsxs("g", { children: [_jsx("path", { d: `M${x} ${top - 6}V${bottom}h${width + 7}`, stroke: print, fill: "none", strokeWidth: 1.8 }), _jsx("path", { d: `M${x} ${top - 9}l-4 8h8Z M${x + width + 8} ${bottom}l-8 -4v8Z`, fill: print }), !i && _jsxs(_Fragment, { children: [_jsx(Txt, { x: x - 17, y: top + 5, w: 22, size: 16, c: muted, text: "1" }), _jsx(Txt, { x: x - 17, y: Y(.5) + 6, w: 22, size: 17, c: print, text: "Y", bold: true })] }), _jsx(Txt, { x: x, y: bottom + 28, w: 28, size: 16, c: muted, text: "0" }), _jsx(Txt, { x: x + width * .415, y: bottom + 28, w: width * .62, c: print, size: 17, bold: true, text: i ? (zh ? '条件密度' : 'Density') : 'X' }), _jsx(Txt, { x: x + width, y: bottom + 28, w: 62, size: 16, c: muted, text: i ? (waiting ? '' : val(max)) : '1' })] }, i);
            }), _jsx(Guide, { x: left, y: lineY, u: right + 9, v: lineY, color: ochre, width: 1.8 }), !waiting && c > 0 && c <= r && _jsxs(_Fragment, { children: [_jsx("path", { d: `M${X(Math.max(l, c))} ${lineY}H${X(r)}M${start} ${lineY}H${G(density(c))}`, fill: "none", stroke: ochre, strokeWidth: 4 }), _jsx("circle", { cx: G(density(c)), cy: lineY, r: 4, fill: ochre })] }), _jsx(Knob, { x: X(a), y: bottom }), _jsx(Knob, { x: right + 11, y: lineY, c: teal, diamond: true }), edge !== a && _jsx(Knob, { x: edgeX, y: top, c: plum }), !waiting && _jsxs(_Fragment, { children: [_jsx(Drag, { cx: X(a), cy: bottom, r: 23, control: "anchor", value: x => (x - left) / k }), _jsx(Drag, { cx: right + 11, cy: lineY, r: 23, control: "cut", value: (_, y) => (bottom - y) / y0 }), edge !== a && _jsx(Drag, { cx: edgeX, cy: top, r: 22, control: "time", value: x => 6 * (edge - (x - left) / k) / (edge - a), label: zh ? '收窄或展开竖带' : 'Shrink or widen the band' })] }), mark ? _jsx(Prediction, { w: w, h: h, answer: 100 * s.prob }) : _jsx(SumLine, { w: w, h: h, sign: "÷", items: [
                    { label: line ? (zh ? '门槛内长度' : 'Length below') : (zh ? '联合概率' : 'Joint mass'), text: line ? val(s.span) : percent(s.joint), color: ochre, id: 'part' },
                    { label: line ? (zh ? '截线全长' : 'Full length') : (zh ? '整带概率' : 'Band mass'), text: line ? val(a) : percent(s.mass), color: blue, id: 'whole' },
                    { label: kind, text: percent(s.prob), color: print, id: 'conditional' },
                ] })] });
}
