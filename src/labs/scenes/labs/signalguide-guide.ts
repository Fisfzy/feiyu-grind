// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/signalguide-guide.tsx.
import { clamp } from '../../../core/model/lecture/labs/lab-kit.js';
import { principles, qualitative, related } from '../../../core/model/lecture/labs/signalguide-guide.js';
import { sine } from '../../../core/model/lecture/labs/signalguide-half.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Junction, layout, navy, Wire } from './devices-paper.js';
import { Txt } from './p18-ink.js';
import { Arrow, blue, Drag, Guide, muted, Pin, poly, type SceneProps,spot, teal, warm } from './paper.js';
import { ACSource, AmpCircuit, Diode, Grip, R, SeriesCircuit } from './signalguide-circuit.js';
import { driveTime, IdealCharacteristic, Transfer } from './signalguide-curves.js';
import { Feedback, Polarity } from './signalguide-loop.js';
import { Scope } from './signalguide-scope.js';
import { Tap } from './step-paper.js';
type State = ReturnType<typeof qualitative>;
type Point = [
    number,
    number
];
const sub = ['', '₁', '₂', '₃', '₄'];
/** The AC terminals are the left and right corners. Each directed edge runs
 * from anode to cathode. Both half-cycles exit via the upper DC terminal. */
const left: Point = [36, 95], right: Point = [196, 95], top: Point = [116, 21], bottom: Point = [116, 169];
const edges: [
    Point,
    Point
][] = [[left, top], [bottom, right], [right, top], [bottom, left]];
function Bridge({ a, zh }: {
    a: State;
    zh: boolean;
}) {
    const c = a.pos ? blue : warm, tone = a.on ? teal : navy;
    const leg = (j: number) => a.pair === j ? c : navy;
    return _jsxs("g", { "data-wiring": "bridge", "data-pair": a.pair, children: [_jsx(Wire, { d: "M116 21H267V169H116", tone: tone, width: a.on ? 3.1 : 2.3 }), _jsx(Wire, { d: "M36 95H196", tone: a.on ? c : navy }), edges.map(([[x, y], [u, v]], j) => {
                const name = 'D' + sub[j + 1], n = j < 2 ? 1 : 2, on = a.pair === n;
                const tilt = Math.atan2(v - y, u - x) * 180 / Math.PI;
                const dx = (x + u) / 2, dy = (y + v) / 2;
                const label = name + (on ? (zh ? ' 导通' : ' conducting') : (zh ? ' 截止' : ' off'));
                return _jsxs("g", { "data-leg": j + 1, "data-live": on, ...spot('leg-' + j, label), children: [_jsx(Wire, { d: `M${x} ${y}L${u} ${v}`, tone: leg(n), width: on ? 3.5 : 2.1 }), _jsx(Diode, { x: dx, y: dy, r: 10, angle: tilt, id: 'diode' + j, name: label, c: leg(n) }), on && _jsx(Arrow, { x1: x + (u - x) * .09, y1: y + (v - y) * .09, x2: x + (u - x) * .32, y2: y + (v - y) * .32, width: 3.1, color: c }), _jsx(Txt, { x: dx + (dx < 116 ? -23 : 23), y: dy + (dy < 95 ? -10 : 21), w: 32, text: name, c: leg(n), size: 17, bold: on }), _jsx(Tap, { x: dx, y: dy, w: 40, h: 40, control: "time", value: n === 1 ? 1 : 5, at: "keep", label: name + (n === 1 ? (zh ? ' 接正半周' : ' positive lobe') : (zh ? ' 接负半周' : ' negative lobe')) })] }, j);
            }), _jsx(ACSource, { x: 116, y: 95, r: 19 }), [left, right, top, bottom].map(([x, y], i) => _jsx(Junction, { x: x, y: y, tone: i < 2 && a.on ? c : tone }, i)), _jsx(Txt, { x: 16, y: 100, text: "A", w: 22, c: navy, bold: true }), _jsx(Txt, { x: 215, y: 100, text: "B", w: 22, c: navy, bold: true }), !a.zero && [0, 1].map(i => _jsx(Txt, { x: i ? 147 : 85, y: 87, text: a.pos === !i ? '+' : '−', w: 21, bold: true, c: c, size: 19 }, i)), _jsx(R, { x: 267, y: 95, vertical: true, name: "R", id: "load", c: tone }), _jsx(Txt, { x: 243, y: 100, w: 22, text: "R", c: navy, size: 17 }), _jsx(Txt, { x: 298, y: 43, w: 22, text: "+", c: tone, bold: true }), _jsx(Txt, { x: 298, y: 155, w: 22, text: "−", c: tone, bold: true }), _jsx(Txt, { x: 298, y: 101, w: 35, text: "uₒ", c: tone, bold: true, size: 20 }), a.on && _jsxs("g", { ...spot('current', zh ? '负载电流向下' : 'Load current down'), "data-load": "down", children: [_jsx(Arrow, { x1: 181, y1: 21, x2: 211, y2: 21, color: tone, width: 3.3 }), _jsx(Arrow, { x1: 267, y1: 28, x2: 267, y2: 61, color: tone, width: 3.3 }), _jsx(Arrow, { x1: 211, y1: 169, x2: 181, y2: 169, color: tone, width: 3.3 })] })] });
}
/** No voltage knee, current scale or part number is implied. The reverse
 * leakage is exaggerated on purpose and labeled at the plotted branch. */
function Characteristic({ a, zh, small, edit }: {
    a: State;
    zh: boolean;
    small: boolean;
    edit: boolean;
}) {
    const x0 = small ? 177 : 468, y0 = small ? 310 : 186, lo = small ? 43 : 352, hi = small ? 365 : 617;
    const top = small ? 235 : 52, height = y0 - top, below = small ? 17 : 24;
    const span = hi - x0 - 26, neg = x0 - lo - 8;
    const X = (f: number) => x0 + f * (f < 0 ? neg : span);
    const Y = (f: number) => f < 0 ? y0 - below * Math.expm1(6 * f) : y0 - height * Math.expm1(4 * f) / Math.expm1(4);
    const z = sine(a.at), x = X(z), y = Y(z), c = z < 0 ? warm : teal;
    const branch = (dir: number) => poly(72, u => [X(dir * u), Y(dir * u)]);
    return _jsxs("g", { "data-curve": "diode", children: [_jsx(Arrow, { x1: lo, y1: y0, x2: hi + 2, y2: y0, color: navy, width: 1.9 }), _jsx(Arrow, { x1: x0, y1: y0 + below + 15, x2: x0, y2: top - 5, color: navy, width: 1.9 }), _jsx(Txt, { x: x0 - 21, y: top + 9, w: 38, text: "iD", c: navy, bold: true }), _jsx(Txt, { x: hi - 3, y: y0 + 22, w: 37, text: "uD", c: navy, bold: true }), _jsx(Txt, { x: x0 + 14, y: y0 + 19, w: 18, text: "O", size: 14, c: muted }), _jsxs("g", { ...spot('forward', zh ? '正偏电流上升' : 'Forward current rises'), children: [_jsx("polyline", { points: branch(1), fill: "none", stroke: teal, strokeWidth: a.pos ? 3.5 : 2.4 }), _jsx(Txt, { x: (x0 + hi) / 2 - 9, y: top + 22, w: span - 17, text: zh ? '正向' : 'Forward', size: 16, c: teal, bold: a.pos })] }), _jsxs("g", { ...spot('reverse', zh ? '击穿前反向漏电' : 'Leakage before breakdown'), children: [_jsx("polyline", { points: branch(-1), fill: "none", stroke: warm, strokeWidth: z < 0 ? 3.5 : 2.4 }), _jsx(Txt, { x: x0 - 11, y: y0 - 13, w: neg + 12, align: "end", text: zh ? '反向' : 'Reverse', c: warm, bold: z < 0, size: 16 }), _jsx(Txt, { x: small ? 194 : 485, y: y0 + below + 35, w: small ? 338 : 290, text: zh ? '击穿前 · 反向漏电放大' : 'Leakage magnified before breakdown', size: 15, c: muted })] }), _jsx(Guide, { x: x, u: x, y: y, v: y0, color: c }), _jsx(Guide, { x: x0, u: x, y: y, v: y, color: c }), _jsx(Pin, { x: x, y: y, r: 6, color: c, id: "bias", word: a.state }), edit && _jsxs(_Fragment, { children: [_jsx(Grip, { x: x, y: y, c: navy }), _jsx(Drag, { cx: x, cy: y, fixed: true, control: "time", value: px => {
                            const value = clamp((px - x0) / (px < x0 ? neg : span), -1, 1);
                            return driveTime(value);
                        }, label: zh ? '拖过原点改变偏置' : 'Drag across the origin to change bias' })] }), _jsx(Polarity, { y: small ? 389 : 290, x: small ? 200 : 486, zh: zh, kind: "bias", sign: a.sign })] });
}
function Heading({ a, zh, small }: {
    a: State;
    zh: boolean;
    small: boolean;
}) {
    const k = related[a.mode]!, other = principles[k]![zh ? 0 : 1];
    const w = small ? 400 : 640;
    const brief = ['Diode I–V', 'Half-wave', 'Inverting', 'Negative feedback', 'Non-inverting', 'Bridge', 'Voltage follower', 'Ideal diode I–V'];
    const name = (zh ? '定性示意 · ' : 'Schematic · ') + (small && !zh ? brief[a.mode] : a.name);
    const link = small && !zh ? brief[k] : other;
    return _jsxs("g", { children: [_jsx(Txt, { x: small ? 120 : 169, y: 20, text: name, c: navy, bold: true, size: 18, w: small ? 231 : 322, id: "mode" }), _jsx(Txt, { x: w - 12, y: 20, text: '⇄ ' + link, w: small ? 147 : 267, size: 16, c: blue, align: "end" }), _jsx(Tap, { x: w - (small ? 82 : 130), y: 16, w: small ? 160 : 245, h: 32, control: "mode", value: k, at: "keep", label: (zh ? '切换到' : 'Switch to ') + other })] });
}
export function SignalGuide(props: SceneProps) {
    const { zh, t, p } = props, small = !!props.compact;
    const a = qualitative(p.mode!, t, zh), box = layout(props);
    const follower = a.mode === 6, amp = a.mode === 2 || a.mode === 4 || follower, bias = a.mode === 0 || a.mode === 7;
    const edit = !(props.paired && !props.trying);
    const kind = amp ? (a.mode === 2 ? 'inverting' : 'non-inverting') : a.mode === 1 ? 'half' : 'bridge';
    const rule = a.mode === 0 ? 'uD = VA − VK' : a.result;
    const info = bias ? a.state : a.mode === 1 ? (a.on ? (zh ? '导通 · A → K' : 'On · A → K') : (zh ? '截止 · 无电流' : 'Off · No current')) : a.route;
    const caption = follower ? (zh ? '同一刻度 · 同相等幅' : 'Same scale · Same phase and amplitude') :
        amp ? (zh ? '归一化 · 比较相位和斜率方向' : 'Normalized · Compare phase and slope sign') :
            a.mode === 5 ? (zh ? 'uᵢ = VA − VB · 理想管' : 'uᵢ = VA − VB · Ideal diodes') :
                (zh ? '纯电阻 · 无滤波' : 'Resistive load · No filter');
    return _jsxs("g", { "data-schematic": a.mode, children: [_jsx(Heading, { a: a, zh: zh, small: small }), a.mode === 3 ? _jsx(Feedback, { small: small, zh: zh, a: a, edit: edit }) : _jsxs(_Fragment, { children: [_jsx("g", { transform: `translate(${small ? 34 : 2} ${small ? 28 : amp ? 38 : 54})`, children: a.mode === 5 ? _jsx(Bridge, { a: a, zh: zh }) : amp ? _jsx(AmpCircuit, { invert: a.mode === 2, follower: follower, sign: a.sign, zh: zh }) :
                            _jsx(SeriesCircuit, { zh: zh, dc: bias, ideal: a.mode === 7, bias: a.sign, on: a.on }) }), _jsx(Txt, { x: small ? 97 : amp ? 231 : 168, y: small ? 216 : amp ? 239 : 255, w: small ? 184 : amp ? 188 : 308, text: info, c: a.on || amp ? teal : muted, size: 18, bold: true, id: "route" }), _jsx(Txt, { x: small ? 296 : amp ? 231 : 168, y: small ? 216 : amp ? 271 : 292, w: small ? 196 : amp ? 194 : 310, text: rule, c: navy, size: 18, bold: true, id: "rule" }), a.mode === 7 ? _jsx(IdealCharacteristic, { a: a, small: small, zh: zh, edit: edit }) :
                        a.mode === 0 ? _jsx(Characteristic, { a: a, small: small, zh: zh, edit: edit }) : _jsxs(_Fragment, { children: [_jsx(Scope, { box: box, zh: zh, compact: small, kind: kind, at: a.at, canDrag: edit }), amp && _jsx(Transfer, { a: a, small: small, zh: zh, edit: edit }), _jsx(Txt, { x: small ? 200 : 496, y: small ? 394 : 293, text: caption, w: small ? 363 : 281, c: muted, size: 16 })] })] })] });
}
