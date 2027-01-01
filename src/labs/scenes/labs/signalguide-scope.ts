// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/signalguide-scope.tsx.
import { guideTime } from '../../../core/model/lecture/labs/signalguide-guide.js';
import { type halfCycle,sine } from '../../../core/model/lecture/labs/signalguide-half.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { tracePoints } from './benchwork-traces.js';
import { axes, type Layout,navy, Prediction } from './devices-paper.js';
import { Txt } from './p18-ink.js';
import { blue, Drag, faint, Guide, muted, Pin, spot, teal, useMark, waitingForMark, warm } from './paper.js';
import { Grip, val, volts } from './signalguide-circuit.js';
import { Tap } from './step-paper.js';
type Kind = 'half' | 'bridge' | 'inverting' | 'non-inverting';
type Cycle = ReturnType<typeof halfCycle>;
type ScopeProps = {
    box: Layout;
    zh: boolean;
    compact: boolean;
    kind: Kind;
    at: number;
    fit?: Cycle;
    rail?: number;
    canDrag: boolean;
};
const ideal = (kind: Kind, u: number) => kind === 'bridge' ? Math.abs(u) : kind === 'half' ? Math.max(0, u) : kind === 'inverting' ? -u : u;
const halfName = (zh: boolean, positive: boolean) => zh ? positive ? '正半周' : '负半周' : positive ? 'Positive' : 'Negative';
/** Both traces use the same x coordinate and, in the quantitative lab, the
 * same volts per drawing unit. Each true threshold crossing is a path vertex.
 * A guide contains only shape and phase. It never reports an assumed gain. */
