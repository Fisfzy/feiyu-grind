// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/mechanisms-shaft.tsx.
import { clamp } from '../../../core/model/lecture/labs/lab-kit.js';
import { boreLabel, scanEnd, type Shaft,shaft } from '../../../core/model/lecture/labs/mechanisms-shaft.js';
import { niceTop } from '../../../core/model/lecture/physics/controls.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { ArcArrow, Engraving, Grip, halo, navy, num, ochre, paint, signed, wash } from './mechanisms-paper.js';
import { Txt } from './p18-ink.js';
import { Arrow, blue, Drag, Guide, muted, paper, poly, type SceneProps,seq, spot, Tag, teal, useMark, waitingForMark, warm } from './paper.js';
import { extent, Tap, Threshold } from './step-paper.js';
type Edition = {
    s: Shaft;
    props: SceneProps;
    hide: boolean;
    edit: boolean;
    bound: number;
    gain: number;
};
const signInk = (n: number) => n > 0 ? teal : n < 0 ? warm : muted;
const at = (x: number, s: Shaft) => scanEnd / 2 * (1 + clamp(x / s.R, -1, 1));
const circle = (r: number) => r ? `M${r} 0a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0Z` : '';
const tau = (n: number | null, zh: boolean) => n === null ? boreLabel(zh) : `τ_y = ${signed(n)} MPa`;
// The end view is normal to the shaft. A positive torque points out of
// the page, so traction on the right rim acts up and on the left rim down.
function Face({ s, props, hide, edit, bound }: Edition) {
    const { compact, zh, uid } = props, cx = compact ? 103 : 147, cy = compact ? 111 : 148, R = compact ? 70 : 99;
    const k = R / s.R, r = s.r * k, x = s.x * k, d = circle(R) + circle(r);
    const n = Math.max(1, Math.floor((R - r) / 16)), probe = s.local === null ? paper : blue;
    const handle = Math.max(23, r), shift = handle - r;
    return _jsxs("g", { "data-face": "", transform: `translate(${cx} ${cy})`, children: [_jsx(Txt, { x: 0, y: 18 - cy, w: cx * 1.8, size: 18, text: `T = ${signed(s.T)} N·m`, bold: true, c: navy, id: "torque" }), _jsxs("g", { ...spot('cut', `R = ${s.R} mm, r = ${s.r} mm`), children: [_jsx("path", { d: d, fillRule: "evenodd", fill: paint(uid, 'steel') }), _jsx("path", { d: d, fillRule: "evenodd", fill: paint(uid, 'hatch'), opacity: .54 }), _jsx("path", { d: d, fillRule: "evenodd", fill: "none", stroke: navy, strokeWidth: 2.2 }), R - r > 9 && _jsx("circle", { r: R - 3.2, stroke: paper, strokeWidth: 1.5, fill: "none" })] }), s.T !== 0 && _jsx(ArcArrow, { x: 0, y: 0, r: R + 10, start: s.T > 0 ? 38 : 142, angle: 104 * Math.sign(s.T), c: navy, width: 3 }), _jsx(Guide, { x: -R - 14, y: 0, u: R + 14, v: 0, width: 1.25, color: navy, dash: false }), _jsx(Guide, { x: 0, y: -R - 4, u: 0, v: R + 5, width: 1.25 }), _jsx(Txt, { x: R + 20, y: 5, text: "x", w: 18, c: navy, size: 15 }), _jsx(Arrow, { x1: -R - 13, y1: -12, x2: -R - 13, y2: -43, color: navy, width: 2 }), _jsx(Txt, { x: -R - 13, y: -49, text: "y", w: 18, c: navy, size: 15 }), !hide && _jsx("g", { "data-shear-field": "", children: [-1, 1].map(a => seq(n + 1).map(i => {
                    if (!i && (!r || R - r < 9))
                        return null;
                    const z = a * (r + (R - r) * i / n), v = s.slope * z / k, y = -v / bound * R * .61;
                    return _jsxs("g", { children: [_jsx(Arrow, { x1: z, x2: z, y1: 0, y2: y, width: 4.6, color: paper }), _jsx(Arrow, { x1: z, x2: z, y1: 0, y2: y, width: 2.7, color: signInk(v) })] }, a + ':' + i);
                })) }), !hide && _jsxs("g", { ...spot('sample', `x = ${num(s.x)} mm · ${tau(s.local, zh)}`), children: [_jsx("circle", { cx: x, cy: 0, r: 7.5, fill: paper, stroke: blue, strokeWidth: 2.1 }), _jsx("circle", { cx: x, cy: 0, r: 4, fill: probe })] }), edit && _jsxs(_Fragment, { children: [shift > 0 && _jsx(Guide, { x: 0, y: r, u: 0, v: handle, color: blue, width: 1.6 }), _jsx("circle", { cy: handle, r: 5.9, stroke: blue, strokeWidth: 2, fill: paper }), _jsx(Grip, { x: 0, y: handle, c: blue, vertical: true, space: 9 }), _jsx(Drag, { cx: 0, cy: handle, fixed: true, r: 17, control: "inner", value: (_, v) => clamp((v - shift) / k, 0, s.R), label: zh ? '向下拖动扩大孔，向上拖动缩小孔' : 'Drag down to widen the bore, up to narrow it' }), _jsx(Drag, { cx: x, cy: 0, fixed: true, r: 18, control: "time", value: v => at(v / k, s), label: zh ? '沿直径拖动蓝点取样' : 'Slide the blue point across the diameter' })] })] });
}
// Project a material line on the near side. At the visible generator
// x = −R so positive rotation moves it DOWN. Stretch the angle only.
function Side({ s, props, hide, gain }: Edition) {
    const { compact, uid, zh } = props, lo = compact ? 234 : 332, hi = compact ? 376 : 608, y = hide ? 65 : 72;
    const ry = hide ? 27 : 23, rx = ry * .41, q = s.r / s.R, a = gain * s.phi;
    const fiber = (u: number): [
        number,
        number
    ] => [lo + (hi - lo) * u - rx * Math.cos(a * u), y + ry * Math.sin(a * u)];
    const [ex, ey] = fiber(1), cx = (lo + hi) / 2;
    const size = num(s.R) === num(s.r) ? `R − r = ${num(s.R - s.r)} mm` : `R ${num(s.R)} mm · r ${num(s.r)} mm`;
    return _jsxs("g", { "data-shaft": "", ...spot('body', `L = ${s.L} mm · G = ${s.G} GPa`), children: [_jsx(Txt, { x: cx, y: 18, w: compact ? 186 : 316, text: size, c: navy, size: 17, bold: true }), !hide && _jsx(Txt, { x: cx, y: 37, w: compact ? 190 : 312, text: `L ${num(s.L)} mm · G ${num(s.G)} GPa`, c: muted, size: 15 }), _jsx("rect", { x: lo - rx - 8, y: y - ry - 6, width: rx + 9, height: 2 * ry + 12, fill: paint(uid, 'hatch') }), _jsx("path", { d: `M${lo} ${y - ry}H${hi}V${y + ry}H${lo}A${rx} ${ry} 0 0 1 ${lo} ${y - ry}Z`, stroke: navy, strokeWidth: 1.7, fill: paint(uid, 'steel') }), s.r > 0 && [-1, 1].map(side => _jsx(Guide, { x: lo, y: y + side * ry * q, u: hi, v: y + side * ry * q, width: 1.15, color: navy }, side)), _jsx("ellipse", { cx: hi, cy: y, rx: rx, ry: ry, fill: wash(navy, 13), stroke: navy, strokeWidth: 1.9 }), s.r > 0 && _jsx("ellipse", { cx: hi, cy: y, rx: rx * q, ry: ry * q, fill: wash(navy, 48), stroke: navy, strokeWidth: 1.6 }), _jsx(Guide, { x: lo - rx, y: y, u: hi - rx, v: y, width: 1.5, color: navy }), !hide && _jsxs("g", { "data-fiber": gain, children: [_jsx("polyline", { points: poly(28, fiber), stroke: paper, strokeWidth: 5.5, fill: "none" }), _jsx("polyline", { points: poly(28, fiber), stroke: ochre, strokeWidth: 3.2, fill: "none" }), _jsx("path", { d: `M${ex} ${ey}L${hi + (ex - hi) * q} ${y + (ey - y) * q}`, stroke: ochre, strokeWidth: 2.5 }), _jsx("circle", { cx: ex, cy: ey, r: 3.3, fill: ochre, stroke: paper, strokeWidth: 1.1 })] }), hide ? _jsx(Txt, { x: cx, y: 115, w: compact ? 190 : 312, text: `L ${s.L} mm · G ${s.G} GPa`, c: navy, size: 16 }) : _jsxs(_Fragment, { children: [_jsx(Txt, { x: compact ? 257 : 406, y: 115, w: compact ? 116 : 183, id: "twist", text: `φ = ${signed(s.deg, 4)}°`, c: ochre, bold: true, size: 17 }), _jsx(Txt, { x: compact ? 357 : 560, y: 115, w: compact ? 79 : 118, text: `${zh ? '图示' : 'View'} ×${num(gain, 3)}`, c: muted, size: 15 })] })] });
}
function CompareText({ s, props, hide }: Edition) {
    const { zh, compact } = props, cx = compact ? 301 : 147, y = compact ? 146 : 275, w = compact ? 192 : 282;
    const show = (n: number) => num(100 * n, 5) + '%';
    if (hide)
        return _jsxs("g", { children: [_jsx(Txt, { x: cx, y: y, w: w, text: zh ? '同外径的实心轴' : 'Solid, same outer radius', size: 16, c: muted }), _jsx(Txt, { x: cx, y: y + 29, w: w, text: zh ? '与开孔轴相比呢？' : 'How does a bore affect it?', size: 16, c: navy })] });
    return _jsxs("g", { "data-answer": "", children: [_jsx(Txt, { x: cx - w * .25, y: y, w: w * .47, id: "area", text: `A/A₀ ${show(s.areaRatio)}`, size: 16, c: muted }), _jsx(Txt, { x: cx + w * .25, y: y, w: w * .47, id: "kept", text: `J/J₀ ${show(s.polarRatio)}`, size: 16, c: navy, bold: true }), _jsx(Txt, { x: cx, y: y + 30, w: w, id: "peak", text: `${zh ? '外缘' : 'Rim'}  |τ| ${num(s.peak)} MPa`, size: 18, c: navy, bold: true })] });
}
function Plot({ s, props, edit, bound }: Edition) {
    const { compact, zh, counterpart } = props, x0 = compact ? 61 : 365, x1 = compact ? 375 : 618, y0 = compact ? 242 : 169, y1 = compact ? 354 : 275;
    const mid = (x0 + x1) / 2, y = (y0 + y1) / 2, k = (x1 - x0) / 2 / Math.max(s.R, counterpart?.outer ?? 0);
    const X = (x: number) => mid + x * k, Y = (v: number) => y - v / bound * (y1 - y0) / 2;
    const cursor = X(s.x), touch = s.local === null ? y : Y(s.local);
    const showWall = s.r * k > 41 && (s.R - s.r) * k > 47;
    const stops = s.R * k < 44 ? [0] : [-s.R, ...(showWall ? [-s.r] : []), 0, ...(showWall ? [s.r] : []), s.R];
    return _jsxs("g", { "data-plot": "shear", children: [_jsx(Txt, { x: compact ? 93 : 365, y: y0 - 24, w: compact ? 177 : 122, id: "x", text: `x = ${signed(s.x)} mm`, size: 17, c: blue, bold: true }), s.local === null ? _jsx(Txt, { x: compact ? 286 : 534, y: y0 - 24, w: compact ? 212 : 195, id: "local", text: boreLabel(zh), c: muted, bold: true }) :
                _jsxs(Tag, { x: compact ? 286 : 534, y: y0 - 24, size: Math.min(18, 190 / extent(tau(s.local, zh))), id: "local", word: tau(s.local, zh), color: signInk(s.local), strong: true, children: ["τ", _jsx("tspan", { baselineShift: "sub", fontSize: "72%", children: "y" }), ` = ${signed(s.local)} MPa`] }), _jsx(Txt, { x: x0 - 9, y: y0 + 23, w: 43, align: "end", size: 14, text: "MPa", c: muted }), [bound, 0, -bound].map(n => _jsxs("g", { children: [_jsx(Guide, { x: x0 - 5, y: Y(n), u: x1 + 5, v: Y(n), dash: !!n, color: n ? muted : navy, width: n ? 1.1 : 1.7 }), _jsx(Txt, { x: x0 - 9, y: Y(n) + 5, w: compact ? 37 : 49, align: "end", size: 14, text: num(n, 4), c: muted })] }, n)), _jsx(Guide, { x: mid, y: y0, u: mid, v: y1, width: 1.2 }), [-1, 1].map(side => {
                const a = side * s.r, b = side * s.R, ya = Y(a * s.slope), yb = Y(b * s.slope), c = signInk(b * s.slope);
                return _jsxs("g", { "data-segment": side, ...spot(side === 1 ? 'right-material' : 'left-material', `${signed(a)} … ${signed(b)} mm`, 'line'), children: [_jsx("path", { d: `M${X(a)} ${y}V${ya}L${X(b)} ${yb}V${y}Z`, fill: c, opacity: .105 }), s.r > 0 && _jsx(Guide, { x: X(a), y: y0, u: X(a), v: y1, color: muted, width: 1.15 }), _jsx(Guide, { x: X(a), y: ya, u: X(b), v: yb, color: c, width: 3.4, dash: false }), s.r > 0 && _jsx("circle", { cx: X(a), cy: ya, r: 3.6, fill: c }), _jsx("circle", { cx: X(b), cy: yb, r: 3.6, fill: c })] }, side);
            }), s.r * k > 31 && s.local !== null && _jsx("g", { style: halo, children: _jsx(Txt, { x: mid, y: y - 16, w: s.r * k * 1.8, text: zh ? '孔' : 'Bore', size: 16, c: muted }) }), _jsx(Guide, { x: cursor, y: y0 - 3, u: cursor, v: y1 + 6, color: blue, width: 1.7 }), s.local !== null && _jsx("circle", { cx: cursor, cy: touch, r: 6.4, fill: blue, stroke: paper, strokeWidth: 2.2, "data-stress": s.local }), stops.map(x => _jsxs("g", { children: [_jsx("path", { d: `M${X(x)} ${y1}v6`, stroke: navy, strokeWidth: 1.4 }), _jsx(Txt, { x: X(x), y: y1 + 25, w: x === 0 ? 30 : 40, size: 15, text: num(x), c: navy }), edit && _jsx(Tap, { x: X(x), y: y1 + 18, w: 39, h: 31, label: `x = ${num(x)} mm`, control: "time", value: x === s.r ? s.right : x === -s.r ? s.left : at(x, s) })] }, x)), _jsx(Txt, { x: compact ? 21 : 317, y: y1 + 25, w: compact ? 40 : 53, text: "x/mm", size: 14, c: muted }), edit && _jsx(Drag, { cx: cursor, cy: touch, r: 19, control: "time", value: v => at((v - mid) / k, s), fixed: true, label: zh ? '沿横轴移动取样线' : 'Move the sampling line horizontally' })] });
}
function Before({ compact, zh }: SceneProps) {
    const cx = compact ? 200 : 466, y = compact ? 239 : 165;
    return _jsxs("g", { "data-question": "", children: [_jsx(Txt, { x: cx, y: y, w: compact ? 385 : 314, text: zh ? '同样大小的两块面积，哪块对 J 贡献大？' : 'Which equal patch adds more to J?', c: navy, bold: true, size: 18 }), [.3, .55, .8, 1].map(r => _jsx("circle", { cx: cx, cy: y + 73, r: 44 * r, fill: "none", stroke: navy, strokeWidth: 1.4, strokeDasharray: r === 1 ? undefined : '4 4' }, r)), [-1, 1].map(side => _jsxs("g", { children: [_jsx("path", { d: `M${cx} ${y + 73}h${side * (side > 0 ? 35 : 13)}`, fill: "none", stroke: blue, strokeWidth: 1.5 }), _jsx("circle", { cx: cx + side * (side > 0 ? 35 : 13), cy: y + 73, r: 4.5, fill: blue }), _jsx(Txt, { x: cx + side * 105, y: y + 78, w: 83, size: 16, c: muted, text: side > 0 ? (zh ? '靠外' : 'Farther') : (zh ? '靠内' : 'Nearer') })] }, side))] });
}
export function ShaftTwist(props: SceneProps) {
    const { p, t, zh, compact, uid, counterpart } = props, mark = useMark(), hide = waitingForMark(mark);
    const s = shaft(p, t);
    if (!s)
        return _jsx(Threshold, { w: compact ? 400 : 640, h: compact ? 400 : 320, label: zh ? '轴壁须有厚度' : 'The wall must have thickness', value: p.inner!, bound: p.outer!, goal: "below", now: `r = ${num(p.inner!)} mm`, rule: `0 ≤ r < ${num(p.outer!)} mm`, adjust: zh ? '调小内半径或增大外半径' : 'Shrink the bore or increase R' });
    const peer = counterpart ? shaft(counterpart, t) : null;
    const bound = niceTop(Math.max(s.peak, peer?.peak ?? 0) * 1.06);
    const turn = Math.max(Math.abs(s.phi), Math.abs(peer?.phi ?? 0));
    // Use the same ×100 for the example and its softened shaft. If a
    // larger angle would hide the generator, ease into the visible sector
    // without reversing the apparent motion. Label the actual magnification.
    const gain = turn <= .009 ? 100 : (.9 - .25 * Math.expm1(-4 * (100 * turn - .9))) / turn;
    const edition = { s, props, hide, edit: !mark && !(props.paired && !props.trying), bound, gain };
    return _jsxs("g", { children: [_jsx(Engraving, { uid: uid }), _jsx(Face, { ...edition }), _jsx(Side, { ...edition }), _jsx(CompareText, { ...edition }), hide ? _jsx(Before, { ...props }) : _jsx(Plot, { ...edition })] });
}
