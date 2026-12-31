// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-realtime.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {irq,irqLimit} from "../../../core/model/lecture/labs/learning.js";
import {useId} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,paper,PlaceOnAxis,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label} from "./step-paper.js";
const gold = 'var(--lab-ochre)';
// 屏蔽区拖动期间固定量程。先猜用题面给定的刻度，对比时两边的起点、单位和截止线共用同一把尺。
function limit(p: SceneProps['p'], maskEnd: number) {
    const end = Math.max(maskEnd, p.mask!, p.arrival!) + p.isr! + p.work!;
    return 4 * Math.ceil(Math.max(end, p.arrival! + p.deadline!) / 4);
}
export function RealTime({ p, t, zh, compact, counterpart, rulers }: SceneProps) {
    const mark = useMark(), hide = waitingForMark(mark), pattern = useId().replace(/[^a-z0-9]/gi, '') + '-late';
    const { w } = space(compact), a = irq(p), arrive = p.arrival!, mask = p.mask!;
    const bound = rulers?.find(c => c.key === 'mask')?.max ?? mask;
    const max = mark ? irqLimit(p) : Math.max(limit(p, bound), counterpart ? limit(counterpart, bound) : 0);
    const left = compact ? 33 : 43, right = w - left, unit = (right - left) / max, X = (v: number) => left + unit * v;
    const maskY = compact ? 76 : 61, dueY = compact ? 136 : 105, bar = compact ? 181 : 141;
    const axis = compact ? 228 : 182;
    const partsY = compact ? 286 : 239, resultY = compact ? 382 : 305;
    const room = compact ? 150 : 168;
    const outside = X(a.due) + room + 14 <= right ? 1 : X(arrive) - room - 14 >= left ? -1 : 0;
    const budget = outside === 1 ? X(a.due) + room / 2 + 13 : outside === -1 ? X(arrive) - room / 2 - 13 : w / 2;
    const entered = !hide && t >= 2, released = !hide && t >= 3, done = t >= 4 && (!mark || mark.phase === 'done');
    const late = done && a.slack < 0, early = done && a.slack > 0;
    const tone = late ? warm : teal;
    const segments = [
        [arrive, a.start, entered, zh ? '等待' : 'Wait', gold],
        [a.start, a.wake, released, zh ? '中断' : 'ISR', blue],
        [a.wake, a.finish, done, zh ? '任务' : 'Task', teal],
    ] as const;
    const result = a.slack < 0 ? (zh ? '晚 ' : 'Late ') + (-a.slack) + ' ms' : a.slack === 0 ? (zh ? '正好赶上' : 'On time · 0 ms') :
        (zh ? '还剩 ' : 'Slack ') + a.slack + ' ms';
    const stage = released ? (zh ? '任务在 ' + a.wake + ' ms 开始' : 'Task starts at ' + a.wake + ' ms') :
        entered ? (zh ? '中断在 ' + a.start + ' ms 开始处理' : 'ISR starts at ' + a.start + ' ms') :
            (zh ? '从信号到达开始计时' : 'Timing begins at arrival');
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .235, "y": 21, "text": (zh ? '信号到达  ' : 'Arrival  ') + arrive + ' ms', "width": w * .46, "size": 17, "strong": true, "id": "arrival" }), _jsx(Label, { "x": w * .75, "y": 21, "text": (zh ? '截止  ' : 'Due  ') + a.due + ' ms', "width": w * .47, "size": 17, "tone": warm, "strong": true, "id": "deadline" }), _jsx(Label, { "x": w / 2, "y": maskY - 16, "width": w - 15, "text": (zh ? '屏蔽到 ' : 'Unmask at ') + mask + ' ms', "tone": muted, "size": 16, "id": "task0" }), _jsx(Guide, { "x": left, "y": maskY, "u": right, "v": maskY, "color": faint, "width": 2, "dash": false }), _jsx("rect", { "x": left, "y": maskY - 7, "width": X(mask) - left, "height": 14, "fill": muted, "opacity": .72, "rx": 3 }), _jsx(Guide, { "x": X(arrive), "u": X(arrive), "y": maskY - 9, "v": axis, "color": ink, "width": 1.8 }), _jsx(Guide, { "x": X(a.due), "u": X(a.due), "y": maskY - 9, "v": axis, "color": warm, "width": 2.2 }), _jsx("circle", { "cx": X(mask), "cy": maskY, "r": 9, "fill": ink, "stroke": paper, "strokeWidth": 2 }), _jsx(Drag, { "cx": X(mask), "cy": maskY, "control": "mask", "at": "end", "fixed": true, "value": x => Math.round((x - left) / unit), "r": 21 }), !outside && _jsx("rect", { "x": w / 2 - room / 2, "y": dueY - 32, "width": room, "height": 23, "fill": paper }), _jsx(Label, { "x": budget, "y": dueY + (outside ? 5 : -15), "width": room, "size": 16, "text": (zh ? '可用时间 ' : 'Budget ') + p.deadline + ' ms', "id": "budget" }), _jsx("path", { "d": 'M' + X(arrive) + ' ' + (dueY - 7) + 'v14m0 -7H' + X(a.due) + 'm0 -7v14', "stroke": ink, "strokeWidth": 2.6, "fill": "none", ...spot('window', arrive + ' → ' + a.due + ' ms', 'line') }), _jsx("circle", { "cx": X(arrive), "cy": dueY, "r": 4.1, "fill": ink }), _jsx("circle", { "cx": X(a.due), "cy": dueY, "r": 4.1, "fill": warm }), _jsx(Guide, { "x": left, "u": right, "y": bar, "v": bar, "dash": false, "color": faint, "width": 1.6 }), t >= 1 && !hide && _jsx("circle", { "cx": X(arrive), "cy": bar, "r": 5, "fill": ink }), segments.map(([l, r, on, label, col], i) => {
                const center = w * (i + .5) / 3;
                const value = i === 0 && !entered ? '?' : String(r - l);
                return _jsxs("g", { "key": i, children: [on && _jsxs("g", { ...spot('segment' + i, label + '  ' + l + ' → ' + r + ' ms', 'line'), children: [_jsx("rect", { "x": X(l), "y": bar - 11, "width": X(r) - X(l), "height": 22, "fill": col, "fillOpacity": i === 0 ? .53 : .93 }), _jsx(Guide, { "x": X(l), "y": bar - 10, "u": X(l), "v": bar + 10, "color": paper, "dash": false, "width": 1.5 })] }), _jsx(Label, { "x": center, "y": partsY, "id": 'task' + (i + 1), "text": label + ' ' + value + ' ms', "tone": col, "width": w / 3 - 14, "size": 16, "strong": on }), on && _jsx(Label, { "x": center, "y": partsY + 25, "id": 'interval' + i, "text": l + ' → ' + r, "tone": muted, "width": w / 3 - 11, "size": 16 }), i > 0 && _jsx(Tag, { "x": w * i / 3, "y": partsY, "size": 16, "color": muted, children: "+" })] });
            }), done && _jsxs("g", { ...spot('span', (zh ? '总响应 ' : 'Response ') + a.response + ' ms'), children: [late && _jsxs("g", { children: [_jsx("defs", { children: _jsx("pattern", { "id": pattern, "width": 7, "height": 7, "patternUnits": "userSpaceOnUse", children: _jsx("path", { "d": "M-1 1l2 -2M0 7l7 -7M6 8l2 -2", "stroke": paper, "fill": "none", "strokeWidth": 2 }) }) }), _jsx("rect", { "x": X(a.due), "y": bar - 11, "width": -a.slack * unit, "height": 22, "fill": "none", "stroke": warm, "strokeWidth": 2.4 }), _jsx("rect", { "x": X(a.due), "y": bar - 11, "width": -a.slack * unit, "height": 22, "fill": 'url(#' + pattern + ')' })] }), early && _jsx("rect", { "x": X(a.finish), "y": bar - 10, "width": a.slack * unit, "height": 20, "fill": teal, "fillOpacity": .07, "stroke": teal, "strokeDasharray": "4 4", "strokeWidth": 1.6 }), a.slack !== 0 && _jsx("path", { "d": 'M' + X(a.finish) + ' ' + (bar + 18) + 'v8m0 -4H' + X(a.due) + 'm0 -4v8', "stroke": tone, "strokeWidth": 2.3, "fill": "none" }), _jsx(Guide, { "x": X(a.finish), "y": bar - 12, "u": X(a.finish), "v": axis, "color": tone, "width": 2.3, "dash": false })] }), _jsx(Guide, { "x": left, "u": right, "y": axis, "v": axis, "dash": false, "color": ink }), seq(max <= 32 ? max + 1 : 9).map(i => {
                const v = max <= 32 ? i : i * max / 8, major = max <= 32 ? v % (max <= 12 ? 2 : max / 4) === 0 : !(i % 2);
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(v), "u": X(v), "y": axis - 3, "v": axis + (major ? 7 : 3), "color": muted, "dash": false }), major && _jsx(Label, { "x": X(v), "y": axis + 26, "width": max <= 12 ? 2 * unit - 2 : Math.min(68, left * 2 - 4), "text": String(v), "tone": muted, "size": 16 })] });
            }), mark?.value !== undefined && _jsx("circle", { "data-mark": "", "cx": X(mark.value), "cy": axis, "r": 14, "fill": "none", "strokeDasharray": "5 3", "strokeWidth": 2.3, "stroke": gold, ...spot('guess', mark.describe(mark.value)) }), done && _jsx("path", { "data-answer": "", "d": 'M' + X(a.finish) + ' ' + (axis - 9) + 'l9 9-9 9-9-9z', "fill": tone, "stroke": paper, "strokeWidth": 1.5, ...spot('finish', a.finish + ' ms') }), _jsx(PlaceOnAxis, { "x": left - 15, "y": axis - 23, "width": right - left + 30, "height": 59, "zero": left, "unit": unit }), done ? _jsxs("g", { children: [_jsx(Label, { "x": compact ? w / 2 : w * .163, "y": compact ? 352 : resultY, "width": compact ? w - 14 : w * .31, "text": (zh ? '总响应 ' : 'Response ') + a.response + ' ms', "size": 17, "tone": ink }), _jsx(Label, { "x": compact ? w * .304 : w * .511, "y": resultY, "width": compact ? w * .59 : w * .36, "text": (zh ? '完成时刻 ' : 'Finish ') + a.finish + ' ms', "strong": true, "size": 18, "tone": ink, "id": "end" }), _jsx(Label, { "x": compact ? w * .8 : w * .837, "y": resultY, "text": result, "width": compact ? w * .389 : w * .31, "tone": tone, "strong": true, "size": 18, "id": "late" })] }) : !hide && _jsx(Label, { "x": w / 2, "y": compact ? 366 : resultY, "width": w - 14, "text": stage, "tone": ink, "size": 17, "id": "event" })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */