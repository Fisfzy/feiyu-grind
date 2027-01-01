// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/mathlens-hessian.tsx.
import { hessianAt, hessianText } from '../../../core/model/lecture/labs/mathlens-hessian.js';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Knob, measure, mixInk, plum, points, Prediction, val, type XY } from './mathlens-ink.js';
import { type Section,SurfaceCut } from './mathlens-surface.js';
import { Hatch, ochre, Pick, print, Txt } from './p18-ink.js';
import { blue, Drag, faint, muted, paper, type SceneProps,seq, spot, useMark, waitingForMark } from './paper.js';
import { space } from './plot-paper.js';
function equation(a: Section) {
    let terms = '', rounded = false;
    function add(n: number, power: string) {
        if (!n)
            return;
        const k = Math.abs(n);
        rounded ||= measure(k, 3).startsWith('≈');
        terms += (n < 0 ? '−' : terms ? ' + ' : '') + (k === 1 ? '' : val(k, 3)) + power;
    }
    add(a.quad, 's²');
    add(a.quartic, 's⁴');
    return 'g(s) ' + (rounded ? '≈ ' : '= ') + (terms || '0');
}
// 整次转动共享纵轴。令 w=sin(2θ)，0≤w≤1。q≤0 时随 w 单调下降。
// q=1 时对 w 凸，最大值在端点，内部的负值绝对值不超过 1/4。
const reach = (c: number, q: number) => Math.max(1 + q / 4, Math.abs(1 - c + q));
function Profile({ a, left, right, top, bottom, zh, uid, waiting, bound }: {
    a: Section;
    bound: number;
    left: number;
    right: number;
    top: number;
    bottom: number;
    zh: boolean;
    uid: string;
    waiting: boolean;
}) {
    const cx = (left + right) / 2, y = (top + bottom) / 2, dx = (right - left) / 2, dz = (bottom - top - 14) / (2 * bound);
    const xy = (s: number): XY => [cx + s * dx, y - dz * a.section(s)];
    const path = points(seq(97).map(i => xy(i / 48 - 1))), [x, z] = xy(a.s);
    return _jsxs("g", { children: [[-bound, -bound / 2, bound / 2, bound].map(t => _jsx("path", { d: `M${left} ${y - dz * t}H${right}`, stroke: mixInk(print, 24), strokeDasharray: "4 4" }, t)), _jsx("path", { d: `M${left - 3} ${y}H${right + 8}M${cx} ${bottom}V${top - 1}`, stroke: print, strokeWidth: 1.8, fill: "none" }), _jsx("path", { d: `M${right + 8} ${y}l-7 4v-8Z M${cx} ${top - 2}l-4 8h8Z`, fill: print }), _jsx(Txt, { x: cx - 9, y: top + 13, w: 58, align: "end", text: val(bound), size: 16, c: muted }), _jsx(Txt, { x: cx - 9, y: bottom - 1, w: 58, align: "end", text: val(-bound), size: 16, c: muted }), _jsx(Txt, { x: cx + 14, y: top + 12, w: 19, c: print, size: 17, text: "g", bold: true }), !waiting && _jsx("polygon", { points: path + ' ' + points([[right, y], [left, y]]), fill: `url(#${uid}-section)`, fillRule: "evenodd" }), _jsx("polyline", { points: path, fill: "none", stroke: waiting ? blue : plum, strokeWidth: 3.4, ...spot(waiting ? 'axis-view' : 'profile', waiting ? (zh ? '坐标轴截面' : 'Coordinate section') : equation(a), 'line') }), _jsx("circle", { cx: cx, cy: y, r: 4.3, stroke: paper, strokeWidth: 1.8, fill: print }), !waiting && _jsxs(_Fragment, { children: [_jsx("path", { d: `M${x} ${y}V${z}`, stroke: print, strokeWidth: 2.7, ...spot('height', zh ? '取样高度' : 'Probe height', 'line') }), _jsx(Knob, { x: x, y: z, c: plum }), _jsx(Drag, { cx: x, cy: z, r: 24, control: "probe", value: x => (x - cx) / dx })] }), _jsx(Txt, { x: right + 6, y: y + ((a.s > .78 ? a.z : a.section(1)) < 0 ? -15 : 26), w: 18, c: print, size: 17, text: "s", bold: true })] });
}
export function HessianCut({ p, t, zh, compact, uid, counterpart }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), waiting = waitingForMark(mark), a = hessianAt(p, waiting ? 0 : t);
    const top = 68, bottom = h - 140, xc = w * .253, xr = w * .763;
    const bound = Math.max(reach(a.c, a.q), counterpart ? reach(counterpart.mixed!, counterpart.fourth!) : 0);
    const direction = a.angle === 0 ? (zh ? 'x 轴' : 'x-axis') : a.angle === 90 ? (zh ? 'y 轴' : 'y-axis') : a.angle === 45 ? 'y = −x' : '';
    const angle = `θ = ${val(a.angle)}°` + (direction ? '  ·  ' + direction : '');
    const cText = a.c !== 1 && val(a.c) === '1' ? 'c − 1 = ' + val(a.c - 1) : 'c = ' + val(a.c);
    const z = measure(a.z), d = measure(a.D), op = (v: string) => v.startsWith('≈') ? '' : '= ';
    return _jsxs("g", { "data-mathlens": "hessiancut", children: [_jsx(Hatch, { id: uid + '-section', c: plum, tilt: -36, step: 8 }), _jsx(Txt, { x: w / 2, y: 22, w: w - 26, c: print, size: 18, bold: true, id: "function", text: "f = x² + y² + 2cxy + qv⁴,  v = (x−y)/√2" }), _jsx(Txt, { x: xc, y: 50, w: w * .46, c: blue, size: 18, text: cText, id: "mixed", bold: true }), mark ? _jsx(Txt, { x: xr, y: 50, w: w * .43, text: 'q = ' + val(a.q), c: ochre, id: "quartic", bold: true }) : _jsxs(_Fragment, { children: [_jsx(Txt, { x: w * .59, y: 50, w: 42, text: "q =", c: print, bold: true }), [-1, 0, 1].map((q, i) => _jsx(Pick, { x: w * (.699 + i * .116), y: 50, w: w * .115, text: val(q), control: "fourth", value: q, active: a.q === q, c: ochre, size: 18 }, q))] }), _jsx(SurfaceCut, { a: a, cx: xc, top: top, h: bottom - top, radius: w * .202, zh: zh, waiting: waiting }), _jsx(Profile, { a: a, bound: bound, left: w * .555, right: w - 20, top: top, bottom: bottom, zh: zh, uid: uid, waiting: waiting }), _jsx(Txt, { x: xc, y: h - 111, w: w * .47, c: blue, size: 18, bold: true, text: waiting ? (zh ? '两条坐标轴截面' : 'Both axis sections') : angle, id: "direction" }), _jsx(Txt, { x: xr, y: h - 111, w: w * .445, c: waiting ? blue : plum, bold: true, size: 18, text: waiting ? (zh ? '沿 x 轴' : 'Along the x-axis') : `g(${val(a.s)}) ${op(z)}${z}`, id: "value" }), mark ? _jsx(Prediction, { w: w, h: h, answer: a.z }) : _jsxs(_Fragment, { children: [_jsx("path", { d: `M14 ${h - 90}H${w - 14}`, stroke: faint, strokeWidth: 1.5 }), _jsx(Txt, { x: w / 2, y: h - 58, w: w - 28, c: plum, size: 21, bold: true, text: equation(a), id: "equation" }), _jsx(Txt, { x: w / 2, y: h - 20, w: w - 28, c: print, size: 19, bold: true, id: "type", text: `D = 4(1−c²) ${op(d)}${d}  ·  ${zh ? '原点是' : ''}${hessianText(a.state, zh)}` })] })] });
}
