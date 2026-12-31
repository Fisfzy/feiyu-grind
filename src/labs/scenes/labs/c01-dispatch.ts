// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-dispatch.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { dispatch } from "../../../core/model/lecture/labs/processor-os.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { line,navy,tint } from "./c01-ink.js";
import { blue,Drag,Guide,ink,MathLine,muted,type SceneProps,seq,spot,teal,warm } from "./paper.js";
import { Label,Options,Tap } from "./step-paper.js";
/** 两种切片只换一次运行长度。两张计划和两个游标都使用同一毫秒坐标。 */
export function ScheduleView({ p, t, uid, compact, zh, counterpart }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const a = dispatch(p, t), quantum = p.policy !== 2 ? p.quantum! : p.quantum === 1 ? 2 : Math.floor(p.quantum! / 2);
    const alt = counterpart ?? { ...p, policy: 2, quantum };
    const b = dispatch(alt, t), max = Math.max(a.end, b.end), l = compact ? 33 : 49, r = w - (compact ? 25 : 41);
    const X = (n: number) => l + (r - l) * n / max, now = Math.min(t, max);
    const pattern = 'stripe-' + uid;
    const first = compact ? 58 : 47, delta = compact ? 136 : 108;
    const axis = h - (compact ? 93 : 76), here = compact ? 35 : 25;
    const colors = [blue, teal, warm], showPlan = !!counterpart;
    const units = ' ms';
    const sum = a.jobs.reduce((s, v) => s + v, 0);
    const switches = a.bars.filter((q, j) => j > 0 && q.start <= now && q.j !== a.bars[j - 1]!.j).length;
    const readout = [(zh ? '已过 ' : 'Time ') + a.i + units,
        (zh ? '切换 ' + switches + ' 次 · ' : switches + ' switches · ') + a.spent + units, (zh ? '已开始 ' : 'Started ') + a.begun + ' / 3'];
    const tick = a.first.map((v, i) => 'ABC'[i] + ' ' + (v <= now ? v : '—')).join('   ');
    const bottom = (zh ? '首次运行   ' : 'First run   ') + tick + units;
    function plan(f: typeof a, slice: number, y: number, index: number) {
        const prefix = index ? 'alt-' : '', kind = f.policy === 'RR' ? 'RR ' + slice + units : f.policy;
        const dy = (compact ? 27 : 21) * (showPlan ? 1.7 : 1), Y = (j: number) => y + dy * (j + 1) + (showPlan ? 15 : 0);
        const bars = showPlan ? dy * .65 : dy * .76, off = f.end - f.jobs.reduce((s, v) => s + v, 0);
        const time = Math.min(f.end, now), total = f.end - off;
        const text = total + '+' + off + '=' + f.end + '\\,\\mathrm{ms}';
        const early = (zh ? 'C 首次 ' : 'C starts ') + f.first[2] + units;
        const steps = (zh ? '切换 ' : 'Switches ') + f.switches;
        return _jsxs("g", { children: [_jsx(Label, { "x": w * .138, "y": y, "width": w * .244, "text": kind, "size": 17, "tone": index ? teal : blue, "strong": true, "id": prefix + 'policy' }), _jsx(Label, { "x": w * .408, "y": y, "width": w * .296, "text": early, "size": 16, "tone": warm, "strong": true, "id": prefix + 'firstC' }), _jsx("g", { ...spot(prefix + 'end', kind + ' · ' + steps + ' · ' + f.end + units), children: _jsx(MathLine, { "x": w * .775, "y": y - 6, "w": w * .435, "h": 27, "math": text, "size": compact && f.end >= 1000 ? 12 : compact ? 14 : 16 }) }), index === 1 && _jsx(Tap, { "x": w / 2, "y": y - 5, "w": w - 25, "h": 28, "control": "quantum", "value": slice, "second": { key: 'policy', value: 2 }, "label": kind }), seq(3).map(j => {
                    const label = 'ABC'[j]!, on = now >= f.first[j]!, color = colors[j]!;
                    return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": l / 2, "y": Y(j) + 5, "width": l - 4, "size": 16, "text": label, "tone": color, "strong": on }), _jsx(Guide, { "x": l, "y": Y(j), "u": r, "v": Y(j), "color": line, "dash": false })] });
                }), f.bars.map(q => {
                    const x = X(q.start), width = X(q.end) - x, y0 = Y(q.j) - bars / 2, tone = colors[q.j]!;
                    const run = X(Math.min(q.end, Math.max(q.start, time))) - x;
                    const size = q.end - q.start, switchLeft = X(q.start - q.cost);
                    const word = 'ABC'[q.j] + ' · ' + q.start + '–' + q.end + units;
                    return _jsxs("g", { "key": q.start, ...spot(prefix + 'burst' + q.start, word), children: [q.cost > 0 && _jsxs("g", { children: [_jsx("rect", { "x": switchLeft, "y": y0, "width": x - switchLeft, "height": bars, "fill": `url(#${pattern})`, "opacity": time >= q.start ? 1 : .35 }), _jsx("path", { "d": `M${switchLeft} ${y0 + bars}L${x} ${y0}`, "stroke": ink, "strokeWidth": Math.min(1.7, (x - switchLeft) * .45) })] }), _jsx("rect", { "x": x, "y": y0, "width": width, "height": bars, "fill": tint(tone, 16), "stroke": tone, "strokeWidth": Math.min(.96, width * .25), "rx": Math.min(3, width * .12) }), run > 0 && _jsx("rect", { "x": x, "y": y0, "width": run, "height": bars, "fill": tone, "rx": Math.min(3, width * .12) }), width > 24 && bars > 15 && (run === width || !run) && _jsx(Label, { "x": x + width / 2, "y": Y(q.j) + 5, "width": width - 4, "size": 15, "text": String(size), "tone": run === width ? 'var(--lab-paper)' : navy })] });
                }), _jsx(Guide, { "x": X(time), "u": X(time), "y": Y(0) - bars / 2 - 3, "v": Y(2) + bars / 2 + 3, "color": navy, "width": 2, "dash": false }), _jsx("path", { "fill": warm, "d": `M${X(f.first[2]!)} ${Y(2) - bars / 2}l-5 -7h10z` }), showPlan && _jsx(Label, { "x": w / 2, "y": Y(2) + here + 4, "width": w - 30, "text": (zh ? '工作 ' : 'Work ') + sum + units + '   ·   ' + steps + ' × ' + p.cost + units, "size": 16, "tone": navy })] });
    }
    const desc = showPlan ? (zh ? '斜线为切换，浅色为未运行的计划' : 'Hatching marks switches · pale bars are planned') :
        (zh ? '斜线是切换，浅色是计划。点 RR ' + quantum + ' ms 试用' : 'Hatching = switch · pale = planned · tap RR ' + quantum + ' ms');
    return _jsxs("g", { children: [_jsx("defs", { children: _jsx("pattern", { "id": pattern, "width": "6", "height": "6", "patternUnits": "userSpaceOnUse", children: _jsx("path", { "d": "M0 6L6 0M-1 1L1 -1M5 7L7 5", "fill": "none", "stroke": muted, "strokeWidth": 1.2 }) }) }), readout.map((v, j) => _jsx(Label, { "key": j, "x": [.15, .506, .856][j]! * w, "y": 19, "width": w * (j === 1 ? .41 : .275), "size": 16, "tone": navy, "text": v, "strong": true, "id": ['elapsed', 'overhead', 'started'][j]! })), plan(a, p.quantum!, first, 0), !showPlan && plan(b, quantum, first + delta, 1), _jsx(Guide, { "x": l, "y": axis, "u": r, "v": axis, "width": 1.7, "color": line, "dash": false }), seq(6).map(j => _jsx(Guide, { "key": j, "x": X(max * j / 5), "y": axis, "u": X(max * j / 5), "v": axis + 5, "dash": false, "color": muted })), _jsx("circle", { "cx": X(now), "cy": axis, "r": 6, "fill": navy }), _jsx(Drag, { "cx": X(now), "cy": axis, "r": 17, "control": "time", "value": x => Math.round((x - l) * max / (r - l)) }), _jsx(Label, { "x": l, "y": axis + 22, "width": l * 1.8, "size": 15, "text": "0", "tone": muted }), _jsx(Label, { "x": w / 2 - 4, "y": axis + 22, "width": w * .71, "size": 16, "text": bottom, "tone": navy, "id": "first" }), _jsx(Label, { "x": w * .913, "y": axis + 22, "width": w * .164, "size": 15, "text": max + units, "tone": muted }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 44 : 31), "width": w - 16, "text": desc, "size": 15, "tone": muted }), _jsx(Options, { "x": 10, "y": h - (compact ? 14 : 9), "w": w - 20, "items": ['FCFS', 'SJF', 'RR'], "control": "policy", "selected": p.policy! })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */