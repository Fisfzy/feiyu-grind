// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/mathlens-polar.tsx.
import { polarAt } from '../../../core/model/lecture/labs/mathlens-polar.js';
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Knob, measure, mixInk, plum, Prediction, Screen, SumLine, val, type XY } from './mathlens-ink.js';
import { Hatch, ochre, print, Txt } from './p18-ink.js';
import { blue, Drag, Guide, muted, type SceneProps,seq, spot, teal, useMark, waitingForMark } from './paper.js';
import { space } from './plot-paper.js';
// 停在常用刻度时用十进制整格约分。连续播放时保留有效数字，不把临近分数冒充精确值。
function timesPi(n: number, deg: number, r?: number, u?: number, extra = false) {
    if (n === 0)
        return '0';
    const ticks = (v: number) => Math.round(v * 1000);
    const angle = r === undefined;
    if ([deg, r ?? 0, u ?? 0].every(v => ticks(v) / 1000 === v)) {
        const area = ticks(u ?? 0) * (2 * ticks(r ?? 0) + (extra ? ticks(u ?? 0) : 0));
        let a = ticks(deg) * (angle ? 1 : area), b = angle ? 180000 : 360000000000;
        let m = a, k = b;
        while (k) {
            const rest = m % k;
            m = k;
            k = rest;
        }
        a /= m;
        b /= m;
        if (b <= 1440)
            return (a === 1 ? '' : a) + 'π' + (b === 1 ? '' : '/' + b);
    }
    return measure(n, 4) + 'π';
}
type State = ReturnType<typeof polarAt>;
const at = (r: number, a: number): XY => [r * Math.sin(a), -r * Math.cos(a)];
const to = (r: number, a: number, forward = true) => r ? `A${r},${r} 0 0 ${forward ? 1 : 0} ${at(r, a).join(',')}` : 'L0 0';
const arc = (r: number, angle: number) => `M${at(r, -angle).join(',')}${to(r, angle)}`;
// 在每一圈上截出等于内弧的蓝段。余下的斜线部分在右图逐圈等长，恰好拼成三角形。
function Fan({ cx, bottom, scale, a, uid, zh, waiting }: {
    cx: number;
    bottom: number;
    scale: number;
    a: State;
    uid: string;
    zh: boolean;
    waiting: boolean;
}) {
    const { r, h, u, theta } = a, half = theta / 2, inner = r * scale, outer = (r + h) * scale, now = (r + u) * scale;
    const strip = arc(outer, half) + `L${at(inner, half).join(',')}${to(inner, -half, false)}Z`;
    const cut = (rad: number) => inner === 0 ? -half : -half + theta * inner / rad;
    const edge = seq(49).map(i => {
        const rad = inner + (now - inner) * i / 48;
        return at(rad, cut(rad));
    }).join('L');
    const blueArea = `M${edge}${to(now, -half, false)}L${at(inner, -half).join(',')}${to(inner, half)}Z`;
    const remainder = `M${edge}${to(now, half)}Z`;
    const [ax, ay] = at(Math.max(outer + 9, inner + 37), half);
    const [rx, ry] = at(inner, -half);
    return _jsxs("g", { transform: `translate(${cx} ${bottom})`, children: [seq(5).map(i => _jsx("path", { d: arc(outer * (i + 1) / 5, Math.min(1.12, half + .19)), fill: "none", stroke: mixInk(print, 20), strokeDasharray: "1 4", strokeWidth: 1.5 }, i)), [-1, 1].map(d => _jsx("path", { d: `M0 0L${at(d === 1 ? Math.hypot(ax, ay) : outer + 8, d * half).join(',')}`, stroke: muted, strokeDasharray: "5 4", strokeWidth: 1.5 }, d)), _jsx("path", { d: strip, fill: mixInk(blue, 5), stroke: print, strokeWidth: 1.9, ...spot('cell', zh ? '整个环扇形' : 'Whole annular sector') }), !waiting && u > 0 && _jsxs(_Fragment, { children: [inner > 0 && _jsx("path", { d: blueArea, fill: `url(#${uid}-base)`, stroke: blue, ...spot('same-arc', zh ? '每圈与内弧等长的部分' : 'A fixed length on each arc') }), _jsx("path", { d: remainder, fill: `url(#${uid}-extra)`, stroke: ochre, strokeWidth: 1.5, ...spot('longer', zh ? '多出的弧段累积成的面积' : 'Area from extra arc length') }), _jsx("path", { d: arc(now, half), stroke: plum, strokeWidth: 4, fill: "none", ...spot('sweep', (zh ? '扫到的弧长 ' : 'Current arc ') + val(a.arc), 'line') })] }), _jsx("path", { d: `M0 0L${rx} ${ry}`, stroke: blue, strokeWidth: 3 }), _jsx("circle", { r: 3, fill: print }), _jsx(Knob, { x: rx, y: ry }), _jsx(Knob, { x: ax, y: ay, c: teal, diamond: true }), !waiting && _jsxs(_Fragment, { children: [_jsx(Drag, { cx: rx, cy: ry, control: "radius", fixed: true, r: 21, value: (x: number, y: number) => (-x * Math.sin(half) - y * Math.cos(half)) / scale }), _jsx(Drag, { cx: ax, cy: ay, control: "angle", fixed: true, r: 21, value: (x: number, y: number) => Math.atan2(Math.max(0, x), Math.max(0, -y)) * 360 / Math.PI })] })] });
}
export function Polar(scene: SceneProps) {
    const { p, t, zh, uid, compact, counterpart } = scene, { w, h } = space(compact);
    const mark = useMark(), waiting = waitingForMark(mark), a = polarAt(p, waiting ? 0 : t);
    const other = counterpart ? polarAt(counterpart, 6) : a;
    const maxR = Math.max(a.r + a.h, other.r + other.h), maxAngle = Math.max(a.theta, other.theta);
    const bottom = h - 131, cx = w * .248, left = w * .545, right = w - 23;
    const scale = Math.min((bottom - 67) / maxR, (cx - 14) / Math.sin(maxAngle / 2) / maxR, (bottom - 86) / Math.max(.01, a.r, other.r));
    const maxU = Math.max(a.h, other.h), scaleX = (right - left) / maxU;
    const scaleY = (bottom - 70) / Math.max((a.r + a.h) * a.theta, (other.r + other.h) * other.theta);
    const end = left + a.h * scaleX, x = left + a.u * scaleX;
    const base = bottom - a.inner * scaleY, tip = bottom - (a.r + a.h) * a.theta * scaleY, y = bottom - a.arc * scaleY;
    const radians = timesPi(a.deg / 180, a.deg);
    const labels = zh ? ['内弧 × 宽', '多出的面积', '已扫面积'] : ['Inner arc × u', 'Extra area', 'Area swept'];
    return _jsxs("g", { "data-mathlens": "polarcell", children: [_jsx(Screen, { id: uid + '-base' }), _jsx(Hatch, { id: uid + '-extra', c: ochre, step: 7, tilt: 40 }), _jsx(Txt, { x: w * .247, y: 24, w: w * .48, size: 19, c: print, bold: true, text: `r = ${val(a.r)},  Δr = ${val(a.h)}`, id: "radii" }), _jsx(Txt, { x: w * .753, y: 24, w: w * .47, size: 18, c: teal, bold: true, text: `Δθ = ${val(a.deg)}° ${radians.startsWith('≈') ? '' : '= '}${radians}`, id: "angle" }), _jsx(Fan, { cx: cx, bottom: bottom, scale: scale, a: a, uid: uid, zh: zh, waiting: waiting }), _jsx(Txt, { x: cx, y: bottom + 27, w: w * .47, c: plum, size: 17, bold: true, text: waiting ? (zh ? '从内沿扫到外沿' : 'Sweep outwards') : (zh ? '已扫宽度 ' : 'Swept ') + 'u = ' + val(a.u), id: "width" }), _jsx(Txt, { x: (left + right) / 2, y: 52, w: w * .483, c: plum, size: 17, bold: true, text: waiting ? (zh ? '弧长' : 'Arc length') : (zh ? '弧长 ' : 'Arc ') + '(r+u)Δθ' + (a.arc ? '≈' : '=') + val(a.arc), id: "arc" }), seq(5).map(i => _jsx(Guide, { x: left, u: right, y: bottom - (bottom - 70) * i / 4, v: bottom - (bottom - 70) * i / 4, color: mixInk(print, 21), width: 1 }, i)), _jsx("path", { d: `M${left} 64V${bottom}H${right + 8}`, fill: "none", stroke: print, strokeWidth: 1.8 }), _jsx("path", { d: `M${left} 62l-4 8h8Z M${right + 10} ${bottom}l-8 -4v8Z`, fill: print }), _jsx(Txt, { x: left, y: bottom + 27, w: 66, c: blue, size: 17, text: "u = 0" }), _jsx(Txt, { x: right - 25, y: bottom + 27, w: 88, size: 17, c: print, text: val(maxU, 5) }), !waiting && _jsxs(_Fragment, { children: [_jsx("path", { d: `M${left} ${base}L${end} ${tip}V${bottom}`, fill: "none", stroke: print, strokeWidth: 1.8, strokeDasharray: "5 4" }), _jsx("rect", { x: left, y: base, width: x - left, height: bottom - base, fill: `url(#${uid}-base)`, stroke: blue, strokeWidth: 1.5, ...spot('rectangle', zh ? '按内弧算出的矩形面积' : 'Rectangle using inner arc') }), _jsx("path", { d: `M${left} ${base}L${x} ${y}V${base}Z`, stroke: ochre, fill: `url(#${uid}-extra)`, strokeWidth: 1.7, ...spot('triangle', zh ? '弧长多出的三角形' : 'Triangle of added arc length') }), _jsx("path", { d: `M${x} ${bottom}V${y}`, stroke: plum, strokeWidth: 3.5 }), _jsx(Knob, { x: x, y: y, c: plum }), _jsx(Drag, { cx: x, cy: y, control: "time", value: (px: number) => 6 * (px - left) / (end - left), label: zh ? '沿半径扫过圆弧' : 'Sweep through the radii' })] }), mark ? _jsx(Prediction, { w: w, h: h, answer: a.ratio }) : _jsx(SumLine, { w: w, h: h, items: [
                    { label: labels[0]!, text: timesPi(a.rectangle, a.deg, a.r, a.u), color: blue, id: 'inner-area' },
                    { label: labels[1]!, text: timesPi(a.extra, a.deg, 0, a.u, true), color: ochre, id: 'extra-area' },
                    { label: labels[2]!, text: timesPi(a.ratio, a.deg, a.r, a.u, true), color: print, id: 'total-area' },
                ] })] });
}
