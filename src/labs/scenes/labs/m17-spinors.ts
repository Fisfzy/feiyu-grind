// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-spinors.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {turn} from "../../../core/model/lecture/labs/constructions-rotation.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,Drag,faint,Guide,ink,MathLine,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {Axes,plane,space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
const orders = ['XY', 'YX', 'XX'];
const gold = 'var(--lab-ochre)';
const texNum = (v: number, n: number) => digits(v, n).replace(/e(-?\d+)/, '\\cdot 10^{$1}');
// 乘积按从左到右的书写顺序展开。画的是单位转轴，逆元翻转轴向，半角不变。
function Factors({ first, second, q, t, w, h, compact, zh }: {
    first: string;
    second: string;
    q: number;
    t: number;
    w: number;
    h: number;
    compact: SceneProps['compact'];
    zh: boolean;
}) {
    const cy = compact ? 213 : 185, r = compact ? 24 : 17, row = [first, second, first, second];
    const half = q * Math.PI / 360, c = texNum(Math.cos(half), 7), s = texNum(Math.sin(half), 7);
    const action = zh ? '把四项相乘  →' : 'Multiply the four factors  →';
    return _jsxs("g", { children: [_jsx(MathLine, { "x": w / 2, "y": compact ? 136 : 123, "w": w - 14, "h": 25, "size": 16, "math": "q=(c,s\\hat n),\\quad c=\\cos(\\varepsilon/2),\\quad s=\\sin(\\varepsilon/2)" }), row.map((v, j) => {
                const cx = (j + .5) * w / 4, sgn = j < 2 ? 1 : -1, horizontal = v === 'X';
                const label = v + (j < 2 ? '' : '⁻¹'), axis = (j < 2 ? '+' : '−') + v.toLowerCase();
                const col = j <= t ? (j < 2 ? blue : teal) : muted;
                return _jsxs("g", { "key": j, ...spot('factor' + j, label + ' · ' + axis), children: [_jsx(Tag, { "x": cx, "y": cy - r - 11, "size": 17, "color": col, "strong": j <= t, children: label }), _jsx("circle", { "cx": cx, "cy": cy, "r": r, "stroke": faint, "fill": "none", "strokeWidth": 1.7 }), _jsx(Guide, { "x": cx - r, "y": cy, "u": cx + r, "v": cy, "color": faint }), _jsx(Guide, { "x": cx, "y": cy - r, "u": cx, "v": cy + r, "color": faint }), _jsx(Arrow, { "x1": cx, "y1": cy, "x2": cx + (horizontal ? r * sgn : 0), "y2": cy - (horizontal ? 0 : r * sgn), "color": col, "width": 2.8 }), _jsx(Tag, { "x": cx, "y": cy + r + 18, "size": 16, "color": col, children: axis }), j > 0 && _jsx(Tag, { "x": cx - w / 8, "y": cy + 6, "size": 19, "color": muted, children: "\u00B7" })] });
            }), _jsx(MathLine, { "x": w / 2, "y": compact ? 292 : 241, "w": w - 14, "h": 27, "size": 16, "math": 'c=' + c + '\\qquad s=' + s }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 58 : 46), "width": w - 14, "size": 17, "tone": blue, "strong": true, "text": action }), _jsx(Tap, { "x": w / 2, "y": h - (compact ? 63 : 51), "w": w * .74, "h": 32, "label": action, "control": "time", "value": 4 })] });
}
// 只给 ε>0 的点取值。靠轴的空心点标极限，换顺序后两个实测值绕横轴互换。
function Loop({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = turn(p, t), i = p.order!, q = p.epsilon!;
    const first = i === 1 ? 'Y' : 'X', second = i === 0 ? 'Y' : 'X', made = t >= 4;
    const range = Math.max(60, q, counterpart?.epsilon ?? 0), g = plane(w, h, 0, range, -1.18, 1.18, { top: compact ? 124 : 110, left: 77, right: 39, bottom: compact ? 107 : 90 });
    const { X, Y } = g;
    return _jsxs("g", { children: [_jsx(Options, { "x": 6, "y": 64, "w": w - 12, "control": "order", "selected": i, "items": orders }), _jsx(MathLine, { "x": w * .24, "y": compact ? 97 : 94, "w": w * .46, "h": 30, "math": first + second + first + '^{-1}' + second + '^{-1}', "size": 18 }), _jsx("g", { ...spot('z', made ? 'q_z = ' + digits(a.loop[3], 7) : 'ε = ' + digits(q, 6) + '°'), children: _jsx(MathLine, { "x": w * .744, "y": compact ? 97 : 94, "w": w * .49, "h": 28, "size": 16, "math": made ? 'q_z=' + texNum(a.loop[3], 7) : '\\varepsilon=' + texNum(q, 6) + '^\\circ' }) }), made ? _jsxs("g", { children: [_jsx(Axes, { "g": g, "xs": [0, range / 2, range], "x": "\u03B5\u00B0", "y": "" }), [1, 0, -1].map((n, j) => {
                        const k = [0, 2, 1][j]!, on = k === i;
                        return _jsxs("g", { "key": k, children: [n !== 0 && _jsx(Guide, { "x": g.l, "u": g.r, "y": Y(n), "v": Y(n), "color": faint }), _jsx(Tag, { "x": 20, "y": Y(n) + 5, "size": 15, "color": on ? blue : muted, "strong": on, children: orders[k] }), _jsx(Tag, { "x": 52, "y": Y(n) + 5, "size": 15, "color": on ? blue : muted, children: n === 1 ? '+1' : n })] });
                    }), _jsx(Guide, { "x": X(q), "y": g.t, "u": X(q), "v": g.b, "color": muted }), [0, 1, 2].map(k => {
                        const on = i === k, col = on ? blue : muted;
                        const values = seq(121).map(j => {
                            const eps = Math.max(.0001, j * range / 120);
                            return X(eps) + ',' + Y(turn({ ...p, order: k, epsilon: eps }, t).ratio);
                        });
                        const hint = k === 0 ? 1 : k === 1 ? -1 : 0;
                        return _jsxs("g", { "key": k, ...spot('curve' + k, orders[k] + ' → ' + hint, 'line'), children: [_jsx("polyline", { "points": values.join(' '), "stroke": col, "strokeWidth": on ? 3.2 : 1.5, "strokeDasharray": on ? undefined : '5 5', "fill": "none" }), _jsx("circle", { "cx": g.l, "cy": Y(hint), "r": 5, "fill": paper, "stroke": col, "strokeWidth": 2 })] });
                    }), _jsx(Pin, { "x": X(q), "y": Y(a.ratio), "color": blue, "id": "ratio", "word": digits(a.ratio, 9), "outline": true, "r": 6 }), _jsx(Drag, { "cx": X(q), "cy": Y(a.ratio), "r": 21, "control": "epsilon", "value": g.u, "fixed": true, "at": "keep" }), _jsx("g", { ...spot('estimate', 'ε = ' + digits(q, 6) + '° · 2q_z/ε² = ' + digits(a.ratio, 9)), children: _jsx(MathLine, { "x": w / 2, "y": compact ? h - 61 : h - 47, "w": w - 12, "size": 16, "h": 29, "math": '\\varepsilon=' + texNum(q, 6) + '^\\circ\\qquad 2q_z/\\varepsilon^2=' + texNum(a.ratio, 9) }) })] }) : _jsx(Factors, { "first": first, "second": second, "q": q, "t": t, "w": w, "h": h, "compact": compact, "zh": zh }), [.5, 15, 60].map((v, j) => {
                const x = w * (j + .5) / 3;
                return _jsxs("g", { "key": v, children: [_jsx(Tag, { "x": x, "y": h - 13, "size": 16, "strong": v === q, "color": v === q ? blue : muted, children: v + '°' }), _jsx(Tap, { "x": x, "y": h - 17, "w": w / 3 - 1, "h": 34, "value": v, "label": 'ε = ' + v + '°', "control": "epsilon" })] });
            })] });
}
function Arc({ cx, cy, r, angle, color }: {
    cx: number;
    cy: number;
    r: number;
    angle: number;
    color: string;
}) {
    const d = angle % (Math.PI * 2), x = cx + r * Math.cos(d), y = cy - r * Math.sin(d);
    return _jsxs("g", { children: [Math.abs(angle) >= Math.PI * 2 && _jsx("circle", { "cx": cx, "cy": cy, "r": r, "stroke": color, "opacity": .45, "fill": "none", "strokeWidth": 2 }), Math.abs(d) > .00001 && _jsx("path", { "d": 'M' + (cx + r) + ' ' + cy + ' A' + r + ' ' + r + ' 0 ' + (Math.abs(d) > Math.PI ? 1 : 0) + ' ' + (d > 0 ? 0 : 1) + ' ' + x + ' ' + y, "fill": "none", "stroke": color, "strokeWidth": 2.4 })] });
}
export function Spinors(props: SceneProps) {
    const { p, t, zh, compact } = props, { w, h } = space(compact), a = turn(p, t);
    const y = compact ? 136 : 123, r = compact ? 64 : 57, angle = t * p.angle! / 8;
    const l = compact ? 171 : 226, right = w - 29, z = compact ? 282 : 237;
    const X = (c: number) => l + (1 + c) * (right - l) / 2, col = a.plus === 0 ? warm : teal;
    const legend = zh ? '未转参考 +1' : 'Reference +1';
    return _jsxs("g", { children: [_jsx(Options, { "x": 4, "y": 23, "w": w - 8, "control": "mode", "selected": p.mode!, "items": zh ? ['空间和相位', '小转动的交换子'] : ['Space and phase', 'Commutator'] }), p.mode ? _jsx(Loop, { ...props }) : _jsxs("g", { children: [[false, true].map((phase, i) => {
                        const x = (phase ? .72 : .229) * w, u = x + r * (phase ? a.c : a.x), v = y - r * (phase ? -a.s : a.y);
                        const color = phase ? teal : blue, deg = phase ? -angle / 2 : angle;
                        return _jsxs("g", { "key": i, ...spot('phase' + i, (phase ? 'SU(2) ' : 'SO(3) ') + digits(deg, 8) + '°'), children: [_jsx(Label, { "x": x, "y": compact ? 57 : 52, "width": w * .438, "size": 17, "tone": color, "strong": true, "text": phase ? (zh ? '旋量相位' : 'Spinor phase') : (zh ? '空间角 θ' : 'Space angle θ') }), _jsx("circle", { "cx": x, "cy": y, "r": r, "stroke": faint, "fill": "none", "strokeWidth": 2 }), _jsx(Guide, { "x": x - r, "u": x + r, "y": y, "v": y, "color": muted }), _jsx(Guide, { "x": x, "y": y - r, "u": x, "v": y + r, "color": faint, "dash": false }), _jsx(Arc, { "cx": x, "cy": y, "r": r * .79, "angle": a.theta * (phase ? -.5 : 1), "color": color }), phase && _jsxs("g", { ...spot('reference', legend, 'line'), children: [_jsx(Arrow, { "x1": x, "y1": y, "x2": x + r, "y2": y, "color": gold, "dashed": true, "width": 3.1 }), _jsx("circle", { "cx": x + r, "cy": y, "r": 8.5, "fill": "none", "stroke": gold, "strokeWidth": 2.5 }), _jsx(Tag, { "x": x + r + 22, "y": y + 6, "size": 16, "color": ink, children: "+1" }), _jsx(Guide, { "x": u, "y": v, "u": u, "v": y, "color": teal, "width": 1.7 })] }), _jsx(Arrow, { "x1": x, "y1": y, "x2": u, "y2": v, "color": color, "width": 3.7 }), _jsx("circle", { "cx": x, "cy": y, "r": 3, "fill": color }), _jsx(Label, { "x": x, "y": compact ? 224 : 202, "width": w * .43, "text": digits(deg, 8) + '°', "tone": color, "strong": true, "size": 18 })] });
                    }), _jsx(Guide, { "x": l, "u": right, "y": z, "v": z, "color": faint, "width": 8, "dash": false }), a.plus > 0 && _jsx("path", { "d": 'M' + l + ' ' + z + ' H' + X(a.c), "stroke": teal, "strokeWidth": 7, "strokeLinecap": "butt" }), [-1, 0, 1].map(n => _jsxs("g", { "key": n, children: [_jsx(Guide, { "x": X(n), "u": X(n), "y": z - 8, "v": z + 8, "dash": false, "color": muted }), _jsx(Tag, { "x": X(n), "y": z - 13, "color": muted, "size": 15, children: n === 1 ? '+1' : n }), _jsx(Tag, { "x": X(n), "y": z + 26, "color": muted, "size": 15, children: (n + 1) * 50 + '%' })] })), _jsx(Pin, { "x": X(a.c), "y": z, "r": 6.5, "color": col, "outline": true, "id": "phase", "word": 'Re = ' + digits(a.c, 6) + ' · P(+) = ' + digits(a.plus * 100, 6) + '%' }), _jsx(Label, { "x": l * .438, "y": z - 12, "width": l * .86, "size": 16, "text": (zh ? '实部  ' : 'Re  ') + digits(a.c, 6), "tone": teal, "id": "real", "strong": true }), _jsx(Label, { "x": l * .438, "y": z + 25, "width": l * .86, "size": 16, "text": (zh ? '同相出口 ' : '+ port ') + digits(a.plus * 100, 6) + '%', "tone": col, "strong": true, "id": "plus" }), _jsx(Guide, { "x": compact ? 33 : 213, "y": compact ? 342 : 83, "u": compact ? 67 : 243, "v": compact ? 342 : 83, "color": gold, "width": 2.6 }), _jsx(Label, { "x": compact ? 132 : 298, "y": compact ? 347 : 88, "width": compact ? 124 : 99, "size": 15, "text": legend }), _jsx(MathLine, { "x": compact ? 291 : 302, "y": compact ? 341 : 131, "w": 195, "h": 29, "math": "P_+=(1+\\cos(\\theta/2))/2", "size": 16 }), p.angle !== 0 && seq(5).map(i => {
                        const x = w * (.1 + i * .2), label = digits(i * p.angle! / 4, 7) + '°';
                        return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": x, "y": h - 12, "width": w * .194, "text": label, "size": 16, "tone": t === i * 2 ? blue : muted, "strong": t === i * 2 }), _jsx(Tap, { "x": x, "y": h - 17, "h": 34, "w": w * .194, "control": "time", "value": i * 2, "label": label })] });
                    })] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */