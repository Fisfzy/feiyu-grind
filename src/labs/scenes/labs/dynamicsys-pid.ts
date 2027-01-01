// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/dynamicsys-pid.tsx.
import { advance, drop, finish, type Loop, type LoopPoint,pidLoop, sampleClock } from '../../../core/model/lecture/labs/dynamicsys-pid.js';
import { useMemo } from '../../runtime/index.js';
import { jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { navy,Wire } from './devices-paper.js';
import { num, TimeGrip, VerticalMark } from './dynamicsys-paper.js';
import { Arrow, blue, faint, Guide, muted, paper, Pin, type SceneProps,spot, Tag, teal, useMark, waitingForMark, warm } from './paper.js';
import { Label, Tap } from './step-paper.js';
type Flow = {
    scene: SceneProps;
    s: LoopPoint;
    hide: boolean;
};
function Diagram({ scene, s, hide }: Flow) {
    const { p, zh, trying } = scene, L = p.limit!, guard = p.guard === 1;
    const value = (n: number) => hide ? '?' : num(n);
    const state = !p.ki ? (zh ? '无积分' : 'I off') : guard ? (zh ? '条件积分' : 'Conditional') : (zh ? '一直积分' : 'Standard');
    const update = hide ? '' : !p.ki ? '' : s.held ? (zh ? 'I 暂停' : 'I held') : s.e === 0 ? (zh ? 'I 不变' : 'I steady') : s.e > 0 ? 'I ↑' : 'I ↓';
    const limitX = 341 + 23 * Math.max(-1, Math.min(1, s.v / (2 * L)));
    const limitY = 89 - 12 * s.u / L;
    const time = hide ? drop : s.t;
    const span = Math.max(Math.abs(s.P), Math.abs(s.I), Math.abs(s.D), 1e-12);
    return _jsxs("g", { children: [_jsx(Label, { x: 57, y: 22, width: 107, text: sampleClock(time), size: 18, strong: true, tone: navy, id: "instant" }), _jsx(Label, { x: 177, y: 22, width: 128, size: 16, text: zh ? '各支路电压 V' : 'Signals in V', tone: muted }), _jsxs("g", { ...spot('guard', state), children: [_jsx(Label, { x: 289, y: 22, width: 98, text: state, tone: guard ? teal : navy, size: 16, strong: true }), _jsx("rect", { x: 345, y: 6, width: 40, height: 20, rx: 10, fill: guard ? teal : muted, opacity: guard ? .9 : .45 }), _jsx("circle", { cx: guard ? 375 : 355, cy: 16, r: 7, fill: paper }), trying && _jsx(Tap, { x: 314, y: 17, w: 149, h: 33, label: zh ? '切换条件积分' : 'Toggle conditional integration', control: "guard", value: guard ? 0 : 1, at: "keep" })] }), _jsx(Arrow, { x1: 6, x2: 37, y1: 91, y2: 91, color: blue, width: 2.7 }), _jsx("circle", { cx: 51, cy: 91, r: 13, fill: paper, stroke: navy, strokeWidth: 2.5, ...spot('subtract', 'e = r − yₖ') }), _jsx(Tag, { x: 51, y: 97, strong: true, size: 16, color: navy, children: "Σ" }), _jsx(Tag, { x: 33, y: 82, size: 15, strong: true, color: blue, children: "+" }), _jsx(Tag, { x: 35, y: 119, size: 20, strong: true, color: teal, children: "−" }), _jsx(Tag, { x: 19, y: 46, size: 17, strong: true, color: blue, children: "r" }), _jsx(Label, { x: 17, y: 64, width: 33, size: 17, strong: true, text: num(hide ? 0 : s.r), tone: blue, id: "reference" }), _jsx(Tag, { x: 66, y: 47, size: 17, strong: true, color: navy, children: "e" }), _jsx(Label, { x: 64, y: 64, width: 56, size: 16, strong: true, text: value(s.e), tone: navy, id: "error" }), _jsx(Wire, { d: "M64 91H98V54", tone: navy }), _jsx("circle", { cx: 98, cy: 91, r: 3.8, fill: navy }), _jsx(Wire, { d: "M98 177V128", tone: teal }), ([['P', s.P, 54, blue], ['I', s.I, 91, warm], ['D', s.D, 128, teal]] as const).map(([k, v, y, color]) => {
                const pause = k === 'I' && !hide && s.held;
                const level = 41 * v / span;
                return _jsxs("g", { children: [_jsx(Arrow, { x1: 98, y1: y, x2: 111, y2: y, color: k === 'D' ? teal : navy, width: 2.25 }), _jsxs("g", { ...spot('term' + k, `${k} = ${value(v)} V`), children: [_jsx("rect", { x: 112, y: y - 15, width: 94, height: 30, rx: 5, fill: color, fillOpacity: .06, stroke: color, strokeWidth: pause ? 3 : 1.7, strokeDasharray: pause ? '5 4' : undefined }), _jsx(Tag, { x: 124, y: y + 6, size: 17, strong: true, color: color, children: k }), _jsx(Label, { x: 169, y: y + 5, size: 17, width: 69, strong: true, tone: navy, text: value(v) }), !hide && level !== 0 && _jsx("path", { d: `M159 ${y + 13}h${level}`, stroke: color, strokeWidth: 3.5 })] }), _jsx(Wire, { d: `M206 ${y}H231V91`, width: 2.3 })] }, k);
            }), _jsx("circle", { cx: 231, cy: 91, r: 13, fill: paper, stroke: navy, strokeWidth: 2.4, ...spot('sum', 'v = P + I + D') }), _jsx(Tag, { x: 231, y: 98, size: 20, strong: true, color: navy, children: "+" }), _jsx(Arrow, { x1: 244, x2: 307, y1: 91, y2: 91, color: navy, width: 2.5 }), _jsx(Label, { x: 274, y: 52, width: 66, size: 16, strong: true, text: zh ? '请求 v' : 'v', tone: navy }), _jsx(Label, { x: 274, y: 76, width: 68, size: 17, strong: true, text: value(s.v), tone: navy, id: "request" }), _jsxs("g", { ...spot('limit', `±${L} V`), children: [_jsx("rect", { x: 309, y: 65, width: 64, height: 48, rx: 6, stroke: warm, strokeWidth: 2.3, fill: warm, fillOpacity: .05 }), _jsx(Label, { x: 341, y: 54, width: 78, size: 16, text: `±${num(L)}`, strong: true, tone: warm }), _jsx(Guide, { x: 315, u: 367, y: 89, v: 89, color: faint, dash: false }), _jsx("path", { d: "M317 101H329.5L352.5 77H365", stroke: warm, strokeWidth: 2.7, fill: "none" }), !hide && _jsx("circle", { cx: limitX, cy: limitY, r: 5.5, fill: warm, stroke: paper, strokeWidth: 1.7 })] }), _jsx(Wire, { d: "M373 91H389V177", tone: warm }), _jsx(Arrow, { x1: 389, y1: 177, x2: 303, y2: 177, color: warm, width: 2.8 }), _jsx(Label, { x: 343, y: 135, width: 78, text: zh ? '施加 u' : 'Applied u', tone: warm, size: 16, strong: true }), _jsx(Label, { x: 343, y: 157, width: 73, text: value(s.u), tone: warm, size: 19, strong: true, id: "actuator" }), _jsxs("g", { ...spot('plant', 'G(s) = 1/(s + 1)'), children: [_jsx("rect", { x: 213, y: 160, width: 89, height: 34, rx: 4, stroke: teal, strokeWidth: 2.3, fill: teal, fillOpacity: .06 }), _jsx(Tag, { x: 257, y: 183, size: 18, strong: true, color: teal, children: "1/(s+1)" })] }), _jsx(Wire, { d: "M213 177H51V120", tone: teal }), _jsx(Arrow, { x1: 51, y1: 121, x2: 51, y2: 105, width: 2.6, color: teal }), _jsx("circle", { cx: 98, cy: 177, r: 4, fill: teal }), _jsx(Label, { x: 155, y: 167, width: 108, size: 17, text: `yₖ = ${value(s.sample)}`, tone: teal, strong: true, id: "measured" }), update && _jsx(Label, { x: 147, y: 200, width: 100, size: 16, text: update, tone: warm, strong: true, id: "integrating" }), _jsx(Label, { x: 53, y: 200, width: 94, size: 16, text: hide ? 'h = 0.1 s' : `k = ${s.k}`, tone: muted, id: "sampleIndex" })] });
}
function Traces({ scene, s, a, b, hide }: Flow & {
    a: Loop;
    b: Loop;
}) {
    const { compact, zh, p, counterpart, trying } = scene;
    const L = p.limit!, peak = Math.max(L, counterpart?.limit ?? 0), target = p.target!;
    const l = compact ? 52 : 436, r = compact ? 379 : 622, top = compact ? 234 : 61, bottom = compact ? 294 : 158;
    const hi = hide ? target : Math.max(target, counterpart?.target ?? 0, ...a.rows.map(v => v.sample), ...b.rows.map(v => v.sample));
    const lo = hide ? 0 : Math.min(0, ...a.rows.map(v => v.sample), ...b.rows.map(v => v.sample));
    const u = compact ? 321 : 207, d = compact ? 369 : 275, mid = (u + d) / 2;
    const X = (v: number) => l + v * (r - l) / finish, Y = (y: number) => bottom - (y - lo) * (bottom - top) / (hi - lo);
    const U = (v: number) => mid - (d - u) * v / (2 * peak), x = X(hide ? drop : s.t);
    let response = `M${l} ${Y(0)}`, applied = `M${l} ${U(a.rows[0]!.u)}`;
    for (let i = 0; i <= s.k; i++) {
        const row = a.rows[i]!, span = Math.min(s.t - row.time, .1);
        const end = X(row.time + span);
        if (span > 0)
            response += ` Q${X(row.time + span / 2)} ${Y(row.sample + span * (row.u - row.sample) / 2)} ${end} ${Y(advance(row.sample, row.u, span))}`;
        applied += ` V${U(row.u)}H${end}`;
    }
    const header = compact ? 221 : 31;
    return _jsxs("g", { children: [_jsx(Label, { x: l + (r - l) * .17, y: header, width: compact ? 135 : 93, size: 16, tone: blue, strong: true, text: zh ? '目标 r' : 'Target r' }), _jsx(Label, { x: l + (r - l) * .72, y: header, width: compact ? 173 : 123, size: 17, tone: teal, strong: true, id: "output", text: hide ? 'y = ?' : `y = ${num(s.y)} V` }), [0, 2, 4, 6].map(n => _jsxs("g", { children: [_jsx(Guide, { x: X(n), u: X(n), y: top, v: d, color: faint }), _jsx(Tag, { x: X(n), y: d + (compact ? 23 : 28), size: 16, color: muted, children: n === 6 ? '6 s' : n })] }, n)), _jsx(Guide, { x: l, u: r, y: Y(0), v: Y(0), color: muted, dash: false }), Y(0) - Y(target) > 21 && _jsx(Tag, { x: l - 27, y: Y(0) + 6, size: 16, color: muted, children: "0" }), _jsx(Label, { x: l - 28, y: Y(target) + 5, width: 45, size: 16, text: num(target), tone: blue }), _jsx("path", { d: `M${l} ${Y(target)}H${X(drop)}V${Y(0)}H${r}`, stroke: blue, strokeDasharray: "6 5", strokeWidth: 2.2, fill: "none", ...spot('target', `r · ${target} V`, 'line') }), _jsx("rect", { x: l, y: U(L), width: r - l, height: U(-L) - U(L), fill: warm, fillOpacity: .045 }), [-L, L].map(v => _jsxs("g", { children: [_jsx(Guide, { x: l, u: r, y: U(v), v: U(v), color: faint, dash: false }), peak / L < 1.9 && _jsx(Label, { x: l - 27, y: U(v) + 5, width: 47, size: 16, text: num(v), tone: warm })] }, v)), _jsx(Guide, { x: l, u: r, y: mid, v: mid, color: muted }), _jsx(Label, { x: l - 26, y: mid + 5, width: 45, size: 16, text: "u (V)", tone: warm, strong: true }), _jsx(Guide, { x: x, u: x, y: top - 3, v: d, color: navy, dash: false }), !hide && _jsxs("g", { "data-result": "", children: [_jsx("path", { d: response, fill: "none", stroke: teal, strokeWidth: 3, ...spot('trajectory', 'y(t)', 'line') }), _jsx("path", { d: applied, fill: "none", stroke: warm, strokeWidth: 3, ...spot('applied', 'u(t)', 'line') }), _jsx(Pin, { id: "currentY", x: x, y: Y(s.y), color: teal, word: `y = ${num(s.y, 6)} V` }), _jsx(Pin, { id: "currentU", x: x, y: U(s.u), color: warm, word: `u = ${num(s.u, 6)} V` })] }), _jsx(VerticalMark, { x: X(drop), left: l, right: r, top: u, bottom: d, Y: U, answer: a.rows[20]!.u }), trying && _jsx(TimeGrip, { x: x, y: (u + bottom) / 2, label: zh ? '沿响应曲线改变时间' : 'Scrub both traces', read: px => Math.round((px - l) * finish * 10 / (r - l)) / 10 })] });
}
export function PidClamp(scene: SceneProps) {
    const { p, t, compact, counterpart } = scene, hide = waitingForMark(useMark());
    const a = useMemo(() => pidLoop(p), [p]), b = useMemo(() => counterpart ? pidLoop(counterpart) : a, [a, counterpart]);
    const s = a.at(t);
    return _jsxs("g", { children: [_jsx("g", { transform: compact ? 'translate(0 1)' : 'translate(0 52) scale(.96)', children: _jsx(Diagram, { scene: scene, s: s, hide: hide }) }), !compact && _jsx(Guide, { x: 388, u: 388, y: 30, v: 300, color: faint, dash: false }), _jsx(Traces, { scene: scene, s: s, a: a, b: b, hide: hide })] });
}
