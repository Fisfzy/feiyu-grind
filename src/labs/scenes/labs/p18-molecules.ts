// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-molecules.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {molecules} from "../../../core/model/lecture/labs/waveflow-fluid.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,num,Pick,Trace,Txt} from "./p18-ink.js";
import {blue,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
type Gas = ReturnType<typeof molecules>;
function histogram(a: Gas, max: number, count: number) {
    const bins = seq(count).map(() => 0), dv = max / count;
    for (const m of a.dots)
        if (m.v < max)
            bins[Math.floor(m.v / dv)]!++;
    const density = bins.map(v => v / (dv * a.n));
    const high = Math.max(a.density(a.mode), ...density);
    return { bins, density, high, dv };
}
export function Box({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = molecules(p, t), other = counterpart ? molecules(counterpart, 0) : a;
    const d = compact ? 135 : 169, left = compact ? 14 : 15, top = compact ? 37 : 43, l = compact ? 22 : 219, right = w - 20;
    const floor = compact ? 279 : 198, height = compact ? 72 : 143, count = 18;
    // 在同一速度轴上比较两箱。柱高是概率密度，所有样本按三维速率入箱。
    const high = Math.max(a.sigma * 4.8, other.sigma * 4.8, ...a.dots.map(v => v.v), ...other.dots.map(v => v.v));
    const max = 2 ** Math.ceil(Math.log2(high * 1.001)), hist = histogram(a, max, count);
    const norm = Math.max(hist.high, counterpart ? histogram(other, max, count).high : 0);
    const X = (v: number) => l + (right - l) * v / max, Y = (v: number) => floor - height * v / norm;
    const U = (s: number) => left + 5 + (d - 10) * s, V = (s: number) => top + 5 + (d - 10) * s;
    const dots = a.dots.slice(0, 96), slow = dots.reduce((m, b) => b.v < m.v ? b : m), fast = dots.reduce((m, b) => b.v > m.v ? b : m);
    const chosen = slow.i === fast.i ? [slow] : [slow, fast], colors = [blue, warm] as const, names = ['A', 'B'];
    // 回查同一粒子的折返路径，取样保留原种子和次序。只需显示样本的前缀。
    const tail = seq(13).map(i => molecules({ ...p, number: dots.length }, Math.max(0, t - a.end * .003 * (12 - i))).dots);
    // 两个字母跟随同一对分子，在投影边缘或近邻处换到空着的一侧。
    const tags: {
        x: number;
        y: number;
    }[] = [];
    for (const q of chosen) {
        const around = seq(12).map(j => {
            const angle = j * Math.PI / 6;
            return { x: U(q.x) + 19 * Math.cos(angle), y: V(q.y) + 19 * Math.sin(angle) };
        });
        const spaceAt = (z: {
            x: number;
            y: number;
        }) => Math.min(z.x - left, left + d - z.x, z.y - top, top + d - z.y, ...chosen.map(m => Math.hypot(z.x - U(m.x), z.y - V(m.y)) - 5), ...tags.map(m => Math.hypot(z.x - m.x, z.y - m.y) - 8));
        tags.push(around.find(v => spaceAt(v) > 9) ?? around.reduce((u, v) => spaceAt(u) >= spaceAt(v) ? u : v));
    }
    const label = (i: number) => names[i] + '  ' + num(chosen[i]!.v, 4) + ' m/s';
    const temp = 'T = ' + num(p.temp!) + ' K';
    const theory = (zh ? '理论压强 ' : 'Theory ') + num(a.pressure) + ' kPa';
    const measured = (zh ? '六面冲量估压 ' : 'Wall impulses ') + (a.wallP === null ? zh ? '尚未计时' : 'No elapsed time' : num(a.wallP) + ' kPa');
    const likely = (zh ? '最概然 ' : 'Mode ') + num(a.mode, 4) + ' m/s', rms = (zh ? '方均根 ' : 'RMS ') + num(a.rms, 4) + ' m/s';
    const words = zh ? ['降到一半', '温度翻倍', '换样本'] : ['Half T', 'Double T', 'Resample'];
    const markers = w * .692;
    return _jsxs("g", { "role": "group", "aria-label": [temp, theory, measured, likely, rms].join(' · '), children: [_jsx(Txt, { "x": w * .19, "y": 21, "w": w * .35, "text": temp, "id": "T", "bold": true }), _jsx(Txt, { "x": w * .684, "y": 21, "w": w * .60, "text": theory, "id": "p", "c": blue, "bold": true }), _jsx("rect", { "x": left, "y": top, "width": d, "height": d, "rx": 3, "fill": paper, "stroke": ink, "strokeWidth": 1.9 }), dots.map(q => _jsx("circle", { "key": q.i, "cx": U(q.x), "cy": V(q.y), "r": 2.55, "opacity": .25 + .5 * q.z, "fill": q.v > a.rms ? paper : blue, "stroke": q.v > a.rms ? warm : blue, "strokeWidth": 1.25, ...spot('mol' + q.i, (zh ? '三维速率 ' : '3D speed ') + num(q.v) + ' m/s') })), chosen.map((q, i) => {
                const c = colors[i]!, word = label(i), x = U(q.x), y = V(q.y), tag = tags[i]!;
                return _jsxs("g", { "key": i, ...spot('picked' + i, word), children: [_jsx(Trace, { "points": tail.map(list => U(list[q.i]!.x) + ',' + V(list[q.i]!.y)).join(' '), "c": c, "width": 2.3 }), _jsx(Guide, { "x": x, "y": y, "u": tag.x, "v": tag.y, "color": c, "width": 1.3, "dash": false }), _jsx(Dot, { "x": x, "y": y, "c": c, "open": true, "r": 4.7 }), _jsx("circle", { "cx": tag.x, "cy": tag.y, "r": 8, "fill": paper }), _jsx(Txt, { "x": tag.x, "y": tag.y + 5, "w": 17, "text": names[i]!, "c": c, "size": 15, "bold": true }), _jsx(Txt, { "x": compact ? markers : 55 + 98 * i, "y": compact ? 78 + 32 * i : 241, "w": compact ? 202 : 90, "text": word, "c": c, "bold": true, "size": 16 })] });
            }), _jsx(Txt, { "x": compact ? markers : (l + right) / 2, "y": compact ? 49 : 43, "w": compact ? 210 : right - l, "text": (zh ? '样本 ' : 'Sample ') + a.n + '  ·  0–' + num(max) + ' m/s', "c": muted, "size": 16 }), hist.bins.map((v, i) => {
                const z = Y(hist.density[i]!), word = num(hist.dv * i) + '–' + num(hist.dv * (i + 1)) + ' m/s · ' + v;
                const k = chosen.findIndex(q => Math.floor(q.v / hist.dv) === i);
                return _jsx("rect", { "key": i, "x": X(hist.dv * i) + 1, "y": z, "width": (right - l) / count - 2, "height": floor - z, "fill": k === 1 ? warm : blue, "fillOpacity": k < 0 ? .32 : .86, ...spot('bin' + i, word) });
            }), _jsx(Guide, { "x": l, "y": floor, "u": right, "v": floor, "dash": false, "color": muted }), _jsx(Trace, { "points": poly(185, f => [X(f * max), Y(a.density(f * max))]), "c": teal, "id": "theory", "name": zh ? '麦克斯韦速率分布' : 'Maxwell speed distribution' }), [a.mode, a.rms].map((v, i) => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(v), "y": floor - height - 3, "u": X(v), "v": floor, "dash": !!i, "color": i ? ink : teal, "width": 1.8 }), !i && _jsx(Dot, { "x": X(v), "y": Y(a.density(v)), "c": teal, "r": 4 }), _jsx(Txt, { "x": compact ? markers : l + (i + .5) * (right - l) / 2, "y": compact ? 142 + i * 26 : 241, "w": compact ? 216 : (right - l) / 2 - 4, "text": i ? rms : likely, "id": i ? 'rms' : 'mode', "c": i ? ink : teal, "bold": true, "size": 16 })] })), chosen.map((q, i) => _jsxs("g", { "key": i, children: [_jsx("path", { "d": `M${X(q.v)} ${floor}v7`, "stroke": colors[i], "strokeWidth": 2 }), _jsx(Txt, { "x": X(q.v) + (i && X(q.v) - X(slow.v) < 16 ? 16 : 0), "y": floor + 21, "w": 20, "text": names[i]!, "c": colors[i]!, "bold": true, "size": 15 })] })), compact && _jsx(Txt, { "x": w / 2, "y": 192, "w": w - 14, "text": zh ? '直方图 · 竖虚线为方均根速率' : 'Bars · dashed line marks RMS speed', "size": 15, "c": muted }), _jsx(Txt, { "x": w / 2, "y": h - 51, "w": w - 19, "text": measured, "id": "wall", "size": 17, "bold": true }), words.map((text, i) => {
                const value = i === 2 ? (p.seed! + 1) % 4294967296 : i ? p.temp! * 2 : p.temp! / 2;
                return i !== 2 && (value < 1e-6 || value > 1e7) ? null : _jsx(Pick, { "key": i, "x": w * (i + .5) / 3, "y": h - 13, "w": w * .32, "text": text, "value": value, "control": i === 2 ? 'seed' : 'temp', "active": false });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */