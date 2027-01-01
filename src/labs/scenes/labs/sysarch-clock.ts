// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/sysarch-clock.tsx.
import { bitAt, clockAt, clockLine, pages } from '../../../core/model/lecture/labs/sysarch-clock.js';
import { Fragment as _Fragment,jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap,line, navy, Pointer, tint } from './c01-ink.js';
import { Txt } from './p18-ink.js';
import { blue, Drag, ink, muted, paper, type SceneProps,seq, spot, teal, warm } from './paper.js';
import { Tap } from './step-paper.js';
import { GuessRail, useSheet } from './sysarch-sheet.js';
type Sweep = ReturnType<typeof clockAt>;
const angle = Math.PI / 2;
function Frame({ a, i, x, y, zh }: {
    a: Sweep;
    i: number;
    x: number;
    y: number;
    zh: boolean;
}) {
    const name = a.resident[i]!, bit = bitAt(i), r = Number(!!(a.r & bit)), d = Number(!!(a.d & bit));
    const changed = a.event === 'clear' && a.at === i, saved = a.event === 'save' && a.at === i;
    const active = a.at === i && a.event !== 'start' && a.event !== 'next';
    const tone = active ? (a.event === 'select' || saved ? warm : a.event === 'load' || a.event === 'retry' || a.event === 'hit' ? teal : blue) : navy;
    return _jsxs("g", { transform: `translate(${x} ${y})`, ...spot('slot' + i, `${name} · R = ${r} · D = ${d}`), children: [_jsx("path", { d: "M-41 -22H41V29H-41Z", fill: tone, opacity: ".13", transform: "translate(2 2)" }), _jsx("path", { d: "M-44 -25Q-44 -29 -40 -29H29L44 -15V25Q44 29 40 29H-40Q-44 29 -44 25Z", fill: active ? tint(tone, 7) : paper, stroke: active ? tone : line, strokeWidth: active ? 2.8 : 1.8 }), _jsx("path", { d: "M29 -29V-15H44", fill: tint(tone, 16), stroke: active ? tone : line, strokeWidth: 1.6 }), _jsx(Txt, { x: 0, y: -7, w: 44, text: name, c: tone, size: 21, bold: true }), _jsx("path", { d: "M-43 -1H43M0 0V28", stroke: line, strokeWidth: 1.4 }), [r, d].map((value, k) => {
                const cx = k ? 21 : -21, on = k ? saved : changed, c = k ? warm : blue;
                return _jsxs("g", { children: [(!!value || on) && _jsx("rect", { x: cx - 19, y: 2, width: 38, height: 23, rx: 4, fill: tint(c, on ? 24 : 12), stroke: on ? c : 'none', strokeWidth: 1.6 }), _jsx("text", { x: cx, y: 19, textAnchor: "middle", fontWeight: value || on ? 680 : 500, className: "dt2-lab-bare", fontSize: 16, fill: value || on ? c : muted, children: (k ? 'D' : 'R') + value })] }, k);
            }), active && _jsx("title", { children: clockLine(a, zh) })] });
}
function Dial({ a, small, zh, locked }: {
    a: Sweep;
    small: boolean;
    zh: boolean;
    locked: boolean;
}) {
    const x = small ? 200 : 163, y = small ? 115 : locked ? 124 : 147;
    const rx = small ? 133 : 108, ry = small ? 79 : locked ? 85 : 103;
    const hand = a.position * angle, dx = Math.sin(hand), dy = -Math.cos(hand);
    const u = x + (rx - 49) * dx, v = y + (ry - 34) * dy;
    const tip = a.event === 'clear' ? blue : a.event === 'select' || a.event === 'save' ? warm : navy;
    return _jsxs("g", { children: [_jsx("ellipse", { cx: x, cy: y, rx: rx, ry: ry, stroke: line, strokeWidth: 2, strokeDasharray: "1 5", fill: "none" }), seq(4).map(i => {
                const mid = (i + .5) * angle, cx = x + rx * Math.sin(mid), cy = y - ry * Math.cos(mid);
                return _jsx(Pointer, { x: cx - 9 * Math.cos(mid), y: cy - 9 * Math.sin(mid), u: cx + 9 * Math.cos(mid), v: cy + 9 * Math.sin(mid), tone: muted, width: 1.8, head: 6 }, i);
            }), seq(4).map(i => _jsx(Frame, { a, i, zh, x: x + rx * Math.sin(i * angle), y: y - ry * Math.cos(i * angle) }, i)), _jsxs("g", { ...spot('hand', a.position === a.hand ? (zh ? '指向 ' : 'Pointing to ') + a.resident[a.hand % 4] : zh ? '指针前进' : 'Hand advancing'), children: [_jsx("path", { d: `M${x - 6 * dy} ${y + 6 * dx}L${u} ${v}L${x + 6 * dy} ${y - 6 * dx}Z`, fill: tint(tip, 22), stroke: tip, strokeWidth: 2.3 }), _jsx("circle", { cx: x, cy: y, r: 10, fill: paper, stroke: navy, strokeWidth: 2.2 }), _jsx("circle", { cx: x, cy: y, r: 4.5, fill: tip }), _jsx("circle", { cx: u - 5 * dx, cy: v - 5 * dy, r: 3.6, fill: tip }), !locked && a.i === 0 && _jsx(Drag, { cx: u, cy: v, fixed: true, r: 19, at: "start", control: "head", label: zh ? '起始指针' : 'Start hand', value: (xx, yy) => (4 + Math.round(Math.atan2((xx - x) / (rx - 49), (y - yy) / (ry - 34)) / angle)) % 4 })] })] });
}
function Initial({ w, p, zh }: {
    w: number;
    p: SceneProps['p'];
    zh: boolean;
}) {
    const small = w === 400, x = small ? 5 : 339, y = small ? 320 : 194, l = small ? 108 : 95;
    const step = (w - x - l - 8) / 4, row = small ? 31 : 38;
    return _jsxs("g", { children: [[zh ? '起始指针' : 'Start hand', zh ? '初始 R' : 'Initial R', zh ? '初始 D' : 'Initial D'].map((title, i) => _jsx(Txt, { x: x + 2, y: y + row * i + 6, w: l - 6, align: "start", text: title, size: 16, c: i === 0 ? navy : i === 1 ? blue : warm, bold: true }, i)), seq(4).map(i => {
                const xx = x + l + (i + .5) * step, letter = pages[i]!, on = i === p.head;
                return _jsxs("g", { children: [_jsx(Txt, { x: xx, y: y + 6, w: step - 6, text: letter, c: on ? blue : muted, bold: on }), on && _jsx("path", { d: `M${xx - 13} ${y + 10}h26`, stroke: blue, strokeWidth: 2.5 }), _jsx(Tap, { x: xx, y: y, w: step - 1, h: row - 1, control: "head", value: i, label: zh ? '起点改为 ' + letter : 'Start at ' + letter, at: "start" }), (['reference', 'dirty'] as const).map((key, j) => {
                            const yy = y + row * (j + 1), value = Number(!!(p[key]! & bitAt(i))), tag = j ? 'D' : 'R';
                            const label = zh ? `把 ${letter} 初始 ${tag} 设为 ${1 - value}` : `Set initial ${tag} of ${letter} to ${1 - value}`;
                            return _jsxs("g", { children: [_jsx(Keycap, { x: xx, y: yy, w: step - 10, h: small ? 23 : 27, tone: j ? warm : blue, kind: value ? 'tint' : 'plain', value: value, id: tag + i, word: `${letter} · ${zh ? '初始' : 'Initial'} ${tag} = ${value}`, size: 16 }), _jsx(Tap, { x: xx, y: yy, w: step - 1, h: row - 1, control: key, value: p[key]! ^ bitAt(i), label: label, at: "start" })] }, key);
                        })] }, i);
            })] });
}
export function PageClock({ p, t, zh, compact }: SceneProps) {
    const { w, h, time, mark, hide } = useSheet(compact, t), a = clockAt(p, time), small = w === 400;
    const l = small ? 62 : 408, r = small ? 337 : 562, top = small ? 31 : 30, y = small ? 198 : 76;
    const action = (p.write ? zh ? '写 ' : 'Write ' : zh ? '读 ' : 'Read ') + a.page;
    const what = a.event === 'start' ? zh ? '请求' : 'Request' : a.event === 'hit' ? zh ? '命中' : 'Hit' : zh ? '缺页 1 次' : '1 fault';
    const left = small ? 10 : 337, width = w - left - 10, mid = left + width / 2;
    const historyY = small ? 281 : 145, delta = (width - 5) / 5;
    const inspections = a.frames.map((f, i) => ({ f, i })).filter(row => row.f.event === 'clear' || row.f.event === 'select');
    const saved = a.written || (zh ? '无' : 'None');
    return _jsxs("g", { children: [_jsx(Dial, { a: a, small: small, zh: zh, locked: !!mark }), _jsx(Txt, { x: l, y: top, w: 117, text: action, size: 20, c: navy, bold: true, id: "access" }), _jsx(Txt, { x: l, y: top + 23, w: 116, text: what, size: 16, c: a.fault ? warm : muted, id: "fault" }), _jsx(Txt, { x: r, y: top, w: 123, text: hide ? zh ? '要查几次？' : 'Checks?' : zh ? `检查 ${a.seen.length} 次` : `Checks · ${a.seen.length}`, size: 18, c: navy, bold: true, id: "checks" }), !hide && _jsxs(_Fragment, { children: [_jsx(Txt, { x: l, y: y + 1, w: 125, text: (zh ? '选中 ' : 'Victim · ') + (a.victim || (zh ? '无' : 'None')), c: a.victim ? warm : muted, size: 16, id: "victim" }), _jsx(Txt, { x: r, y: y + 1, w: 125, text: (zh ? '写回 ' : 'Saved · ') + saved, c: a.written ? teal : muted, size: 16, id: "saved" })] }), _jsx(Txt, { x: mid, y: small ? 247 : 111, w: width - 2, text: clockLine(a, zh), size: 18, c: ink, bold: true, id: "event" }), hide ? _jsx(Txt, { x: mid, y: historyY + 7, w: width, text: zh ? 'R 是访问位，D 是脏位' : 'R = Reference · D = Dirty', c: muted }) : seq(5).map(i => {
                const cx = left + (i + .5) * delta + 2, page = a.seen[i];
                const selected = !!page && i === a.seen.length - 1 && !!a.victim;
                return _jsxs("g", { children: [i > 0 && _jsx("path", { d: `M${cx - delta + 18} ${historyY}H${cx - 18}`, stroke: line, strokeWidth: 1.7 }), _jsx(Keycap, { x: cx, y: historyY, w: 39, h: 28, kind: selected ? 'tint' : page ? 'plain' : 'ghost', tone: warm, value: page ?? '·', round: selected, id: 'check' + i, word: page ? (zh ? `第 ${i + 1} 次检查 ${page}` : `Check ${i + 1} · ${page}`) : zh ? '未检查' : 'Not inspected' }), page && !mark && _jsx(Tap, { x: cx, y: historyY, w: delta - 3, h: 37, control: "time", value: inspections[i]!.i, label: zh ? `回看第 ${i + 1} 次检查 ${page}` : `Revisit check ${i + 1} on ${page}` })] }, i);
            }), mark ? _jsx(GuessRail, { w: w, h: h, answer: a.seen.length }) : _jsx(Initial, { w, p, zh })] });
}
