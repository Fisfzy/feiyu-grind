// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-expansion.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {universe} from "../../../core/model/lecture/labs/starlight.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Trace,turn,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Options,Tap} from "./step-paper.js";
export function Expansion({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = universe(p, t), start = universe(p, 0);
    const group = counterpart ? [p, counterpart] : [p];
    const scale = (w - 66) / (8 * Math.max(...group.map(q => q.spacing!)));
    const X = (i: number) => w / 2 + a.coord(i) * scale, U = (i: number) => w / 2 + start.coord(i) * scale;
    const nearLeft = p.origin! <= 2;
    const before = compact ? 75 : 62, now = compact ? 147 : 121, gap = X(1) - X(0);
    const pastGap = U(1) - U(0);
    const symbol = Math.min(5.5, .28 * gap), square = Math.min(6, .32 * gap);
    const names = [...'ABCDE'], origin = p.origin!, target = p.source!, pair = names[origin] + ' → ' + names[target];
    const d = clean(a.distance, 6) + ' Mpc', speed = clean(a.speed, 6) + ' km/s', obs = compact ? 202 : 169;
    const slope = a.distance ? (zh ? '速度 / 距离 = ' : 'Speed / distance = ') + clean(a.speed / a.distance, 5) + ' km/s/Mpc' :
        (zh ? '目标就是原点，不能用 0 ÷ 0 求膨胀率' : 'Same galaxy · 0/0 gives no rate');
    const baseline = compact ? 281 : 229, curve = compact ? 343 : 273, L = compact ? 114 : 161;
    const maxWave = Math.max(...group.map(q => q.wave! * (1 + q.red!)));
    const pixels = (w - L - 16) / (1.26 * maxWave), u = a.wave * pixels, v = p.wave! * pixels;
    const waveLabel = 'λ = ' + clean(a.wave, 6) + ' nm', red = 'z = ' + clean(a.factor, 5);
    const adjust = (x: number) => 8 * Math.log(Math.max(1, (x - L) / v)) / Math.log1p(p.red!);
    const couple = (i: number) => names[i] + ' · ' + clean(a.coord(i), 5) + ' Mpc · ' + clean(a.coord(i) * p.hubble!, 5) + ' km/s';
    return _jsxs("g", { children: [_jsx(Txt, { "x": 9, "y": 23, "w": w * .18, "text": zh ? '选原点' : 'Origin', "c": muted, "align": "start", "size": 16 }), _jsx(Options, { "x": w * .22, "y": 23, "w": w * .76, "items": names, "control": "origin", "selected": origin, "at": "keep" }), [before, now].map((y, i) => _jsx(Txt, { "key": i, "x": nearLeft ? 10 : w - 10, "y": y - 9, "align": nearLeft ? 'start' : 'end', "w": w * .21, "size": 15, "c": muted, "text": i ? zh ? '此刻' : 'Now' : zh ? '发光时' : 'Emission' })), _jsx(Guide, { "x": w / 2, "y": before - 19, "u": w / 2, "v": now + 20, "color": blue }), _jsx(Guide, { "x": 18, "y": before, "u": w - 18, "v": before, "color": faint, "dash": false }), _jsx(Guide, { "x": 18, "y": now, "u": w - 18, "v": now, "color": muted, "dash": false }), seq(4).map(j => _jsx("path", { "key": j, "d": `M${U(j)} ${before}H${U(j + 1)}L${X(j + 1)} ${now}H${X(j)}Z`, "fill": blue, "fillOpacity": j % 2 ? .033 : .11 })), seq(5).map(j => _jsxs("g", { "key": j, ...spot('galaxy' + j, couple(j)), children: [_jsx(Guide, { "x": U(j), "y": before, "u": X(j), "v": now, "color": j === target ? warm : j === origin ? blue : muted, "width": j === target ? 2.3 : 1.4, "dash": j !== target }), _jsx(Dot, { "x": U(j), "y": before, "open": true, "c": j === target ? warm : j === origin ? blue : muted, "r": Math.min(4.2, .22 * pastGap) }), j === origin ? _jsx("rect", { "x": X(j) - square, "y": now - square, "width": square * 2, "height": square * 2, "fill": blue, "stroke": paper }) : _jsx(Dot, { "x": X(j), "y": now, "r": symbol, "c": j === target ? warm : ink }), j === target && _jsx("circle", { "cx": X(j), "cy": now, "r": Math.min(10, gap * .45), "fill": "none", "stroke": warm, "strokeWidth": Math.min(2.5, gap * .17) }), (gap > 21 || j === target || j === origin) && _jsx(Txt, { "x": gap <= 21 && j === target && j !== origin ? U(j) : X(j), "y": gap <= 21 && j === target && j !== origin ? before - 12 : now + 26, "w": 23, "c": j === origin ? blue : j === target ? warm : ink, "text": names[j]!, "size": 16, "bold": j === target || j === origin }), gap > 26 && _jsx(Tap, { "x": X(j), "y": now, "w": Math.min(47, gap), "h": 45, "control": "origin", "value": j, "label": (zh ? '原点 ' : 'Origin ') + names[j], "at": "keep" })] })), Math.abs(X(target) - w / 2) > 1 && _jsx("path", { "d": `M${w / 2} ${now - 27}v-9m0 4.5H${X(target)}m0 -4.5v9`, "stroke": warm, "strokeWidth": 2, "fill": "none" }), _jsx(Txt, { "x": w * .295, "y": obs, "w": w * .55, "text": pair + '   ' + d, "c": warm, "id": "separation", "bold": true }), _jsx(Txt, { "x": w * .775, "y": obs, "w": w * .405, "text": speed, "c": warm, "bold": true, "id": "speed" }), _jsx(Txt, { "x": w / 2, "y": obs + 25, "w": w - 16, "text": slope, "id": "ratio", "size": 16 }), [v, u].map((length, i) => {
                const mid = i ? curve : baseline, dye = i ? teal : muted, half = compact ? 15 : 12;
                const visible = Math.min(3, (w - L - 14) / length);
                return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": 9, "y": mid + 5, "w": L - 17, "text": clean(i ? a.wave : p.wave!, 6) + ' nm', "c": dye, "size": 16, "align": "start", "id": i ? 'lambda' : 'emission', "word": i ? waveLabel : 'λ₀ = ' + clean(p.wave!, 6) + ' nm' }), _jsx(Guide, { "x": L, "y": mid, "u": w - 14, "v": mid, "dash": false, "color": faint }), length < 5 ? _jsx(Txt, { "x": (w + L) / 2, "y": mid + 5, "w": w - L - 16, "size": 15, "text": zh ? '波峰间距小于图示精度' : 'Crests too close to resolve', "c": muted }) : _jsxs("g", { children: [_jsx(Trace, { "points": poly(146, f => [L + visible * length * f, mid - half * Math.cos(turn * visible * f)]), "c": dye, "width": i ? 2.8 : 1.9, "dash": i ? undefined : '4 3' }), [L, L + length].map((x, j) => _jsx(Dot, { "key": j, "x": x, "y": mid - half, "c": dye, "r": 4.8, "open": !i }))] })] });
            }), v >= 5 && [0, 1].map(i => _jsx(Guide, { "key": i, "x": L + i * v, "y": baseline - (compact ? 15 : 12), "u": L + i * u, "v": curve - (compact ? 15 : 12), "color": teal, "width": 1.6 })), u >= 5 && p.red! > 0 && _jsx(Drag, { "cx": L + u, "cy": curve - (compact ? 15 : 12), "control": "time", "value": adjust, "label": zh ? '拖相邻波峰回看' : 'Scrub by crest spacing' }), _jsx(Txt, { "x": w / 2, "y": h - 10, "w": w - 18, "text": (zh ? '同一束光的峰距 ' : 'Same light, crest spacing ') +
                    '×' + clean(1 + a.factor, 5) + '  ·  ' + red, "c": teal, "id": "redshift", "size": 16 })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */