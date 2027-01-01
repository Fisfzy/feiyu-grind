// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/biomol-amino.tsx.
import { aminoAt, aminoFrame, aminoTypes, chargeAt, ionStops } from '../../../core/model/lecture/labs/biomol-amino.js';
import { share, signed } from '../../../core/model/lecture/labs/biomol-curve.js';
import { fmt } from '../../../core/model/lecture/labs/lab-kit.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { ActionWord, axes, coral, Cursor, Dots, Grid, ionColor, Proton } from './biomol-paper.js';
import { VerticalGuess } from './drive-paper.js';
import { Dot, ochre, print, Trace, Txt } from './p18-ink.js';
import { blue, Drag, faint, Guide, ink, muted, paper, poly, type SceneProps,seq, spot, teal, useMark, waitingForMark } from './paper.js';
type State = ReturnType<typeof aminoAt>;
/** 只标一种代表式，不从宏观常数推断同电荷异构体的数量和比例。 */
function Structure({ a, x, y, zh, waiting }: {
    a: State;
    x: number;
    y: number;
    zh: boolean;
    waiting: boolean;
}) {
    const label = waiting ? (zh ? '酸端代表式' : 'Acidic limit') :
        (a.tie ? (zh ? '主型之一' : 'One of two') : (zh ? '主要形态' : 'Main form')) + '  z = ' + signed(a.charge);
    const gly = a.side === 'H';
    return _jsxs("g", { transform: `translate(${x} ${y})`, ...spot('formula', label), children: [_jsxs("g", { stroke: ink, fill: "none", strokeWidth: 2.45, strokeLinecap: "round", children: [_jsx("path", { d: "M-41 0H-16 M0-15V-29 M15 0H37" }), _jsx("path", { d: gly ? 'M0 16V31' : 'M-10 12L-36 31' }), _jsx("path", { d: "M57-11l11-19 M62-8l11-19 M61 6l9 8" })] }), _jsx(Txt, { x: 0, y: 7, text: "C", w: 21, size: 21, bold: true, c: ink }), _jsx(Txt, { x: 0, y: -35, text: "H", w: 22, size: 18, c: ink }), _jsx(Txt, { x: 48, y: 7, text: "C", w: 20, size: 20, bold: true }), _jsx(Txt, { x: 76, y: -33, text: "O", w: 20, size: 20, bold: true, c: print }), _jsx(Txt, { x: -54, y: 7, text: "N", w: 20, size: 20, bold: true, c: print }), _jsx(Txt, { x: -78, y: 7, text: a.amino ? 'H₃' : 'H₂', w: 31, size: 19, bold: true, c: a.amino ? coral : ink }), a.amino && _jsx(Proton, { x: -47, y: -15 }), _jsx(Txt, { x: 78, y: 28, text: "O", w: 19, size: 19, bold: true, c: print }), a.carboxyl ? _jsx(Txt, { x: 95, y: 28, text: "H", w: 20, size: 18, bold: true, c: coral }) : _jsx(Proton, { x: 90, y: 3, sign: -1 }), _jsx(Txt, { x: gly ? 0 : a.side.startsWith('(') ? -48 : -42, y: 52, w: 129, align: gly ? 'middle' : 'start', text: a.side, size: 18, c: gly ? ink : print, bold: true, id: "side" }), _jsx(Txt, { x: 0, y: 78, text: label, size: 15.5, bold: true, w: 191, c: waiting ? muted : ionColor(a.charge) })] });
}
function Mixture({ a, x, y, w, dy, uid, waiting, zh }: {
    a: State;
    x: number;
    y: number;
    w: number;
    dy: number;
    uid: string;
    waiting: boolean;
    zh: boolean;
}) {
    const space = w - 100;
    return _jsxs("g", { transform: `translate(${x} ${y})`, children: [_jsx(Txt, { text: zh ? '电荷态占比' : 'Charge fractions', x: w / 2, y: -22, w: w, size: 15, c: muted }), _jsx(Dots, { id: uid + '-bars', color: paper, size: 3.4 }), a.forms.map(({ charge, part }, i) => {
                const c = ionColor(charge), v = waiting ? '?' : share(part), row = i * dy;
                const title = `z = ${signed(charge)}   ${v}`;
                return _jsxs("g", { transform: `translate(0 ${row})`, ...spot('form-' + i, title), children: [_jsx(Txt, { x: 15, y: 5, w: 32, text: signed(charge), bold: true, c: c, size: 16.5 }), _jsx("rect", { x: 34, y: -6, width: space, height: 12, rx: 3, fill: faint, opacity: .65 }), !waiting && _jsxs("g", { children: [_jsx("rect", { x: 34, y: -6, width: part * space, height: 12, rx: Math.min(3, part * space / 2), fill: c }), _jsx("rect", { x: 34, y: 0, width: part * space, height: 6, fill: `url(#${uid}-bars)` })] }), _jsx(Txt, { x: w, y: 5, text: v, w: 63, align: "end", c: c, bold: true, size: 15.5 })] }, i);
            })] });
}
export function AminoCharge({ p, t, zh, uid, compact, counterpart }: SceneProps) {
    const marker = useMark(), waiting = waitingForMark(marker), a = aminoFrame(p, waiting ? 0 : t), acid = a.acid;
    const target = aminoAt(p.amino!, p.ph!), other = aminoTypes[counterpart?.amino ?? p.amino!]!;
    const hi = Math.max(acid.initial, other.initial), lo = Math.min(acid.initial - acid.pk.length, other.initial - other.pk.length);
    const g = compact ? axes(42, 207, 315, 108, 14, hi, lo) : axes(350, 68, 250, 165, 14, hi, lo);
    const { X, Y } = g;
    const ph = waiting ? target.ph : a.ph;
    const curve = poly(210, f => [X(f * 14), Y(chargeAt(p.amino!, f * 14))]);
    const pos = ionStops(p), left = compact ? 8 : 309, slot = (compact ? 384 : 324) / pos.length;
    const shown = waiting ? '?' : signed(a.net, 4);
    return _jsxs(_Fragment, { children: [_jsx(Txt, { x: compact ? 64 : 144, y: 25, text: acid.name[zh ? 0 : 1], size: 18, w: compact ? 123 : 240, c: print, bold: true, id: "acid" }), _jsx(Txt, { x: compact ? 186 : 374, y: 25, text: `pH ${fmt(ph, 6)}`, size: 18, w: compact ? 114 : 154, c: ochre, bold: true, id: "ph" }), _jsx(Txt, { x: compact ? 321 : 540, y: 25, text: `z̄ = ${shown}`, size: 18, w: compact ? 148 : 180, c: print, bold: true, id: "output" }), _jsx(Structure, { a: a, x: compact ? 103 : 145, y: compact ? 91 : 88, zh: zh, waiting: waiting }), _jsx(Mixture, { a: a, x: compact ? 210 : 16, y: compact ? 78 : 207, w: compact ? 182 : 260, dy: compact ? 86 / (a.forms.length - 1) : 92 / (a.forms.length - 1), uid: uid, waiting: waiting, zh: zh }), _jsx(Grid, { g: g, xt: [0, 2, 4, 6, 8, 10, 12, 14], yt: seq(hi - lo + 1).map(i => lo + i), yf: (n: number) => signed(n), xWidth: 28 }), _jsx(Txt, { x: g.right + 24, y: g.bottom + 21, w: 28, text: "pH", c: muted, size: 15 }), acid.pk.map(v => _jsx(Guide, { x: X(v), u: X(v), y: g.y, v: g.bottom, color: faint, width: 1.55 }, v)), !waiting && _jsxs(_Fragment, { children: [_jsx(Trace, { points: curve, id: "curve", name: zh ? '平均电荷随 pH 变化' : 'Mean charge versus pH', c: blue, width: 2.95 }), _jsx(Dot, { x: X(acid.pi), y: Y(0), c: teal, r: 5.3, open: true, id: "pi", name: 'pI ≈ ' + fmt(acid.pi, 4) }), _jsx(Cursor, { g: g, input: a.ph, value: a.net, label: `pH ${fmt(ph, 6)} · z̄ = ${shown}` }), _jsx(Drag, { cx: X(a.ph), cy: Y(a.net), control: "ph", at: "end", value: g.unX, r: 21, label: zh ? '沿曲线改变 pH' : 'Change pH on the curve' })] }), _jsx(VerticalGuess, { x: X(target.ph), y: g.y, h: g.h, zero: g.zero, unit: g.unit, value: target.net }), pos.map(([key, cn, en, v], i) => {
                const label = key === 'pi' ? 'pI ' + (waiting ? '?' : '≈ ' + fmt(v, 3)) : (zh ? cn : en) + ' ' + v.toFixed(2);
                const x = left + slot * (i + .5), y = compact ? 377 : 294;
                return waiting ? _jsx(Txt, { x: x, y: y, w: slot - 3, text: label, size: 15.5, c: muted }, key) :
                    _jsx(ActionWord, { x: x, y: y, w: slot, value: v, control: "ph", active: v === ph, label: label, c: key === 'pi' ? teal : blue }, key);
            })] });
}
