// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/signalguide-inv.tsx.
import { ampState, inverter, invScale, needsUpper, sweep } from '../../../core/model/lecture/labs/signalguide-inv.js';
import { niceTop } from '../../../core/model/lecture/physics/controls.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { axes, layout, navy, type Plot,Prediction, Wire } from './devices-paper.js';
import { Txt } from './p18-ink.js';
import { blue, Drag, faint, Guide, muted, paper, Pin, type SceneProps,spot, teal, useMark, waitingForMark, warm } from './paper.js';
import { AmpCircuit, Grip, val, volts } from './signalguide-circuit.js';
type Amp = ReturnType<typeof inverter>;
const signed = (n: number) => (n > 0 ? '+' : '') + val(n);
function extents({ p, rulers, reference, counterpart }: SceneProps, a: Amp, other?: Amp) {
    const scale = rulers?.find(c => c.key === 'vin');
    const given = Math.abs(reference?.vin ?? p.vin!);
    const span = Math.max(Math.abs(p.vin!), scale ? Math.max(Math.abs(scale.min), scale.max) : niceTop(given ? 1.45 * given : 1));
    if (a.limit === a.neg && (!other || other.limit === other.neg))
        return Math.max(span, counterpart ? niceTop(1.45 * Math.abs(counterpart.vin!)) : 0);
    // Keep both bends and a stretch of each plateau visible, even when the
    // sweep visits just one side. A/B must use the same scale in either order.
    const fit = (s: Amp, end: number) => Math.max(1.25 * Math.abs(end), 1.6 * Math.max(-(s.left ?? 0), s.right ?? 0));
    return niceTop(Math.max(span / 3, fit(a, p.vin!), other && counterpart ? fit(other, counterpart.vin!) : 0));
}
function Bend({ axis, vin, out, extent, gain, label, zh }: {
    axis: Plot;
    vin: number;
    out: number;
    extent: number;
    gain: number;
    label: boolean;
    zh: boolean;
}) {
    const { X, Y, l, r, b } = axis, upper = out > 0, x = X(vin), y = Y(out);
    const edge = upper ? l : r, sign = upper ? -1 : 1;
    const name = upper ? (zh ? '上限幅' : 'Upper clip') : (zh ? '下限幅' : 'Lower clip');
    const pair = `${name} · Vin = ${signed(vin)} V, Vo = ${signed(out)} V`;
    // A leader leaves room for the axis title even with nearby input knees.
    const tx = X(0) + sign * Math.max(38, Math.min((r - l) / 2 - 50, Math.abs(x - X(0))));
    const ty = upper ? Math.min(y, Y(0) - 10) : Math.max(y, Y(0) + 10);
    return _jsxs("g", { "data-knee": upper ? 'upper' : 'lower', children: [label && _jsxs(_Fragment, { children: [_jsxs("g", { opacity: .66, children: [_jsx(Guide, { x: x, y: y, u: x, v: b, color: warm, width: 1.25 }), _jsx(Guide, { x: x, y: b, u: tx, v: b + 7, color: warm, dash: false, width: 1.25 }), _jsx(Guide, { x: l - 4, y: ty, u: l, v: y, color: warm, dash: false, width: 1.25 }), !upper && _jsx(Guide, { x: l, y: y, u: x, v: y, color: warm, width: 1.25 })] }), _jsx(Txt, { x: tx, y: b + 21, align: upper ? 'end' : 'start', w: Math.abs(edge - tx) + 6, c: warm, size: 16, bold: true, text: signed(vin), id: upper ? 'leftKnee' : 'rightKnee', word: pair }), _jsx(Txt, { x: l - 7, y: ty + 5, align: "end", w: 56, c: warm, size: 16, bold: true, text: signed(out) })] }), _jsx(Guide, { x: x, y: y, u: X(sign * extent), v: Y(sign * extent * gain), color: muted, width: 1.8 }), _jsxs("g", { ...spot('sat' + sign, pair, 'line'), children: [_jsx("path", { d: `M${x} ${y}H${edge}`, fill: "none", stroke: warm, strokeWidth: 3.7, strokeLinecap: "round" }), _jsx("circle", { cx: x, cy: y, r: 4.5, fill: warm, stroke: paper, strokeWidth: 1 })] })] });
}
function Characteristic({ props, a, span, edit, other }: {
    props: SceneProps;
    a: Amp;
    span: number;
    edit: boolean;
    other: Amp | undefined;
}) {
    const { p, zh, compact } = props, box = layout(props), mark = useMark(), hide = waitingForMark(mark);
    const reach = (s: Amp) => Math.min(Math.max(s.limit, s.neg) || Infinity, -s.gain * span);
    const domain = Math.max(reach(a), other ? reach(other) : 0);
    const rail = mark ? invScale(p).max : niceTop(domain * 1.09);
    const base = { ...box, left: compact ? 67 : 392, right: compact ? 372 : 612, top: compact ? 238 : 69, bottom: compact ? 340 : 237 };
    const axis = axes(base, -span, span, -rail, rail);
    const { X, Y, l, r, u, b } = axis, x = X(a.vin), y = Y(a.output), m = (l + r) / 2, zero = Y(0);
    const extent = Math.min(span, rail / -a.gain), left = Math.max(a.left ?? -span, -extent), right = Math.min(a.right ?? span, extent);
    const label = !hide && a.limit !== a.neg, showZero = Math.min(a.limit, a.neg) * axis.dy > 17;
    const offset = Math.min((r - l) / 2 - 44, Math.abs(x - m) + 8);
    const line = hide ? (mark?.choice ? 'Vo = ?' : zh ? '标出 Vo' : 'Mark Vo') : 'G = −Rf/Rin = ' + val(a.gain);
    const tone = a.clipped || a.edge ? warm : teal;
    return _jsxs("g", { "data-transfer": "inverting", children: [_jsx(Txt, { x: l - 30, y: u - 15, w: 61, text: "Vo (V)", c: navy, size: 16 }), _jsx(Txt, { x: m + 9, y: u - 15, w: r - l - 13, text: line, size: 17, c: hide ? blue : navy, bold: true, id: "gain" }), [-1, 0, 1].map(k => _jsxs("g", { children: [_jsx(Guide, { x: l, u: r, y: Y(k * rail), v: Y(k * rail), dash: !!k, color: k ? faint : muted, width: k ? 1.1 : 1.6 }), _jsx(Guide, { x: X(k * span), u: X(k * span), y: u, v: b, dash: !!k, color: k ? faint : muted, width: k ? 1.1 : 1.6 }), (!label || (!k && showZero)) && _jsx(Txt, { x: l - 7, y: Y(k * rail) + 5, w: 57, align: "end", text: val(k * rail), c: muted, size: 15 }), (!label || !k) && _jsx(Txt, { x: X(k * span), y: b + 20, w: k ? 72 : 70, text: k ? val(k * span) : 'Vin (V)', c: navy, size: 16, align: k === 1 ? 'end' : k === -1 ? 'start' : 'middle' })] }, k)), !hide && _jsxs("g", { "data-answer": "", children: [_jsx("g", { ...spot('linear', zh ? '反相放大线性区' : 'Linear inverting region', 'line'), children: _jsx(Wire, { d: `M${X(left)} ${Y(left * a.gain)}L${X(right)} ${Y(right * a.gain)}`, tone: teal, width: 3.2 }) }), a.left !== null && a.left >= -span && _jsx(Bend, { axis: axis, vin: a.left, out: a.limit, extent: extent, gain: a.gain, label: label, zh: zh }), a.right !== null && a.right <= span && _jsx(Bend, { axis: axis, vin: a.right, out: -a.neg, extent: extent, gain: a.gain, label: label, zh: zh }), _jsx(Guide, { x: x, y: zero, u: x, v: y, color: blue, width: 1.85 }), (!label || (!a.edge && !a.clipped)) && _jsx(Guide, { x: l, y: y, u: x, v: y, color: tone }), label && _jsx("circle", { cx: x, cy: y, r: 8.2, stroke: tone, strokeWidth: 1.7, fill: paper }), _jsx(Pin, { x: x, y: y, color: tone, word: volts(a.output), id: "op", r: 6.2 }), edit && _jsxs(_Fragment, { children: [_jsx(Grip, { x: x, y: y, c: navy }), _jsx(Drag, { cx: x, cy: y, fixed: true, control: "vin", at: "end", r: 23, value: axis.value, label: zh ? '横拖改变输入电压' : 'Slide to change the input voltage' })] })] }), hide && _jsx(Guide, { x: x, y: u, u: x, v: b, color: blue, width: 2.2 }), _jsx(Pin, { x: x, y: zero, id: "vin", word: volts(a.vin), color: blue, r: 4.6 }), label && Math.abs(x - m) > 9 && _jsx("g", { style: { paintOrder: 'stroke', stroke: paper, strokeWidth: 3, pointerEvents: 'none' }, children: _jsx(Txt, { x: m + Math.sign(a.vin) * offset, y: zero + (a.vin < 0 ? 18 : -8), w: Math.min((r - l) / 2 - offset, 71), c: blue, text: signed(a.vin), align: a.vin < 0 ? 'end' : 'start', size: 16, bold: true }) }), _jsx(Prediction, { axis: axis, value: a.output, x: x })] });
}
export function InvAmp(props: SceneProps) {
    const { p, t, zh, compact, counterpart } = props, m = useMark(), hide = waitingForMark(m);
    const a = inverter(p, hide ? sweep : t), edit = !m && !(props.paired && !props.trying);
    const other = counterpart ? inverter(counterpart, sweep) : undefined;
    const span = extents(props, a, other);
    const x = compact ? 200 : 167, y = compact ? 0 : 35;
    const nums = { vin: a.vin, rin: a.rin, rf: a.rf, out: a.output, minus: a.minus, range: span, edit };
    if (needsUpper(p)) {
        const cx = compact ? 200 : 480, cy = compact ? 261 : 142;
        return _jsxs("g", { "data-incomplete": "upper", children: [_jsx("g", { transform: `translate(${x - 167} ${y})`, children: _jsx(AmpCircuit, { zh: zh, invert: true, sign: 0, nums: { ...nums, edit: false }, hidden: true }) }), _jsx(Txt, { x: cx, y: cy - 36, w: 290, text: (zh ? '输出下限 ' : 'Lower limit ') + volts(-p.neg!), c: navy }), _jsx(Txt, { x: cx, y: cy, w: 290, text: zh ? '还需给出正限幅' : 'Set the upper output limit', c: warm, bold: true, size: 19 }), _jsx(Txt, { x: cx, y: cy + 32, w: 290, text: zh ? '供电电压不能替代输出限幅' : 'Supply rails do not specify clipping', c: muted, size: 16 })] });
    }
    const swing = a.limit !== a.neg ? `−${val(a.neg)} V ≤ Vo ≤ +${volts(a.limit)}` :
        a.limit ? (zh ? '限幅 ±' : 'Limit ±') + volts(a.limit) : (zh ? '理想 · 不限幅' : 'Unlimited swing');
    const current = 'I = ' + val(a.current) + ' mA';
    const state = ampState(a, zh), tone = a.clipped || a.edge ? warm : teal;
    const output = zh ? '虚地 · 两电阻电流相等' : 'Virtual ground · Equal currents';
    const estimate = (zh ? '线性外推 ' : 'Linear estimate ') + volts(a.linear);
    return _jsxs("g", { children: [_jsx("g", { transform: `translate(${x - 167} ${y})`, children: _jsx(AmpCircuit, { zh: zh, invert: true, sign: Math.sign(a.vin), hidden: hide, nums: nums, clipped: !hide && a.clipped }) }), _jsx(Txt, { x: compact ? 97 : x, y: compact ? 193 : 23, text: swing, w: compact ? 187 : 315, c: muted, size: 16, id: "limit" }), _jsx(Characteristic, { props: props, a: a, span: span, edit: edit, other: other }), hide ? _jsx(Txt, { x: compact ? 200 : x, y: compact ? 390 : 256, w: compact ? 376 : 300, c: blue, size: 17, text: m?.choice ? 'Vo = ?' : zh ? '在蓝色虚线上标输出' : 'Mark the output on the blue line' }) :
                _jsxs("g", { "data-answer": "", children: [_jsx(Txt, { x: compact ? 299 : 92, y: compact ? 193 : 247, w: compact ? 186 : 158, text: state, c: tone, bold: true, size: 17, id: "region" }), _jsx(Txt, { x: compact ? 97 : 240, y: compact ? 389 : 247, w: compact ? 184 : 157, text: current, c: navy, size: 17, id: "currentValue" }), _jsx(Txt, { x: compact ? 296 : 493, y: compact ? 389 : 296, text: estimate, c: muted, size: 16, w: compact ? 193 : 280, id: "target" }), !compact && _jsx(Txt, { x: x, y: 296, text: a.clipped ? (zh ? '限幅后，反相端离开零伏' : 'Clipping breaks virtual ground') : output, c: tone, size: 17, w: 314, bold: true, id: "virtual" })] })] });
}