export function Scope({ box, zh, compact, kind, at, fit: b, rail = 1, canDrag }: ScopeProps) {
    const m = useMark(), hide = waitingForMark(m);
    const rectifier = kind === 'half' || kind === 'bridge';
    const left = compact ? (rectifier ? 89 : 168) : 404, right = compact ? 378 : 617;
    const y1 = compact ? (rectifier ? 261 : 257) : (rectifier ? 94 : 96), y2 = compact ? (rectifier ? 342 : 318) : (rectifier ? 226 : 199);
    const amp = compact ? (rectifier ? 32 : 25) : (rectifier ? 50 : 40);
    const axis = axes({ ...box, left, right, top: y2 - amp, bottom: y2 }, 0, 6, 0, rail);
    const { X, Y } = axis, Yi = (v: number) => Y(v) + y1 - y2;
    const knots = [0, 1.5, 3, 4.5, 6, ...(b ? [b.on, b.off] : [])];
    const point = (u: number) => {
        const p = b?.at(u), input = p?.vin ?? sine(u), out = p?.v ?? ideal(kind, input);
        return { input, out, x: X(u), a: Yi(input), b: Y(out) };
    };
    const line = tracePoints(156, 6, knots).map(point), now = point(at);
    const src = line.map(k => k.x + ',' + k.a).join(' '), dst = line.map(k => k.x + ',' + k.b).join(' ');
    const ix = compact ? (rectifier ? 41 : 141) : 360, wide = compact ? (rectifier ? 76 : 42) : 78;
    const bar = rectifier ? y2 : y2 + amp, low = bar + (compact ? 21 : 25);
    const floor = y1 - amp - 5, drop = b?.drop ?? 0;
    const moveLabel = now.x > right - 18 && Math.abs(now.a - Yi(drop)) < 16;
    const wt = compact ? 5 : 6;
    const begin = b?.on ?? 0, end = b?.off ?? (kind === 'half' ? 3 : 6);
    const title = zh ? '横拖游标，两条曲线同时读数' : 'Drag to read both signals together';
    const moment = (v: number) => b ? v : guideTime(v);
    const phase = (x: number) => {
        const p = axis.value(x), stick = knots.find(k => Math.abs(X(k) - x) < wt);
        return moment(stick ?? p);
    };
    return _jsxs("g", { "data-scope": kind, children: [!hide && rectifier && end > begin && _jsxs("g", { "data-interval": "", children: [_jsx("rect", { x: X(begin), y: floor, width: X(Math.min(end, 3)) - X(begin), height: bar - floor, fill: teal, fillOpacity: .075 }), kind === 'bridge' && _jsx("rect", { x: X(3), y: floor, width: X(6) - X(3), height: bar - floor, fill: warm, fillOpacity: .075 })] }), [0, 1.5, 3, 4.5, 6].map(t => _jsx(Guide, { x: X(t), y: floor, u: X(t), v: bar + 3, color: t === 3 ? muted : faint, dash: t !== 0 && t !== 6, width: t === 3 ? 1.3 : 1 }, t)), [y1, y2].map((y, j) => _jsxs("g", { children: [_jsx(Guide, { x: left - 2, u: right + 5, y: y, v: y, dash: false, width: 1.5 }), _jsx("path", { d: `M${right - 2} ${y - 4}l8 4-8 4Z`, fill: muted }), _jsx(Txt, { x: ix, y: y + (b ? -5 : 6), size: b ? 17 : 20, w: wide, bold: true, c: j ? teal : blue, text: b ? (j ? 'Vo' : 'Vin') : j ? 'uₒ' : 'uᵢ' }), b && _jsx(Txt, { x: ix, y: y + 16, size: 16, w: wide, bold: true, c: j ? teal : blue, id: j ? 'v' : 'vin', text: j && hide ? '? V' : volts(j ? now.out : now.input) })] }, y)), b && _jsxs(_Fragment, { children: [_jsx(Guide, { x: left, u: right, y: Yi(rail), v: Yi(rail), color: faint, width: 1 }), _jsx(Guide, { x: left, u: right, y: Y(rail), v: Y(rail), color: faint, width: 1 }), !hide && drop <= rail && _jsxs("g", { ...spot('drop', zh ? '导通门槛' : 'Forward threshold'), children: [_jsx("path", { d: `M${left} ${Yi(drop)}H${right}`, stroke: warm, strokeWidth: 1.8, strokeDasharray: "6 4" }), _jsx(Txt, { x: right + (moveLabel ? -26 : 11), y: Yi(drop) + (moveLabel ? -5 : 5), text: "γ", c: warm, w: 15, size: 16 })] })] }), _jsx("polyline", { points: src, fill: "none", stroke: blue, strokeWidth: 3.1, strokeLinejoin: "round", ...spot('wave-in', zh ? '输入波形' : 'Input waveform') }), !hide && _jsxs("g", { "data-answer": "", ...spot('wave-out', zh ? '输出波形' : 'Output waveform'), children: [_jsx("polygon", { points: `${left},${y2} ${dst} ${right},${y2}`, fill: teal, fillOpacity: .11 }), _jsx("polyline", { points: dst, fill: "none", stroke: teal, strokeWidth: 3.3, strokeLinejoin: "round" }), rectifier && [begin, end].map((v, i) => v > 0 && v < 3 && end > begin && _jsxs("g", { children: [_jsx("path", { d: `M${X(v)} ${Yi(drop)}V${y2}`, stroke: warm, strokeWidth: 1.2, strokeDasharray: "3 5" }), _jsx("circle", { cx: X(v), cy: Yi(drop), r: 3.3, fill: warm })] }, i))] }), _jsx("path", { d: `M${now.x} ${floor}V${bar + 5}`, fill: "none", stroke: navy, strokeWidth: 1.65, strokeDasharray: "5 3", "data-clock": "" }), _jsx(Pin, { x: now.x, y: now.a, r: 5.5, color: blue, id: "cursor-in", word: b ? volts(now.input) : 'uᵢ' }), !hide && _jsx(Pin, { x: now.x, y: now.b, r: 6, color: teal, id: "cursor-out", word: b ? volts(now.out) : 'uₒ' }), b ? [0, 3, 6].map((t, i) => _jsx(Txt, { x: X(t), y: low, w: i === 2 ? 76 : 88, size: 15, c: muted, align: i === 2 ? 'end' : i === 0 ? 'start' : 'middle', text: b.hz ? val(t * 1000 / (6 * b.hz)) + (i === 2 ? ' ms' : '') : ['0', 'π', '2π'][i]! }, t)) :
                [1.5, 4.5].map((t, i) => {
                    const word = halfName(zh, !i), on = i ? at > 3 : at < 3;
                    return _jsxs("g", { children: [_jsx(Txt, { x: X(t), y: low, w: (right - left) / 2 - 4, text: word, c: on ? blue : muted, bold: on, size: 16 }), on && _jsx("path", { d: `M${X(t) - 22} ${low + 6}h44`, stroke: blue, strokeWidth: 2 }), _jsx(Tap, { x: X(t), y: low - 5, label: word, w: (right - left) / 2 - 2, h: 30, control: "time", value: moment(t), at: "keep" })] }, t);
                }), canDrag && !m && _jsxs(_Fragment, { children: [_jsx(Grip, { x: now.x, y: now.a }), _jsx("g", { transform: `translate(0 ${(floor + bar) / 2}) scale(1 ${(bar - floor + 5) / 42})`, children: _jsx(Drag, { cx: now.x, cy: 0, r: 21, fixed: true, control: "time", value: phase, at: "keep", label: title }) })] }), b && m && _jsxs("g", { children: [_jsx(Txt, { x: left - 4, y: Y(rail) + 4, text: volts(rail), w: wide, c: muted, size: 14, align: "end" }), _jsx(Prediction, { axis: axis, x: X(1.5), value: b.peak })] })] });
}
