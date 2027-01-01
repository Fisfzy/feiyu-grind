// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/bioenergetics-cycle.tsx.
import { cycleAt } from '../../../core/model/lecture/labs/bioenergetics-cycle.js';
import { jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Carbon, keyline, Letter, mix, navy, Print, Rail, shade, shaft, smooth, wash } from './bioenergetics-ink.js';
import type { SceneProps } from './paper.js';
import { blue, faint, ink, muted, seq, spot, Tag, teal, useMark, waitingForMark, warm } from './paper.js';
type Point = {
    x: number;
    y: number;
};
type Turn = ReturnType<typeof cycleAt>;
const sixth = Math.PI / 3;
/** 一枚菱形只跟随一个碳。点的局部排布方便数数，不是结构式或碳原子编号。 */
function layout(w: number, h: number) {
    const cx = w * .327, cy = h * .446, rx = w * .216, ry = h * .207, d = Math.min(24, h * .064);
    const center = (step: number): Point => ({ x: cx + rx * Math.sin(sixth * (step - 2)), y: cy - ry * Math.cos(sixth * (step - 2)) });
    const tray = w * .827;
    const landing = (i: number): Point => i === 6 ? { x: tray, y: h * .365 } : { x: tray + (.5 - i) * w * .157, y: h * .61 };
    const relative = (i: number, stage: number): Point => {
        if (stage < 2 && i >= 4)
            return { x: i - 4.5, y: 0 };
        // 先保留两行草酰乙酸，乙酰碳从上方接入。依次移走下排两颗，剩余两排整体居中。
        const rows = stage === 2 || stage === 3 ? 3 : 2;
        return { x: i < 4 ? .5 - i % 2 : i - 4.5, y: i >= 4 ? -(rows - 1) / 2 : stage >= 4 ? .5 : (rows - 1) / 2 - Math.floor(i / 2) };
    };
    const locate = (i: number, stage: number, link: boolean): Point => {
        if ((i === 6 && stage >= 1) || (i < 2 && stage >= i + 3))
            return landing(i);
        const pos = stage < 2 ? center(i < 4 ? 1 : 2) : center(stage);
        const local = relative(i, stage);
        const middle = link && stage === 0 && i >= 4 ? -.5 : 0;
        return { x: pos.x + d * (local.x + middle), y: pos.y + d * local.y };
    };
    return { cx, cy, rx, ry, tray, center, landing, d, locate };
}
type Layout = ReturnType<typeof layout>;
function orbit(a: Turn, g: Layout, uid: string) {
    const { cx, cy, rx, ry, center } = g;
    const f = Math.max(1, a.stage + smooth(a.t - a.stage));
    const degree = (f - 1) / 6;
    const path = `M${cx - rx} ${cy}a${rx} ${ry} 0 1 1 ${rx * 2} 0a${rx} ${ry} 0 1 1 ${-rx * 2} 0`;
    return _jsxs("g", { children: [_jsx("path", { d: path, fill: "none", stroke: wash, strokeWidth: 16 }), _jsx("path", { d: path, fill: "none", stroke: shade(uid), strokeWidth: 11, opacity: ".35" }), seq(6).map(i => {
                const from = center(i + 1), to = center(i + 2), arrow = center(i + 1.5);
                const r = (i - .5) * sixth;
                const angle = Math.atan2(ry * Math.sin(r), rx * Math.cos(r)) * 180 / Math.PI;
                const color = degree * 6 >= i + .5 ? keyline : muted;
                return _jsxs("g", { children: [_jsx("path", { d: `M${from.x} ${from.y}A${rx} ${ry} 0 0 1 ${to.x} ${to.y}`, fill: "none", stroke: keyline, pathLength: "1", strokeDasharray: `${Math.min(1, Math.max(0, f - i - 1))} 1`, strokeWidth: 3 }), _jsx("path", { transform: `translate(${arrow.x} ${arrow.y}) rotate(${angle})`, d: "M-5 -6L7 0 -5 6 -2 0Z", fill: color }), Math.abs(f - i - 1) > .47 && !(i === 0 && f >= 6.53) && !(i === 1 && a.t < 2) && _jsx("circle", { cx: from.x, cy: from.y, r: 3.6, stroke: color, fill: "var(--lab-paper)", strokeWidth: 1.7 })] }, i);
            })] });
}
function atom(i: number, a: Turn, g: Layout, id: string) {
    const from = g.locate(i, a.stage, a.link), to = g.locate(i, Math.min(7, a.stage + 1), a.link);
    const depart = i === 6 ? 1 : i < 2 ? i + 3 : Infinity;
    const q = smooth(a.t - a.stage);
    const release = smooth(2 * (a.t - depart) + 1);
    const ejected = a.t >= depart;
    const { d } = g;
    // 第一枚放到远端，第二枚放在近端。先降到收集行，再向右平移，避免经过标题或旧的 CO₂。
    const leaving = depart === a.stage + 1;
    const x = mix(from.x, to.x, leaving && i === 0 ? q ** 1.5 : q);
    const y = mix(from.y, to.y, leaving ? Math.sin(q * Math.PI / 2) : q);
    const r = mix(d * .458, 9, release);
    return _jsxs("g", { "data-origin": i === 6 ? 'pyruvate' : i >= 4 ? 'acetyl' : 'oxaloacetate', "data-released": ejected || undefined, ...spot(id + '-carbon-' + i, ejected ? 'CO₂' : i >= 4 && i < 6 ? '◆ C' : 'C'), children: [release > 0 && _jsx("g", { opacity: release, children: [-1, 1].map(side => _jsxs("g", { transform: `translate(${x + side * (r + 9.6)} ${y})`, children: [_jsx("path", { d: `M${-side * 10} -2h${side * 5}M${-side * 10} 2h${side * 5}`, stroke: keyline, strokeWidth: 1.8 }), _jsx("circle", { r: 7.7, fill: "#e8ddff", stroke: navy, strokeWidth: 1.7 }), _jsx(Letter, { size: 11.5, children: "O" })] }, side)) }), _jsx(Carbon, { x: x, y: y, r: r, marked: i === 4 || i === 5 }), ejected && _jsx(Letter, { x: x, y: y, size: 12, color: "white", children: "C" })] }, i);
}
export function Cycle({ p, t, uid, zh, compact, pairHeight, focus }: SceneProps) {
    const wait = waitingForMark(useMark());
    const a = cycleAt(p, wait ? 0 : t);
    const w = compact ? 400 : 640, h = pairHeight ?? (compact ? 400 : 320);
    const g = layout(w, h), { cx, cy, tray } = g;
    const pre = a.stage < 2;
    const label = a.label[zh ? 0 : 1];
    const short = compact && !zh && a.stage === 3 ? 'α-KG' : label;
    const count = (pre ? a.inPath - 4 : a.inPath) + 'C';
    const totals = [['co2', 'CO₂', a.co2, warm], ['nadh', 'NADH', a.nadh, blue], ['fad', 'FADH₂', a.fad, teal], ['gtp', 'GTP', a.gtp, shaft]] as const;
    return _jsxs("g", { "data-energy": "cycle", children: [_jsx(Print, { id: uid }), _jsx(Tag, { x: 15, y: 28, anchor: "start", size: 18, strong: true, children: zh ? '第一圈' : 'Turn 1' }), _jsx(Rail, { control: "entry", n: p.entry!, x: w * .468, y: 34, span: w * .36, label: zh ? '起点' : 'Start', values: zh ? ['乙酰辅酶 A', '丙酮酸'] : ['Acetyl-CoA', 'Pyruvate'] }), orbit(a, g, uid), _jsx("path", { d: `M${w * .652} ${h * .18}V${h * .701}M${w * .696} ${h * .452}H${w * .96}`, stroke: faint, strokeWidth: 1.5 }), _jsx(Tag, { x: tray, y: h * .277, strong: true, color: focus === 'fromLink' ? warm : ink, size: 16, children: zh ? '入环前' : 'Before cycle' }), _jsx(Tag, { x: tray, y: h * .53, strong: true, color: focus === 'fromCycle' ? warm : ink, size: 16, children: zh ? '环内' : 'In the cycle' }), !a.link && _jsx(Tag, { x: tray, y: h * .365 + 5, color: muted, size: 15, children: zh ? '未计入' : 'Omitted' }), a.link && a.t <= 0 && _jsx(Tag, { x: tray, y: h * .365 + 6, color: muted, size: 18, children: wait ? '?' : '—' }), a.t <= 2 && _jsx(Tag, { x: tray, y: h * .61 + 6, color: muted, size: 18, children: wait ? '?' : '—' }), _jsxs("g", { ...spot('skeleton', label + ' ' + count), children: [_jsx(Tag, { x: cx, y: cy - 3, color: keyline, strong: true, size: compact && !zh ? 14.8 : 17, children: short }), _jsx(Tag, { x: cx, y: cy + 21, color: focus === 'skeleton' ? blue : ink, strong: true, size: 18, children: count })] }), pre && _jsxs("g", { opacity: 1 - smooth(a.t - 1), children: [_jsx(Tag, { x: g.center(1).x, y: cy + 4, color: keyline, size: 15, strong: true, children: zh ? '草酰乙酸' : 'OAA' }), _jsx(Tag, { x: g.center(1).x, y: cy + 25, size: 16, strong: true, children: "4C" })] }), seq(a.link ? 7 : 6).map(i => atom(i, a, g, uid)), _jsx("path", { d: `M16 ${h * .754}H${w - 16}`, stroke: faint, strokeWidth: 1.5 }), _jsx("g", { "data-result": !wait && a.stage === 7 ? a.co2 : undefined, children: totals.map(([key, label, n, hue], i) => {
                    const x = w * (i + .5) / 4;
                    return _jsxs("g", { ...spot('total-' + key, label + ' ' + (wait ? '?' : n)), "data-total": key, children: [focus === key && _jsx("path", { d: `M${x - w * .088} ${h * .754}h${w * .176}`, stroke: hue, strokeWidth: 3.4 }), _jsx(Tag, { x: x, y: h * .85, size: 17, color: hue, strong: true, children: label }), _jsx(Tag, { x: x, y: h * .948, size: 24, color: wait ? muted : ink, strong: true, children: wait ? '?' : n })] }, key);
                }) })] });
}
