// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/foundry-clock.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { earlyWindow, margins, timingEnd } from "../../../core/model/lecture/labs/foundry-time.js";
import { clamp,fmt } from "../../../core/model/lecture/labs/lab-kit.js";
import { niceTop } from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { print,sheet } from "./foundry-paper.js";
import { blue,Drag,faint,Guide,ink,muted,paper,PlaceOnAxis,type SceneProps,spot,Tag,teal,useMark,waitingForMark,warm } from "./paper.js";
import { extent,Label } from "./step-paper.js";
const ns = (v: number) => fmt(v, 5) + ' ns';
// 同一题只改周期时，不要连数据沿也跟着平移。手动操作按滑块的固定窗口取坐标，
// 讲解时保持时间一排放大，下面一排用相同数量级的整段刻度，容纳大多数相邻改动。
function timeSpan(v: SceneProps, first: boolean) {
    const { p, rulers, trying, counterpart } = v;
    const lo = (key: string) => rulers?.find(c => c.key === key)?.min ?? p[key]!;
    const hi = (key: string) => rulers?.find(c => c.key === key)?.max ?? p[key]!;
    const lower = (q: typeof p) => first ? q.skew! : margins(q).deadline;
    const min = Math.min(0, lower(p), lower(counterpart ?? p), trying && first ? lo('skew') : 0);
    if (trying && rulers?.length) {
        const limit = first ? Math.max(hi('early'), hi('skew') + hi('hold')) :
            Math.max(hi('late'), hi('period') + hi('skew'), hi('period'));
        return { min, max: niceTop(+limit.toPrecision(12)) };
    }
    const end = Math.max(timingEnd(p), timingEnd(counterpart ?? p));
    const scale = 10 ** Math.floor(Math.log10(end));
    const max = first ? Math.max(earlyWindow(p), earlyWindow(counterpart ?? p)) :
        Math.max(2 * scale, niceTop(end));
    return { min, max };
}
function Path(v: SceneProps) {
    const { w, word } = sheet(v), { p, t, compact: c } = v, wait = waitingForMark(useMark());
    const x = c ? 39 : 57, r = w - x, y = c ? 41 : 31;
    const ff = (left: boolean) => {
        const u = left ? x : r;
        return _jsxs("g", { ...spot(left ? 'launch' : 'capture', left ? word('发射寄存器', 'Launch register') : word('接收寄存器', 'Capture register')), children: [_jsx("rect", { "x": u - 26, "y": y - 21, "width": 52, "height": 41, "stroke": print, "strokeWidth": 1.9, "rx": 4, "fill": "var(--lab-sky)", "fillOpacity": ".43" }), _jsx("path", { "d": `M${u - 9} ${y + 20}l9-8 9 8`, "stroke": print, "fill": "none", "strokeWidth": 1.7 }), _jsx(Tag, { "x": u, "y": y + 3, "size": 17, "strong": true, "color": print, children: left ? 'A · Q' : 'D · B' })] });
    };
    const rail = (first: boolean) => {
        const dt = first ? p.early! : p.late!, s = first ? -1 : 1, h = y + s * 14;
        const a = x + 26, b = w - x - 26;
        const color = first ? blue : teal, label = word(first ? '最早变化 ' : '最晚稳定 ', first ? 'First change ' : 'Settled by ') + ns(dt);
        const f = dt === 0 ? 1 : clamp(t / dt);
        const gap = Math.min(w / 2 - a - 12, extent(label) * 8.3 + 9), l = w / 2 - gap, r = w / 2 + gap;
        const pos = a + (b - a) * f;
        return _jsxs("g", { ...spot(first ? 'first-delay' : 'last-delay', label), children: [_jsx("path", { "d": `M${a} ${h}H${l}M${r} ${h}H${b}`, "stroke": faint, "strokeWidth": 2.7 }), !wait && _jsx("path", { "d": `M${a} ${h}H${Math.min(l, pos)}M${r} ${h}H${Math.max(r, pos)}`, "stroke": color, "strokeWidth": 2.8, "strokeDasharray": first ? '' : '5 4' }), !wait && (pos < l || pos > r) && _jsx("circle", { "cx": pos, "cy": h, "r": 5.5, "stroke": paper, "strokeWidth": 1.7, "fill": color }), _jsx(Label, { "x": w / 2, "y": h + 5, "text": label, "size": 16, "tone": color, "strong": true, "width": w - 2 * (x + 48) })] });
    };
    return _jsxs("g", { children: [ff(true), ff(false), rail(true), rail(false)] });
}
function Window({ v, first }: {
    v: SceneProps;
    first: boolean;
}) {
    const { w, word } = sheet(v), { p, t, compact: c } = v;
    const a = margins(p), marker = useMark(), wait = waitingForMark(marker), guess = marker?.value;
    const t0 = first ? a.first : a.next, bound = first ? a.protect : a.deadline, dt = first ? p.early! : p.late!;
    const slack = first ? a.hold : a.setup, key = first ? 'skew' : 'period';
    const start = c ? (first ? 94 : 243) : (first ? 75 : 197), l = c ? 63 : 94, r = w - (c ? 28 : 43);
    const ymin = start + 13, ymax = start + (c ? 88 : 74), tickY = ymax + 22;
    const { min, max } = timeSpan(v, first);
    const scale = (r - l) / (max - min);
    const x = (u: number) => l + scale * (u - min), read = (u: number) => min + (u - l) / scale;
    const req = first ? p.hold! : p.setup!, color = first ? blue : teal;
    const label = first ? word('保持 · 同一沿', 'Hold · same edge') : word('建立 · 下一沿', 'Setup · next edge');
    const base = first ? word('保持 ', 'Hold ') : word('建立 ', 'Setup ');
    const line = base + (slack < 0 ? word('差 ', 'short ') : word('余 ', 'spare ')) + ns(Math.abs(slack));
    const now = t >= Math.max(dt, bound) - 1e-10 || v.trying;
    const summary = wait ? base + ns(req) : now ? line : word('接收沿 ', 'Capture ') + ns(t0);
    const y1 = ymin + 15, y2 = ymax - 12;
    const clockX = x(t0), dataX = x(dt), limit = x(bound);
    const tone = slack < 0 ? warm : teal;
    const label2 = word('数据', 'Data');
    const moves = word('时钟', 'Clock');
    const step = (at: number, cy: number, tone: string, control: string, handle: string) => {
        const adjust = (n: number) => read(n) - (control === 'period' ? p.skew! : 0);
        return _jsxs("g", { ...spot('pin-' + control, handle), children: [_jsx("path", { "d": `M${l} ${cy + 8}H${at}v-16H${r}`, "fill": "none", "stroke": tone, "strokeWidth": 2.5 }), v.trying && _jsx("circle", { "cx": at, "cy": cy, "r": 6, "fill": tone, "stroke": paper, "strokeWidth": 1.6 }), _jsx(Drag, { "cx": at, "cy": cy, "r": 18, "control": control, "value": adjust, "fixed": true, "at": "end", "label": handle })] });
    };
    return _jsxs("g", { "data-check": first ? 'hold' : 'setup', children: [_jsx(Label, { "x": w * .25, "y": start, "text": label, "width": w * .48, "size": c ? 17 : 18, "tone": print, "strong": true }), _jsx(Label, { "x": w * .738, "y": start, "width": w * .50, "text": summary, "size": c ? 17 : 18, "tone": !wait && now ? tone : ink, "strong": true, "id": 'slack-' + key }), !wait && _jsxs("g", { ...spot('limit-' + key, word(first ? '保护到 ' : '稳定期限 ', first ? 'Protected until ' : 'Stable by ') + ns(bound)), children: [_jsx("rect", { "x": Math.min(clockX, limit), "y": ymin, "width": Math.abs(clockX - limit), "height": ymax - ymin, "fill": color, "opacity": ".12" }), _jsx(Guide, { "x": limit, "u": limit, "y": ymin, "v": ymax, "width": 1.9, "dash": true, "color": color }), now && _jsxs("g", { children: [_jsx("rect", { "x": Math.min(dataX, limit), "y": y2 - 13, "width": Math.abs(limit - dataX), "height": 26, "fill": tone, "opacity": ".21" }), _jsx("path", { "d": `M${limit} ${ymax}v-6m0 3H${dataX}m0-3v6`, "stroke": tone, "strokeWidth": 2.2, "fill": "none" })] })] }), _jsx(Guide, { "x": l, "u": r, "y": ymax + 3, "v": ymax + 3, "dash": false, "color": faint }), _jsx(Label, { "x": l * .45, "y": y1 + 5, "text": moves, "width": l - 10, "size": 16, "tone": muted }), _jsx(Label, { "x": l * .45, "y": y2 + 5, "text": label2, "width": l - 10, "size": 16, "tone": muted }), step(clockX, y1, print, key, (first ? word('接收时钟偏斜 ', 'Capture skew ') : word('下一接收沿 ', 'Next capture ')) + ns(t0)), step(dataX, y2, color, first ? 'early' : 'late', (first ? word('最早变化 ', 'First change ') : word('最晚稳定 ', 'Settle ')) + ns(dt)), (!wait && t <= max && t >= min) && _jsx("path", { "d": `M${x(t)} ${ymin + 4}l-4 -6h8Z M${x(t)} ${ymin + 4}V${ymax}`, "stroke": ink, "strokeWidth": 1.55, "fill": ink }), [0, .25, .5, .75, 1].map(f => {
                const value = min + (max - min) * f;
                return _jsxs("g", { "key": f, children: [_jsx("path", { "d": `M${x(value)} ${ymax + 3}v4`, "stroke": muted, "strokeWidth": 1.3 }), _jsx(Label, { "x": x(value), "y": tickY, "width": c ? 53 : 95, "text": fmt(value, 4), "size": 15, "tone": muted })] });
            }), _jsx(Tag, { "x": l * .32, "y": tickY, "size": 15, "color": muted, children: "ns" }), first && guess !== undefined && _jsxs("g", { ...spot('guess', word('你标的位置 ', 'Your mark ') + ns(guess)), children: [_jsx(Guide, { "x": x(guess), "u": x(guess), "y": ymin, "v": ymax, "color": warm, "width": 2.6 }), _jsx("path", { "d": `M${x(guess)} ${ymax + 2}l-7-10h14Z`, "fill": warm })] }), first && _jsx(PlaceOnAxis, { "x": x(0) - 15, "y": ymin - 5, "width": r - x(0) + 30, "height": tickY - ymin + 11, "zero": x(0), "unit": scale })] });
}
export function ClockCheck(v: SceneProps) {
    const { w, h, word } = sheet(v), { p } = v, wait = waitingForMark(useMark());
    if (p.early! > p.late!)
        return _jsxs("g", { "data-constraint": "", children: [_jsx(Label, { "x": w / 2, "y": h / 2 - 16, "width": w - 13, "text": word('最早变化晚于最晚稳定', 'First change is later than final settling'), "strong": true }), _jsx(Label, { "x": w / 2, "y": h / 2 + 19, "width": w - 12, "text": word('先减小最早变化时间，或增大最晚稳定时间。', 'Move the first change earlier or settling later.') })] });
    return _jsxs("g", { "data-foundry": "clockslack", children: [_jsx(Path, { ...v }), _jsx(Window, { "v": v, "first": true }), _jsx(Window, { "v": v, "first": false }), v.compact && !wait && _jsx(Label, { "x": w / 2, "y": h - 8, "width": w - 7, "text": word('阴影是时钟要求，虚线是界限。', 'Shading marks the requirement. Dashes mark the limit.'), "size": 16, "tone": muted })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */