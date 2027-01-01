// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/biomol-enzyme-art.tsx.
import { share } from '../../../core/model/lecture/labs/biomol-curve.js';
import type { rateFrame } from '../../../core/model/lecture/labs/biomol-enzyme.js';
import { fmt } from '../../../core/model/lecture/labs/lab-kit.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Dots, leaf, sky, violet } from './biomol-paper.js';
import { print, Txt } from './p18-ink.js';
import { blue, faint, ink, muted, paper, spot, teal } from './paper.js';
// Symbols encode species composition. Only ES has the product arrow.
const body = 'M-18-8Q-19-17-10-17L-3-9Q0-6 3-9L10-17C20-19 23-7 18-1Q25 6 16 13Q13 22 3 17Q-5 24-11 16Q-23 16-19 6Q-25-2-18-8Z';
function Enzyme({ uid, es, blocked }: {
    uid: string;
    es: boolean;
    blocked: boolean;
}) {
    return _jsxs("g", { children: [_jsx("path", { d: body, stroke: print, strokeWidth: 2.1, fill: sky }), _jsx("path", { d: "M-18-7Q-19 8-8 9T18 0Q25 6 16 13Q13 22 3 17Q-5 24-11 16Q-23 16-19 6Q-25-2-18-7Z", fill: `url(#${uid}-enzyme)` }), _jsx("path", { d: "M-14-8q-4 9 4 10q7-1 7 6t9 3M13-10q4 5-1 9t0 7", stroke: print, opacity: .67, strokeWidth: 1.45, fill: "none" }), _jsx("path", { d: "M-15-9q1-4 4-4M-8 12q2 3 6 2", stroke: paper, strokeWidth: 2.6, fill: "none" }), es && _jsxs("g", { children: [_jsx("path", { d: "M-9-21Q0-30 9-21L1-12Q0-11-1-12Z", stroke: print, strokeWidth: 1.8, fill: leaf }), _jsx("path", { d: "M-4-21Q-2-23 1-22", stroke: "#fff", strokeWidth: 1.6, fill: "none" })] }), blocked && _jsxs("g", { transform: "translate(-13 12) rotate(-20)", children: [_jsx("rect", { x: -7, y: -7, width: 14, height: 14, rx: 3, fill: violet, stroke: print, strokeWidth: 1.5 }), _jsx("path", { d: "M-4-2h8M-4 2h8", stroke: paper, strokeWidth: 1.7 })] })] });
}
function Form({ x, y, label, value, uid, enabled, zh }: {
    x: number;
    y: number;
    label: 'E' | 'ES' | 'EI' | 'ESI';
    value: number | undefined;
    uid: string;
    enabled: boolean;
    zh: boolean;
}) {
    const output = value === undefined ? '?' : share(value);
    const c = label === 'ES' ? teal : label.includes('I') ? violet : blue;
    return _jsxs("g", { transform: `translate(${x} ${y})`, ...spot(label.toLowerCase(), label + ' ' + output), "data-form": label, "data-enzyme-share": value, children: [_jsx("g", { opacity: enabled ? 1 : .28, children: _jsx(Enzyme, { uid: uid, es: label.includes('S'), blocked: label.includes('I') }) }), _jsxs("g", { transform: "translate(61 0)", children: [_jsx(Txt, { x: 0, y: -6, w: 65, text: label, size: 16, c: enabled ? c : muted, bold: true }), _jsx(Txt, { x: 0, y: 11, w: 63, text: enabled ? output : zh ? '无此态' : 'Absent', size: 14.8, c: enabled ? ink : muted }), _jsx("rect", { x: -29, y: 16, width: 58, height: 4, rx: 2, fill: faint }), value !== undefined && value > 0 && _jsx("rect", { x: -29, y: 16, width: 58 * value, height: 4, rx: 1, fill: c })] })] });
}
function Exchange({ x, y, len, vertical = false, open = true }: {
    x: number;
    y: number;
    len: number;
    vertical?: boolean;
    open?: boolean;
}) {
    return _jsx("g", { transform: `translate(${x} ${y}) rotate(${vertical ? 90 : 0})`, stroke: open ? print : muted, fill: "none", strokeWidth: 1.65, children: open ? _jsx("path", { d: `M0-3H${len}l-6-4 M${len} 3H0l6 4` }) :
            _jsx("path", { d: `M0 0h${len / 2 - 6}m12 0H${len} M${len / 2 - 3}-3l6 6m0-6-6 6`, opacity: .74 }) });
}
export function EnzymeMap({ a, compact, zh, alpha, prime, waiting, uid }: {
    a: ReturnType<typeof rateFrame>;
    compact: boolean;
    zh: boolean;
    alpha: number;
    prime: number;
    waiting: boolean;
    uid: string;
}) {
    const x = compact ? 34 : 26, other = compact ? 207 : 176, y = compact ? 58 : 74, below = compact ? 137 : 187;
    const start = x + 99, end = other - 28, product = compact ? 342 : 296;
    const shareOf = (v: number) => waiting ? undefined : v;
    return _jsxs(_Fragment, { children: [_jsx(Dots, { id: uid + '-enzyme', size: 3.25 }), _jsx(Form, { x: x, y: y, label: "E", value: shareOf(a.e), enabled: true, uid: uid, zh: zh }), _jsx(Form, { x: other, y: y, label: "ES", value: shareOf(a.es), enabled: true, uid: uid, zh: zh }), _jsx(Form, { x: x, y: below, label: "EI", value: shareOf(a.ei), enabled: alpha > 1, uid: uid, zh: zh }), _jsx(Form, { x: other, y: below, label: "ESI", value: shareOf(a.esi), enabled: prime > 1, uid: uid, zh: zh }), _jsx(Exchange, { x: start, y: y, len: end - start }), _jsx(Txt, { x: (start + end) / 2, y: y - 13, w: 42, size: 15, bold: true, c: print, text: "+ S" }), ([[x, alpha, 'α'], [other, prime, 'α′']] as const).map(([left, factor, sym]) => {
                const open = factor > 1;
                const close = alpha !== prime && fmt(alpha, 4) === fmt(prime, 4);
                const actual = fmt(factor, close ? 7 : 4);
                const condition = sym + (Number(actual) === factor ? ' = ' : ' ≈ ') + actual;
                return _jsxs("g", { ...spot(sym === 'α' ? 'alpha' : 'prime', sym + ' = ' + factor), children: [_jsx(Exchange, { x: left, y: y + 26, len: below - y - 56, open: open, vertical: true }), _jsx(Txt, { x: left + (compact ? 80 : 70), y: (y + below) / 2 + 4, w: compact ? 144 : 128, text: (open ? '+ I · ' : '') + (actual.length > 6 ? condition.replaceAll(' ', '') : condition), c: open ? violet : muted, size: 15, bold: open })] }, sym);
            }), _jsxs("g", { opacity: !waiting && a.s === 0 ? .42 : 1, ...spot('product', zh ? 'ES 生成产物并释放 E' : 'ES releases product and free E'), children: [_jsx("path", { d: `M${other + 99} ${y}H${product - 9}`, stroke: teal, strokeWidth: waiting ? 2 : 1.6 + 5 * a.es, fill: "none" }), _jsx("path", { d: `M${product} ${y}l-11-6v12Z`, fill: teal }), _jsx(Txt, { x: product + 24, y: y + 6, w: 42, size: 16.5, c: teal, text: "E + P", bold: true })] })] });
}
