// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/sysarch-lock.tsx.
import { fmt } from '../../../core/model/lecture/labs/lab-kit.js';
import { lockAt, lockPlan, type Task } from '../../../core/model/lecture/labs/sysarch-lock.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { line, navy, Pointer,tint } from './c01-ink.js';
import { Hatch,Txt } from './p18-ink.js';
import { blue, Drag, ink, muted, paper, type SceneProps,seq, spot, teal, warm } from './paper.js';
import { Tap } from './step-paper.js';
import { GuessRail, useSheet } from './sysarch-sheet.js';
type State = ReturnType<typeof lockAt>;
const colors = { H: blue, M: warm, L: teal };
function Process({ x, y, who, left, total, on, ready, zh }: {
    x: number;
    y: number;
    who: Task;
    left: number;
    total: number;
    on: boolean;
    ready: boolean;
    zh: boolean;
}) {
    const c = !ready || left === 0 ? muted : colors[who];
    const value = ready ? (zh ? '剩余 ' : 'left ') + fmt(left) + ' ms' : zh ? '未到达' : 'Not arrived';
    return _jsxs("g", { transform: `translate(${x} ${y})`, ...spot('proc' + who, who + ' · ' + value), children: [_jsx("circle", { r: 20, fill: on ? tint(c, 14) : paper, stroke: ready ? line : muted, strokeDasharray: !ready ? '3 4' : undefined, strokeWidth: 1.7 }), ready && left > 0 && _jsx("circle", { r: 20, fill: "none", strokeWidth: 3.6, stroke: c, pathLength: 100, transform: "rotate(-90)", strokeDasharray: `${100 * left / total} 100` }), _jsx(Txt, { x: 0, y: 7, text: who, size: 20, w: 30, bold: true, c: c }), on && _jsx("path", { d: "M-7 12H7", stroke: c, strokeWidth: 2.3 })] });
}
function Circuit({ a, w, zh, inherit, hide, locked }: {
    a: State;
    w: number;
    zh: boolean;
    inherit: boolean;
    hide: boolean;
    locked: boolean;
}) {
    const small = w === 400, y = small ? 42 : 36, b = small ? 111 : 94, mid = (y + b) / 2;
    const h = w * .083, k = w * .246, l = w * .428, cpu = w * .865, gap = (cpu - l - 55);
    const tone = a.run ? colors[a.run] : muted, own = a.owner ? colors[a.owner] : muted;
    const state = a.time < a.high ? zh ? 'H 未到' : 'H not here' : a.blocked ? zh ? 'H 等锁' : 'H blocked' : a.owner === 'H' ? zh ? 'H 持锁' : 'H owns lock' : zh ? 'H 完成' : 'H done';
    const pi = zh ? `继承${inherit ? '开' : '关'}` : `PI ${inherit ? 'on' : 'off'}`;
    const chip = zh ? '空闲' : 'Idle';
    const desc = (who: 'L' | 'M') => a.remaining(who) === 0 ? zh ? '完成' : 'Done' : who === 'M' && a.time < a.middle ? zh ? '未到' : 'Not here' :
        who === 'L' && a.inherited ? zh ? '继承 H' : 'Inherits H' : a.run === who ? zh ? '运行' : 'Running' : zh ? '就绪' : 'Ready';
    return _jsxs("g", { children: [a.run === 'H' && _jsxs("g", { children: [_jsx("path", { d: `M${h} ${y - 21}V6H${cpu}V${mid - 46}`, fill: "none", stroke: blue, strokeWidth: 3.2 }), _jsx(Pointer, { x: cpu, y: mid - 46, u: cpu, v: mid - 30, tone: blue, width: 3.2 })] }), _jsxs("g", { ...spot('owner', a.owner ? (zh ? '锁在 ' : 'Held by ') + a.owner : zh ? '锁空闲' : 'Lock free'), children: [a.owner === 'L' && _jsx(Pointer, { x: k + 16, y: y, u: l - 21, v: y, tone: teal, width: 3 }), a.owner === 'H' && _jsx(Pointer, { x: k - 16, y: y, u: h + 21, v: y, tone: blue, width: 3 }), a.blocked && _jsx(Pointer, { x: h + 21, y: y, u: k - 17, v: y, tone: warm, dash: true }), _jsxs("g", { transform: `translate(${k} ${y})`, children: [_jsx("path", { d: a.owner ? 'M-10 -5V-10a10 10 0 0 1 20 0V-5' : 'M-10 -5V-13a10 10 0 0 1 20 0', fill: "none", stroke: own, strokeWidth: 4 }), _jsx("rect", { x: -16, y: -6, width: 32, height: 24, rx: 5, fill: tint(own, 15), stroke: own, strokeWidth: 2.2 }), _jsx("path", { d: "M0 4v6", stroke: own, strokeWidth: 3.4 }), _jsx("circle", { cy: 3, r: 3.4, fill: own })] }), !locked && _jsx(Tap, { x: k, y: y, w: 48, h: 50, control: "inherit", value: inherit ? 0 : 1, at: "keep", label: inherit ? zh ? '关闭继承' : 'Disable inheritance' : zh ? '开启继承' : 'Enable inheritance' })] }), _jsx(Process, { x: h, y: y, who: "H", left: a.remaining('H'), total: 2, on: a.run === 'H', ready: a.time >= a.high, zh: zh }), (['L', 'M'] as const).map((who, i) => {
                const yy = i ? b : y, d = i ? 1 : -1, on = a.run === who, c = colors[who];
                const r = who === 'L' || a.time >= a.middle;
                return _jsxs("g", { children: [_jsx(Pointer, { x: l + 22, y: yy, u: cpu - 34, v: mid + d * 14, cx: cpu - 64, cy: yy, tone: on ? c : line, dash: !on, width: on ? 3.6 : 1.8 }), _jsx(Process, { x: l, y: yy, who: who, left: a.remaining(who), total: a.ticks[0]!.left[who], ready: r, on: on, zh: zh }), _jsx(Txt, { x: (l + cpu - 12) / 2, y: yy + (i ? 18 : -9), text: desc(who), w: gap - 4, c: on ? c : muted, bold: on, size: 16, id: 'status' + who })] }, who);
            }), _jsxs("g", { transform: `translate(${cpu} ${mid})`, ...spot('cpu', `CPU · ${a.run ?? chip}`), children: [seq(5).map(i => _jsx("path", { d: `M-34 ${i * 9 - 18}h6m56 0h6M${i * 9 - 18} -32v6m0 52v6`, stroke: navy, strokeWidth: 2.6 }, i)), _jsx("rect", { x: -28, y: -27, width: 56, height: 54, rx: 6, fill: tint(tone, 10), stroke: navy, strokeWidth: 2.4 }), _jsx(Txt, { x: 0, y: -6, w: 43, size: 15, text: "CPU", c: navy, bold: true }), _jsx(Txt, { x: 0, y: 18, w: 47, size: 22, text: a.run ?? chip, c: tone, bold: true })] }), _jsx(Txt, { x: (h + k) / 2 + 4, y: b - 13, w: l - 35, text: state, c: a.blocked ? warm : ink, size: 17, bold: true, id: "hstate" }), _jsx(Txt, { x: (h + k) / 2 + 4, y: b + 12, w: l - 35, text: pi, c: inherit ? teal : muted, size: 16, id: "policy" }), !locked && _jsx(Tap, { x: (h + k) / 2 + 4, y: b + 5, w: l - 36, h: 32, label: pi, control: "inherit", value: inherit ? 0 : 1, at: "keep" }), !hide && _jsx(Txt, { x: cpu, y: mid + 53, w: w * .25, size: 16, text: fmt(a.time, 2) + ' ms', c: navy, id: "clock" })] });
}
function Schedule({ w, a, n, shade, zh, locked, hide }: {
    w: number;
    a: State;
    n: number;
    shade: string;
    zh: boolean;
    locked: boolean;
    hide: boolean;
}) {
    const small = w === 400, x = 39, dx = (w - x - 18) / n, X = (i: number) => x + i * dx;
    const y = small ? 171 : locked ? 137 : 145, dy = small ? 43 : locked ? 28 : 32, h = small ? 12 : 10;
    const ruler = y + 2 * dy + (locked ? 27 : 39), cursor = X(a.time);
    const stride = n > 17 && small ? 4 : n > 13 || small ? 2 : 1;
    return _jsxs("g", { children: [_jsx(Hatch, { id: shade, c: blue, step: 7 }), seq(n + 1).map(i => _jsxs("g", { children: [_jsx("path", { d: `M${X(i)} ${y - h - 5}V${ruler + 4}`, stroke: line, strokeWidth: 1, strokeDasharray: "1 4" }), i % stride === 0 && _jsx(Txt, { x: X(i), y: ruler + 23, w: 29, text: String(i), size: 15, c: muted })] }, i)), (['H', 'M', 'L'] as const).map((job, i) => {
                const yy = y + i * dy, c = colors[job], arrival = [a.high, a.middle, 0][i]!;
                const word = zh ? `${job} 在 ${arrival} ms 到达` : `${job} arrives at ${arrival} ms`;
                return _jsxs("g", { children: [_jsx(Txt, { x: 14, y: yy + 6, text: job, c: c, w: 25, bold: true, size: 18 }), _jsx("path", { d: `M${X(arrival)} ${yy}H${X(n)}`, stroke: line, strokeWidth: 1.8 }), a.ticks.map((s, k) => {
                            const width = dx * Math.min(1, a.time - k), blocked = job === 'H' && s.blocked;
                            if (!(width > 0) || (!blocked && s.run !== job))
                                return null;
                            return _jsxs("g", { ...spot('slot' + job + k, `${k}–${fmt(Math.min(k + 1, a.time))} ms · ${job} ` + (blocked ? zh ? '等锁' : 'blocked' : zh ? '运行' : 'runs')), children: [_jsx("rect", { x: X(k), y: yy - h, width: width, height: 2 * h, fill: blocked ? `url(#${shade})` : tint(c, 50), stroke: c, strokeWidth: 1.4 }), s.inherited && job === 'L' && _jsx("path", { d: `M${X(k)} ${yy - h + 3}h${width}`, stroke: blue, strokeWidth: 3 })] }, k);
                        }), i < 2 && _jsxs("g", { children: [_jsx("circle", { cx: X(arrival), cy: yy, r: 6.8, fill: !hide && a.time >= arrival ? c : paper, stroke: c, strokeWidth: 2.8, ...spot('arrive' + job, word) }), !locked && _jsx(Drag, { control: i ? 'middle' : 'high', cx: X(arrival), cy: yy, r: 17, at: "keep", fixed: true, value: px => (px - x) / dx, label: zh ? job + ' 到达时刻' : job + ' arrival' })] })] }, job);
            }), _jsx("path", { d: `M${x} ${ruler}H${X(n)}`, stroke: navy, strokeWidth: 1.7 }), _jsx(Txt, { x: 13, y: ruler + 6, w: 25, text: "ms", c: muted, size: 15 }), !hide && _jsxs("g", { children: [_jsx("path", { d: `M${cursor} ${y - h - 5}V${ruler}`, stroke: ink, strokeWidth: 1.7, strokeDasharray: "3 3" }), _jsx("circle", { cx: cursor, cy: ruler, r: 6.5, fill: navy, stroke: paper, strokeWidth: 1.7 }), !locked && _jsx(Drag, { control: "time", cx: cursor, cy: ruler, fixed: true, value: px => (px - x) / dx, r: 17 })] })] });
}
export function Lock({ p, t, zh, uid, compact, counterpart }: SceneProps) {
    const { w, h, time, mark, hide } = useSheet(compact, t), a = lockAt(p, time);
    const n = hide ? 20 : 2 * Math.ceil(Math.max(a.end, counterpart ? lockPlan(counterpart).end : 0, 12) / 2);
    const wait = zh ? `H 已等 ${fmt(a.waited, 2)} ms` : `H wait ${fmt(a.waited, 2)} ms`;
    return _jsxs("g", { children: [_jsx(Circuit, { a, w, zh, hide, inherit: !!p.inherit, locked: !!mark }), _jsx(Schedule, { w, a, n, zh, hide, locked: !!mark, shade: uid + 'wait' }), mark ? _jsx(GuessRail, { w: w, h: h, answer: a.waited, keepLabel: true }) : _jsxs(_Fragment, { children: [_jsx(Txt, { x: w * .395, y: h - 15, align: "end", w: w * .39, text: wait, c: navy, bold: true, size: 19, id: "wait" }), _jsx(Txt, { x: w * .426, y: h - 15, w: w * .055, text: "=", size: 19, c: muted }), _jsx(Txt, { x: w * .46, y: h - 15, align: "start", w: w * .525, size: 18, c: a.extra ? warm : ink, id: "during", text: `L ${fmt(a.waited - a.extra, 2)} ms + M ${fmt(a.extra, 2)} ms` })] })] });
}
