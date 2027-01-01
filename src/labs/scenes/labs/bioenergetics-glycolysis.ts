// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bioenergetics-glycolysis.tsx.
import { glycolysisAt } from '../../../core/model/lecture/labs/bioenergetics-transfer.js';
import { jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { azure, Carbon, Counter, keyline, mix, Phosphate, Print, Rail, shaft, slate, smooth, Ticket, wash } from './bioenergetics-ink.js';
import type { SceneProps } from './paper.js';
import { blue, faint, ink, muted, seq, spot, Tag, teal, useMark, waitingForMark, warm } from './paper.js';
type Sugar = ReturnType<typeof glycolysisAt>;
type Position = {
    x: number;
    y: number;
};
function branch(x: number, y: number, sign: number, d: number, gap: number, opened: number) {
    const mid = x + gap * sign * opened;
    const cy = y + sign * 1.5 * d * (1 - opened);
    // 第三个碳外的一枚 P 来自前半段。另一端的 P 在两条支路氧化时由游离磷酸提供。
    const at = (index: number): Position => ({ x: mid + sign * (index === 1 ? -1 : 1) * d * .315, y: cy + sign * (index - 1) * d });
    return { mid, cy, at };
}
function Branch({ a, x, y, sign, gap, d, opened, wait, zh, id }: {
    a: Sugar;
    x: number;
    y: number;
    sign: number;
    gap: number;
    d: number;
    opened: number;
    wait: boolean;
    zh: boolean;
    id: string;
}) {
    const { mid, cy, at } = branch(x, y, sign, d, gap, opened);
    const start = at(0), end = at(2), outer = at(3), inner = at(-1);
    const before = sign === -1 ? 0 : 1, t = a.t;
    const load = smooth(t - before);
    const pick = smooth(t - 3);
    const payout = smooth(t - 4), finish = smooth(t - 5);
    const r = Math.min(11.8, d * .404);
    const angle = sign * 9;
    const grant = t >= 4 && t < 6;
    const leaving = t < 5 ? payout : finish;
    const depot = { x: mid, y: y + 2.9 * d };
    const pos = (from: Position, to: Position, p: number, bend: number): Position => ({
        x: mix(from.x, to.x, p) + Math.sin(p * Math.PI) * bend, y: mix(from.y, to.y, p),
    });
    const source = { x: x + sign * Math.max(d * 1.85, Math.min(85, gap)), y: y + sign * .55 * d };
    const old = t < 5 ? pos(source, outer, load, sign * d * .5) : pos(outer, depot, finish, sign * d);
    const added = t < 4 ? pos({ x: mid - sign * d * .95, y: cy - sign * d * 2.45 }, inner, pick, 0) : pos(inner, depot, payout, -sign * d * .95);
    const text = zh ? '一条三碳支路' : 'One three-carbon branch';
    return _jsxs("g", { children: [_jsxs("g", { ...(opened === 1 ? spot(id + '-triose', text) : {}), children: [_jsx("polyline", { points: seq(3).map(i => at(i).x + ',' + at(i).y).join(' '), fill: "none", stroke: keyline, strokeWidth: 4 }), load === 1 && t <= 5 && _jsx("path", { d: `M${end.x} ${end.y}L${outer.x} ${outer.y}`, stroke: keyline, strokeWidth: 3 }), pick === 1 && t <= 4 && _jsx("path", { d: `M${start.x} ${start.y}L${inner.x} ${inner.y}`, stroke: keyline, strokeWidth: 3 }), seq(3).map(i => _jsx(Carbon, { ...at(i), r: r }, i))] }), !wait && t >= before && t < before + 1 && _jsx("g", { transform: `rotate(${angle} ${source.x} ${source.y})`, children: _jsx(Ticket, { ...source, w: 40, h: 22, text: load < .2 ? 'ATP' : 'ADP', size: 13, fill: load < .2 ? '#ffc042' : slate }) }), grant && _jsx("g", { opacity: Math.sin(Math.PI * leaving) ** .5, children: _jsx(Ticket, { ...depot, w: 42, h: 21, text: leaving < .84 ? 'ADP' : 'ATP', size: 13, fill: leaving < .84 ? slate : '#ffc042' }) }), t > before + .1 && t < 5.86 && _jsx(Phosphate, { ...old, r: r * 1.07 }), t > 3 && t < 4.86 && _jsx(Phosphate, { ...added, r: r * 1.07, free: t < 3.8 }), t > 3 && t < 4 && _jsx("g", { opacity: Math.sin(Math.PI * pick) ** .45, children: _jsx(Ticket, { x: mid, y: cy + mix(1.66 * d, 3.32 * d, pick), text: "NADH", size: 12, w: 50, h: 22, fill: azure }) })] });
}
/** 保留共同起点，停在最后一帧也能认出哪两个三碳片段配成一组。 */
function Fork({ x, y, gap, d, open }: {
    x: number;
    y: number;
    gap: number;
    d: number;
    open: number;
}) {
    const y0 = y - 3.03 * d;
    return _jsxs("g", { transform: `translate(${x} ${y0})`, opacity: smooth((open - .55) / .45), "data-fork": "", children: [[-1, 1].map(sign => _jsxs("g", { transform: `scale(${sign},1)`, children: [_jsx("path", { d: `M14 0H${gap - 12}Q${gap} 0 ${gap} ${.4 * d}`, stroke: keyline, strokeWidth: 2, opacity: ".75", fill: "none" }), _jsx("path", { d: `M${gap - 4.4} ${.32 * d}h8.8l-4.4 6Z`, fill: keyline })] }, sign)), _jsx("rect", { x: -17, y: -10.5, width: 34, height: 21, rx: 10.5, fill: wash, stroke: keyline, strokeWidth: 1.25 }), _jsx(Tag, { x: 0, y: 4.8, size: 14.5, strong: true, color: keyline, children: "6C" })] });
}
export function Glycolysis({ p, t, zh, uid, compact, pairHeight, focus }: SceneProps) {
    const wait = waitingForMark(useMark());
    const a = glycolysisAt(p, wait ? 0 : t);
    const w = compact ? 400 : 640, h = pairHeight ?? (compact ? 400 : 320);
    const lane = (w - 16) / a.n, gap = Math.min(w * .17, lane * .255);
    const cy = h * .46, d = Math.min(h * .056, 24);
    const opened = smooth(a.t - 2);
    const label = zh ? '葡萄糖分子数' : 'Glucose molecules';
    const stage = a.label[zh ? 0 : 1];
    const atoms = a.stage < 3 ? 6 : 3;
    const dim = compact ? 15 : 16;
    const net = a.net === 0 ? '0' : a.net < 0 ? '−' + Math.abs(a.net) : '+' + a.net;
    const items = [
        { key: 'spent', label: zh ? '投入 ATP' : 'ATP spent', n: a.used, value: String(a.used), hue: ink },
        { key: 'made', label: zh ? '生成 ATP' : 'ATP made', n: a.made, value: String(a.made), hue: shaft },
        { key: 'net', label: zh ? '净得 ATP' : 'Net ATP', n: a.net, value: net, hue: a.net < 0 ? warm : teal },
        { key: 'nadh', label: 'NADH', n: a.nadh, value: String(a.nadh), hue: blue },
    ];
    return _jsxs("g", { "data-energy": "glycolysis", children: [_jsx(Print, { id: uid }), _jsxs(Tag, { x: 16, y: 28, anchor: "start", size: 18, strong: true, children: [zh ? '葡萄糖' : 'Glucose', " × ", a.n] }), _jsx(Rail, { control: "glucose", x: w - 155, y: 34, span: 116, start: 1, values: ['1', '2', '3'], n: a.n, label: label }), _jsxs(Tag, { x: w / 2, y: h * .18 + 4, color: blue, size: compact ? 17 : 18, strong: true, children: [stage, " · ", a.branches, " × ", atoms, "C"] }), seq(a.n).map(i => {
                const x = 8 + lane * (i + .5);
                const ends = [-1, 1].map(s => branch(x, cy, s, d, gap, opened).at(0));
                return _jsxs("g", { "data-glucose": i + 1, children: [i > 0 && _jsx("path", { d: `M${x - lane * .5} ${cy - d * 3}v${d * 6}`, stroke: faint, strokeDasharray: "3 7", strokeWidth: 1.5 }), opened > .55 && _jsx(Fork, { x: x, y: cy, gap: gap, d: d, open: opened }), opened < .28 && _jsx("path", { d: `M${ends[0]!.x} ${ends[0]!.y}L${ends[1]!.x} ${ends[1]!.y}`, strokeWidth: 4, stroke: keyline, opacity: 1 - opened / .28 }), [-1, 1].map(s => _jsx(Branch, { a: a, x: x, y: cy, sign: s, gap: gap, d: d, opened: opened, wait: wait, zh: zh, id: `chain${i}-${s}` }, s))] }, i);
            }), _jsx("path", { d: `M14 ${h * .7}H${w - 14}`, stroke: faint, strokeWidth: 1.5 }), items.map((row, i) => {
                const x = w * (i + .5) / 4;
                const active = focus === row.key;
                return _jsxs("g", { ...spot('tally-' + row.key, row.label + ' ' + (wait ? '?' : row.value)), children: [active && _jsx("path", { d: `M${x - w * .095} ${h * .7}h${w * .19}`, stroke: row.hue, strokeWidth: 3.4 }), _jsx(Tag, { x: x, y: h * .7 + 24, strong: active, color: row.hue, size: dim, children: row.label }), _jsx(Tag, { x: x, y: h * .7 + 53, strong: true, color: wait ? muted : row.hue, size: 23, children: wait ? '?' : row.value }), !wait && (row.key === 'net'
                            ? _jsxs(Tag, { x: x, y: h * .945 + 4, size: dim, color: muted, children: [a.made, " − ", a.used] })
                            : _jsx(Counter, { x: x, y: h * .945, kind: row.key === 'nadh' ? 'NADH' : 'ATP', n: row.n, size: compact ? 10 : 12 }))] }, row.key);
            })] });
}
