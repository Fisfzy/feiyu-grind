// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/embedded-pwm.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {countScale,pwm} from "../../../core/model/lecture/labs/embedded-pwm.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Scale,Tap} from "./step-paper.js";
type Pulse = ReturnType<typeof pwm>;
const num = (n: number) => digits(n, 6);
const time = (us: number) => us >= 1000 ? num(us / 1000) + ' ms' : num(us) + ' μs';
const freq = (hz: number) => hz >= 1e6 ? num(hz / 1e6) + ' MHz' : hz >= 1000 ? num(hz / 1000) + ' kHz' : num(hz) + ' Hz';
function CountQuestion({ p, zh, compact }: SceneProps) {
    const { w, h } = space(compact), { min, max } = countScale(p), top = p.top!;
    const cells = top > 3 ? [0, 1, '…', top, 0] : [...seq(top + 1), 0], step = (w - 46) / cells.length;
    const y = h * .37, x = (i: number) => 23 + (i + .5) * step;
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": y - 72, "width": w - 30, "text": zh ? '每一拍读一次计数器' : 'Read the counter once per tick', "size": 20, "strong": true }), cells.map((v, i) => _jsxs("g", { "key": i, children: [i !== 0 && _jsx("path", { "stroke": muted, "strokeWidth": 1.5, "fill": "none", "d": `M${x(i) - step * .66} ${y}h${step * .28}m-5 -5l5 5-5 5` }), _jsx("circle", { "cx": x(i), "cy": y, "r": Math.min(30, step * .33), "fill": blue, "fillOpacity": i === cells.length - 1 ? 0 : .07, "stroke": i === cells.length - 1 ? muted : blue, "strokeWidth": 1.8, "strokeDasharray": i === cells.length - 1 ? '4 5' : undefined }), _jsx(Label, { "x": x(i), "y": y + 6, "width": step * .62, "text": String(v), "strong": true, "tone": i === cells.length - 1 ? muted : blue })] })), _jsx(Label, { "x": x(0), "y": y + 53, "width": step, "text": zh ? '起点' : 'Start', "size": 16 }), _jsx(Label, { "x": x(cells.length - 1), "y": y + 53, "width": step + 20, "text": zh ? '下一轮' : 'Next cycle', "size": 16 }), _jsx(Scale, { "w": w, "y": h - 51, "start": min, "n": max - min + 1, "answer": -1, "word": zh ? '每周期拍数' : 'Ticks per cycle' })] });
}
// 只在周期差距过大时改为局部一轮，保留这一轮真实的起止时刻，避免画出混叠的脉冲。
function Wave({ a, t, span, w, hi, lo, zh }: {
    a: Pulse;
    t: number;
    span: number;
    w: number;
    hi: number;
    lo: number;
    zh: boolean;
}) {
    const start = span / a.period > 6 ? Math.max(0, Math.ceil(t / a.period) - 1) * a.period : 0;
    const width = span / a.period > 6 ? a.period : span;
    const l = 41, r = w - 32, X = (v: number) => l + (r - l) * Math.min(1, Math.max(0, v / width));
    const x = X(t - start), edge = X(a.width), current = a.level ? hi : lo;
    const word = (zh ? '当前计数 ' : 'Counter ') + a.count + ' · ' + num(t) + ' μs';
    return _jsxs("g", { children: [[hi, lo].map((y, i) => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": l, "y": y, "u": r, "v": y, "color": faint }), _jsx(Tag, { "x": l - 20, "y": y + 6, "color": i ? blue : teal, "strong": true, children: 1 - i })] })), seq(9).map(i => _jsx(Guide, { "key": i, "x": X(i * width / 8), "u": X(i * width / 8), "y": hi - 4, "v": lo + 7, "color": faint, "width": 1, "dash": false })), seq(Math.ceil(width / a.period)).map(i => {
                const x0 = X(i * a.period), cross = X(i * a.period + a.width), x1 = X((i + 1) * a.period);
                const switches = a.high > 0 && a.high < a.ticks;
                return _jsxs("g", { "key": i, children: [a.high > 0 && _jsxs("g", { ...spot('high' + i, (zh ? '高电平 ' : 'High ') + num(a.width) + ' μs'), children: [_jsx("rect", { "x": x0, "y": hi, "width": cross - x0, "height": lo - hi, "fill": teal, "opacity": .11 }), _jsx("path", { "d": `M${x0} ${hi}H${cross}`, "stroke": teal, "strokeWidth": 4, "fill": "none" })] }), switches && i * a.period + a.width <= width && _jsx("path", { "d": `M${cross} ${hi}V${lo}`, "stroke": warm, "strokeWidth": 3 }), a.high < a.ticks && _jsx("path", { "d": `M${cross} ${lo}H${x1}`, "stroke": blue, "strokeWidth": 4 }), switches && (i + 1) * a.period <= width && _jsx("path", { "d": `M${x1} ${lo}V${hi}`, "stroke": ink, "strokeWidth": 2.7 })] });
            }), _jsx(Guide, { "x": x, "u": x, "y": hi - 8, "v": lo + 8, "color": ink }), _jsx(Pin, { "x": x, "y": current, "r": 6.5, "color": a.level ? teal : blue, "word": word, "id": "sample" }), _jsx("path", { "d": a.compare > a.ticks ? `M${edge + 10} ${hi - 10}l-12 -8v16z` : `M${edge} ${hi - 4}l-8 -12h16z`, "fill": warm, ...spot('compare', 'C = ' + a.compare) }), _jsx(Drag, { "cx": edge, "cy": hi - 10, "r": 19, "control": "compare", "fixed": true, "value": u => Math.round((u - l) * width * a.clock / (r - l)) }), _jsx("circle", { "cx": x, "cy": lo + 9, "r": 5, "fill": ink, "stroke": paper, "strokeWidth": 1.6 }), _jsx(Drag, { "cx": x, "cy": lo + 9, "r": 21, "control": "time", "label": zh ? '逐拍回看' : 'Scrub ticks', "fixed": true, "value": u => Math.round((start + (u - l) * width / (r - l)) * a.clock) / a.clock }), _jsx(Tag, { "x": l - 4, "y": lo + 31, "anchor": "start", "size": 16, "color": muted, children: num(start) }), _jsxs(Tag, { "x": r + 4, "y": lo + 31, "anchor": "end", "size": 16, "color": muted, children: [num(start + width), "\u03BCs"] })] });
}
// 放大连续的五拍，中央保持当前计数。跨过末拍时仍可点到邻周期的计数。
function Detail({ a, y, w, zh, span }: {
    a: Pulse;
    y: number;
    w: number;
    zh: boolean;
    span: number;
}) {
    const left = 78, right = w - 20, dx = (right - left) / 5;
    return _jsxs("g", { children: [_jsx(Tag, { "x": 36, "y": y + 2, "size": 16, "color": muted, children: zh ? '逐拍' : 'Ticks' }), _jsx(Tag, { "x": 36, "y": y + 25, "size": 16, "color": muted, children: "CNT" }), seq(5).map(i => {
                const k = a.elapsed + i - 2, c = ((k % a.ticks) + a.ticks) % a.ticks;
                const on = c < a.compare, color = on ? teal : blue, x = left + i * dx;
                const prev = (c + a.top) % a.ticks < a.compare, b = on ? y - 13 : y + 2;
                const at = k < 0 || k / a.clock > span ? c : k;
                const label = `CNT ${c} · ${zh ? on ? '高' : '低' : on ? 'High' : 'Low'}`;
                return _jsxs("g", { "key": i, ...spot('tick' + i, label), children: [i === 2 && _jsx("rect", { "x": x + 2, "y": y - 22, "width": dx - 4, "height": 56, "rx": 6, "fill": color, "fillOpacity": .12, "stroke": color, "strokeWidth": 1.8 }), _jsx("path", { "d": `M${x} ${i && prev !== on ? (prev ? y - 13 : y + 2) : b}V${b}h${dx}`, "stroke": color, "strokeWidth": 3, "fill": "none" }), i !== 0 && i !== 2 && i !== 3 && _jsx(Guide, { "x": x, "y": y + 11, "u": x, "v": y + 25, "color": faint, "dash": false }), _jsx(Label, { "x": x + dx / 2, "y": y + 25, "width": dx - 7, "size": 18, "text": String(c), "tone": i === 2 ? color : ink, "strong": i === 2 }), _jsx(Tap, { "x": x + dx / 2, "y": y + 5, "w": dx - 1, "h": 54, "control": "time", "label": label, "value": at / a.clock })] });
            })] });
}
function Settings({ a, w, y, zh }: {
    a: Pulse;
    w: number;
    y: number;
    zh: boolean;
}) {
    return _jsx("g", { children: (['compare', 'top'] as const).map((key, i) => {
            const left = i * w / 2, dx = w / 6;
            return _jsxs("g", { "key": key, children: [_jsx(Label, { "x": left + dx * .5, "y": y, "width": dx - 8, "text": i ? zh ? '上限' : 'Top' : 'C', "tone": muted, "size": 16 }), (i ? [999, 1999] : [250, 750]).map((v, j) => {
                        const x = left + (j + 1.5) * dx, on = a[key] === v;
                        return _jsxs("g", { "key": v, children: [_jsx(Label, { "x": x, "y": y, "width": dx - 6, "text": String(v), "tone": on ? blue : ink, "strong": on, "size": 17 }), on && _jsx(Guide, { "x": x - 15, "y": y + 6, "u": x + 15, "v": y + 6, "color": blue, "width": 2.5, "dash": false }), _jsx(Tap, { "x": x, "y": y - 5, "w": dx, "h": 34, "control": key, "value": v, "at": "keep", "label": (i ? zh ? '计数上限 ' : 'Top count ' : zh ? '比较值 ' : 'Compare ') + v })] });
                    })] });
        }) });
}
export function Pwm(props: SceneProps) {
    const { p, t, zh, compact, counterpart, trying, pairHeight } = props, mark = useMark();
    const { w, h: normal } = space(compact), h = pairHeight ?? normal, tall = h === 400;
    const a = pwm(p, t), span = Math.max(a.period, counterpart ? pwm(counterpart, 0).period : 0, t);
    if (waitingForMark(mark))
        return _jsx(CountQuestion, { ...props });
    const { min, max } = countScale(p), on = !!a.level;
    const hi = tall ? 98 : 78, lo = tall ? 159 : 125, detail = tall ? 224 : 185;
    const line = tall ? 294 : 246;
    const cycle = (zh ? '计数周期 ' : 'Timer ') + time(a.period) + ' · ' + freq(a.hz);
    const duty = (zh ? '高 ' : 'High ') + a.high + ' / ' + a.ticks + ' = ' + num(a.duty) + '%';
    const cmp = a.count === a.compare ? '=' : on ? '<' : '>';
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .24, "y": 21, "width": w * .46, "text": a.clock + ' MHz · 0…' + a.top, "size": 17, "id": "timer" }), _jsx(Label, { "x": w * .753, "y": 21, "width": w * .46, "text": (zh ? '高电平条件 ' : 'High if ') + 'CNT < C', "size": 17, "tone": muted }), _jsxs("g", { "transform": `translate(0 ${tall ? 59 : 49})`, children: [_jsx(Label, { "x": w * .188, "y": 0, "width": w * .33, "text": 'CNT ' + a.count, "id": "count", "size": 21, "tone": blue, "strong": true }), _jsx(Tag, { "x": w * .36, "y": 0, "color": ink, "strong": true, children: cmp }), _jsx(Label, { "x": w * .503, "y": 0, "width": w * .25, "text": String(a.compare), "id": "limit", "size": 21, "tone": warm, "strong": true }), _jsx(Tag, { "x": w * .666, "y": 0, "color": muted, children: "\u2192" }), _jsx(Label, { "x": w * .838, "y": 0, "width": w * .28, "text": on ? zh ? '高电平 1' : 'High 1' : zh ? '低电平 0' : 'Low 0', "id": "level", "size": 20, "tone": on ? teal : blue, "strong": true })] }), _jsx(Wave, { ...{ a, t, span, w, hi, lo, zh } }), _jsx(Detail, { ...{ a, w, zh, span }, "y": detail }), mark ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": line, "width": w - 20, "text": zh ? `0 到 ${a.top}，两头都算` : `Include both 0 and ${a.top}`, "strong": true }), _jsx(Scale, { "w": w, "y": h - 44, "start": min, "n": max - min + 1, "answer": mark.phase === 'done' ? a.ticks : -1 })] }) : _jsxs("g", { children: [_jsx(Label, { "x": w * .5, "y": line, "width": w - 20, "text": duty, "tone": teal, "size": 21, "strong": true, "id": "duty" }), _jsx(Label, { "x": w * .5, "y": line + (tall ? 33 : 28), "width": w - 22, "size": 18, "text": cycle, "id": "period" }), trying && !counterpart ? _jsx(Settings, { "a": a, "w": w, "y": h - 15, "zh": zh }) : _jsx(Label, { "x": w / 2, "y": h - 14, "width": w - 16, "size": 17, "tone": muted, "text": (zh ? '高电平时间 ' : 'High time ') + num(a.width) + ' μs', "id": "width" })] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */