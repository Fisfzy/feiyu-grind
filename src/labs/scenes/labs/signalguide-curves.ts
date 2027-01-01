// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/signalguide-curves.tsx.
import { clamp } from '../../../core/model/lecture/labs/lab-kit.js';
import { guideTime, type qualitative } from '../../../core/model/lecture/labs/signalguide-guide.js';
import { sine } from '../../../core/model/lecture/labs/signalguide-half.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { navy } from './devices-paper.js';
import { Txt } from './p18-ink.js';
import { Arrow, blue, Drag, Guide, muted, Pin, spot, teal, warm } from './paper.js';
import { Grip } from './signalguide-circuit.js';
import { Polarity } from './signalguide-loop.js';
type Props = {
    a: ReturnType<typeof qualitative>;
    zh: boolean;
    small: boolean;
    edit: boolean;
};
// Invert the descending half-period between the two marked extrema. This
// parameter is a drag coordinate only, never a voltage, current or gain.
export const driveTime = (u: number) => guideTime(3 - 3 * Math.asin(clamp(u, -1, 1)) / Math.PI);
export function IdealCharacteristic({ a, zh, small, edit }: Props) {
    const ox = small ? 220 : 480, oy = small ? 325 : 205, top = small ? 231 : 54, left = small ? 35 : 348, right = small ? 374 : 616;
    const height = oy - top - 32, span = ox - left - 25;
    const u = sine(a.at), x = ox + span * Math.min(0, u), y = oy - height * Math.max(0, u);
    const active = a.zero ? navy : a.pos ? teal : warm;
    const drag = zh ? '沿两段直线拖动，改变电源方向' : 'Drag along the two branches to reverse the supply';
    return _jsxs("g", { "data-curve": "ideal-diode", children: [_jsx(Arrow, { x1: left, y1: oy, x2: right, y2: oy, color: navy, width: 1.8 }), _jsx(Arrow, { x1: ox, y1: oy + 24, x2: ox, y2: top, color: navy, width: 1.8 }), _jsx(Txt, { x: ox - 38, y: top + 13, text: "iD", w: 35, c: navy, bold: true }), _jsx(Txt, { x: right - 4, y: oy + 22, text: "uD", w: 38, c: navy, bold: true }), _jsx(Txt, { x: ox + 32, y: oy + 23, text: "O", w: 20, size: 15, c: muted }), _jsxs("g", { ...spot('blocking', zh ? '反向截止，电流为零' : 'No reverse current'), children: [_jsx("path", { "data-branch": "blocking", d: `M${left} ${oy}H${ox}`, fill: "none", stroke: warm, strokeWidth: u < 0 ? 4.7 : 3 }), _jsx(Txt, { x: (ox + left) / 2, y: oy - 34, text: "iD = 0", c: warm, size: 18, w: span - 7, bold: u < 0 })] }), _jsxs("g", { ...spot('conducting', zh ? '正向导通，压降为零' : 'Zero forward voltage'), children: [_jsx("path", { "data-branch": "conducting", d: `M${ox} ${oy}V${top + 10}`, fill: "none", stroke: teal, strokeWidth: a.pos ? 4.7 : 3 }), _jsx(Txt, { x: ox + 68, y: (oy + top) / 2 + 6, text: "uD = 0", c: teal, size: 18, w: 101, bold: a.pos })] }), _jsx(Pin, { id: "ideal-point", word: a.state, x: x, y: y, r: 6.4, color: active }), edit && _jsxs(_Fragment, { children: [_jsx(Grip, { x: x, y: y, vertical: a.pos, c: navy }), _jsx(Drag, { cx: x, cy: y, fixed: true, control: "time", r: 22, label: drag, value: (px, py) => driveTime((ox > px ? (px - ox) / span : 0) + (oy > py ? (oy - py) / height : 0)) })] }), _jsx(Polarity, { x: small ? 200 : 483, y: small ? 387 : 290, kind: "drive", sign: a.sign, zh: zh })] });
}
// The plot and scope sample the same phase. Each axis is normalized in
// modes 2 and 4, so only the slope's sign is meaningful without resistances.
export function Transfer({ a, small, zh, edit }: Props) {
    const ox = small ? 64 : 66, oy = small ? 288 : 264, d = a.mode === 2 ? -1 : 1;
    const u = sine(a.at), x = ox + 28 * u, y = oy - d * 28 * u;
    const word = a.mode === 6 ? (zh ? '单位增益' : 'Unity gain') :
        d < 0 ? (zh ? '负斜率' : 'Slope < 0') : (zh ? '正斜率' : 'Slope > 0');
    const up = zh ? '输出随输入升高' : 'Output rises with input';
    const down = zh ? '输入升高，输出降低' : 'Output falls as input rises';
    return _jsxs("g", { ...spot('transfer', d < 0 ? down : up), "data-slope": d, "data-unity": a.mode === 6 || undefined, children: [_jsx(Arrow, { x1: ox - 43, x2: ox + 46, y1: oy, y2: oy, color: navy, width: 1.5 }), _jsx(Arrow, { x1: ox, x2: ox, y1: oy + 41, y2: oy - 45, color: navy, width: 1.5 }), _jsx(Txt, { x: ox + 47, y: oy + (d < 0 ? -9 : 17), text: "uᵢ", w: 23, size: 16, c: blue, bold: true }), _jsx(Txt, { x: ox - d * 16, y: oy - 40, text: "uₒ", w: 27, size: 16, c: teal, bold: true }), _jsx("path", { "data-linear": "", d: `M${ox - 35} ${oy + d * 35}L${ox + 35} ${oy - d * 35}`, stroke: teal, strokeWidth: 2.8, fill: "none" }), !a.zero && _jsxs(_Fragment, { children: [_jsx(Guide, { x: x, u: x, y: oy, v: y, color: blue }), _jsx(Guide, { x: ox, u: x, y: y, v: y, color: teal })] }), _jsx(Pin, { id: "transfer-point", word: a.state, x: x, y: y, color: blue, r: 5.2 }), edit && _jsx(Drag, { cx: x, cy: y, fixed: true, control: "time", r: 18, label: zh ? '沿传输线拖动' : 'Drag along the transfer line', value: px => driveTime((px - ox) / 28) }), _jsx(Txt, { x: small ? 65 : 231, y: small ? 364 : 302, text: word, size: 16, w: small ? 124 : 181, c: teal, bold: true })] });
}
