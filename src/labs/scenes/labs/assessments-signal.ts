// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/assessments-signal.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {bins,frameSpec,spectrum} from "../../../core/model/lecture/labs/assessments-signal.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export {NMS} from "./c94-detection.js";
// 时间条、声谱和窗沿共用毫秒坐标。换音看实际采样点，不能用窗中心替整扇窗作判断。
export function Windowed({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = frameSpec(p, t), grid = spectrum(p), top = compact ? 127 : 104, base = h - (compact ? 129 : 98);
    const l = 52, r = w * (compact ? .68 : .69), height = base - top, dx = (r - l) / grid.length, dy = height / bins.length;
    const X = (ms: number) => l + dx / 2 + (r - l - dx) * ms / 160, Y = (v: number) => base - dy / 2 - (height - dy) * v / 1500;
    const powers = Array.from({ length: 21 }, () => [] as string[]);
    grid.forEach((row, i) => row.forEach((v, j) => {
        const k = Math.min(20, Math.round(20 * Math.sqrt(v)));
        if (k)
            powers[k]!.push('M' + (l + i * dx) + ' ' + (base - (j + 1) * dy) + 'h' + (dx + .14) + 'v' + (dy + .14) + 'h-' + (dx + .14) + 'Z');
    }));
    const lo = 500, hi = p.tone!, mid = (lo + hi) / 2, sw = p.kind === 1;
    const start = a.ms - Math.floor(p.samples! / 2) / 4, end = start + a.span;
    const after = Math.max(0, Math.min(p.samples!, p.samples! - Math.ceil((80 - start) * 4)));
    const x = X(a.ms), L = X(Math.max(0, start)), R = X(Math.min(160, end)), change = X(80);
    const strip = top - 26, origin = r + 17;
    // 保持右侧切片的横向增益；课外极低频的正负频谱可能重合，按两组共同的范围展开。
    const max = Math.min(hi, counterpart?.tone ?? hi) < 300 || Math.min(p.samples!, counterpart?.samples ?? 256) < 16 ? 2 : 1.25;
    const A = (v: number) => origin + v * (w - origin - 11) / max;
    const knots = [...new Set([...seq(241).map(i => 1500 * i / 240), lo, mid, hi])].sort((a, b) => a - b);
    const path = knots.map(f => A(a.at(f)) + ',' + Y(f)).join(' ');
    const time = (v: number) => digits(v, 5);
    const amp = (v: number) => v < 1e-12 ? '≈ 0' : digits(v, 5);
    const span = time(start) + ' – ' + time(end) + ' ms';
    const word = (zh ? '中心 ' : 'Center ') + time(a.ms) + ' ms';
    const detail = 'A(' + digits(mid, 6) + ' Hz) ' + (a.midpoint < 1e-12 ? '≈ 0' : '= ' + amp(a.midpoint)) +
        (sw ? (zh ? '\u3000后段 ' : '\u3000Post ') + after + '/' + p.samples : '');
    return _jsxs("g", { children: [_jsx(Options, { "x": 4, "y": 22, "w": w - 8, "selected": p.kind!, "control": "kind", "items": zh ? ['两音叠加', '80 ms 换音'] : ['Two tones', 'Switch at 80 ms'], "at": "keep" }), _jsx(Label, { "x": w / 2, "y": compact ? 59 : 54, "width": w - 10, "size": 17, "text": word + '\u3000·\u3000' + (zh ? '取样窗 ' : 'Window ') + span, "tone": warm, "strong": true, "id": "range" }), sw ? _jsxs("g", { children: [_jsx("path", { "d": 'M' + l + ' ' + strip + 'H' + change, "stroke": blue, "strokeWidth": 7 }), _jsx("path", { "d": 'M' + change + ' ' + strip + 'H' + r, "stroke": teal, "strokeWidth": 7 }), _jsx(Guide, { "x": change, "y": strip - 6, "u": change, "v": base, "color": teal, "width": 2 })] }) : _jsx("g", { children: [blue, teal].map((tone, i) => _jsx("path", { "key": i, "d": 'M' + l + ' ' + (strip - 3 + i * 6) + 'H' + r, "stroke": tone, "strokeWidth": 3 })) }), _jsx(Tag, { "x": l - 6, "y": strip + 5, "size": 16, "color": muted, "anchor": "end", children: "Hz" }), _jsx(Label, { "x": (r + w) / 2, "y": strip + 5, "width": w - r - 4, "text": zh ? '此刻振幅' : 'Amplitude', "size": 16, "tone": teal, "strong": true }), _jsx("rect", { "x": l, "y": top, "width": r - l, "height": height, "fill": blue, "opacity": ".045" }), _jsx("g", { "shapeRendering": "crispEdges", ...spot('spectrogram', (zh ? '频谱窗长 ' : 'Window ') + a.span + ' ms'), children: powers.map((d, k) => d.length ? _jsx("path", { "key": k, "d": d.join(''), "fill": blue, "fillOpacity": k / 20 }) : null) }), [0, 500, 1000, 1500].map(v => _jsxs("g", { "key": v, children: [_jsx(Tag, { "x": l - 7, "y": Y(v) + 5.5, "size": 16, "anchor": "end", "color": muted, children: v }), _jsx(Guide, { "x": l, "y": Y(v), "u": w - 9, "v": Y(v), "color": faint })] })), _jsx(Guide, { "x": origin, "y": top, "u": origin, "v": base, "color": muted, "dash": false }), _jsx("polygon", { "points": origin + ',' + Y(0) + ' ' + path + ' ' + origin + ',' + Y(1500), "fill": teal, "opacity": .12 }), _jsx("polyline", { "points": path, "stroke": teal, "strokeWidth": 2.3, "strokeLinejoin": "round", "fill": "none", ...spot('slice', word) }), [...new Set([lo, hi])].map(f => {
                const right = A(f === lo ? a.a : a.b), v = Y(f);
                return _jsxs("g", { "key": f, children: [_jsx(Guide, { "x": x, "y": v, "u": right, "v": v, "color": f === lo ? blue : teal, "width": 1.5 }), _jsx("circle", { "cx": right, "cy": v, "r": 4, "stroke": paper, "strokeWidth": 1.4, "fill": f === lo ? blue : teal })] });
            }), Math.hypot(Y(hi) - Y(mid), Math.min(Math.abs(A(a.a) - A(a.midpoint)), Math.abs(A(a.b) - A(a.midpoint)))) > 8 && _jsx("circle", { "cx": A(a.midpoint), "cy": Y(mid), "r": 3.4, "fill": paper, "stroke": warm, "strokeWidth": 1.8, ...spot('middle', digits(mid, 6) + ' Hz · ' + amp(a.midpoint)) }), _jsx("rect", { "x": L, "y": strip - 10, "width": R - L, "height": base - strip + 10, "stroke": warm, "strokeDasharray": "5 3", "fill": warm, "fillOpacity": .07 }), sw && change < R && _jsx("path", { "d": 'M' + Math.max(L, change) + ' ' + (strip + 9) + 'H' + R, "stroke": warm, "strokeWidth": 4 }), _jsx(Guide, { "x": x, "y": strip, "u": x, "v": base, "color": warm, "width": 2, "dash": false }), _jsx(Pin, { "x": x, "y": strip, "r": 7, "id": "center", "word": word, "color": warm }), _jsx(Drag, { "cx": x, "cy": strip, "control": "time", "value": u => 8 * (u - X(0)) / (X(160) - X(0)) }), [0, 80, 160].map(v => _jsx(Tag, { "key": v, "x": X(v), "y": base + 21, "size": 16, "color": v === 80 && sw ? teal : muted, children: v === 160 ? '160 ms' : v })), _jsx(Tag, { "x": A(1), "y": base + 21, "color": muted, "size": 16, children: "1" }), _jsx("path", { "d": 'M' + A(1) + ' ' + base + 'v-5', "stroke": muted, "strokeWidth": 2 }), _jsx(Label, { "x": compact ? w / 2 : w * .258, "y": base + 47, "width": compact ? w - 16 : w * .49, "size": 17, "text": (zh ? '窗长 ' : 'Window ') + a.span + ' ms\u3000·\u3000Δf = ' + digits(a.delta, 5) + ' Hz', "id": "window" }), _jsx(Label, { "x": compact ? w / 2 : w * .753, "y": compact ? base + 75 : base + 47, "width": compact ? w - 16 : w * .47, "size": 17, "tone": warm, "strong": true, "text": detail, "id": "midpoint" }), [16, 64, 256].map((n, j) => {
                const cx = w * (j + .5) / 3, on = n === p.samples;
                return _jsxs("g", { "key": n, children: [_jsx(Label, { "x": cx, "y": h - 15, "width": w / 3 - 6, "size": 17, "text": n / 4 + ' ms', "tone": on ? blue : muted, "strong": on }), on && _jsx(Guide, { "x": cx - 21, "y": h - 7, "u": cx + 21, "v": h - 7, "dash": false, "color": blue, "width": 2.6 }), _jsx(Tap, { "x": cx, "y": h - 20, "w": w / 3 - 6, "h": 38, "control": "samples", "value": n, "label": n / 4 + ' ms', "at": "keep" })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */