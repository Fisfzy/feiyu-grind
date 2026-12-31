// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-entropy.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {chambers} from "../../../core/model/lecture/labs/thermo.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,num,ochre,Pick,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
const ways = (s: number) => s < 31 ? String(Math.round(Math.exp(s))) : num(Math.exp(s % Math.LN10), 4) + 'e' + Math.floor(s / Math.LN10);
export function Entropy({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = chambers(p, t);
    const last = a.step ? chambers(p, 6 * (a.step - 1) / a.steps) : a;
    const diff = a.k - last.k, lower = a.entropy < last.entropy, tone = lower ? warm : teal;
    const W = compact ? w : 313, G = 46, box = (W - G - 20) / 2, H = compact ? 83 : 106;
    const n = Math.min(a.n, 64), cols = Math.min(n, Math.ceil(Math.sqrt(n * box / H)));
    const dx = box / cols, dy = H / Math.ceil(n / cols), r = Math.min(dx, dy, 42) * .37;
    const active = a.active, caption = active < 0 ? zh ? '都在左边' : 'All on left' :
        '#' + (active + 1) + (diff > 0 ? zh ? ' 移到右边' : ' moved right' : diff < 0 ? zh ? ' 回到左边' : ' moved left' : zh ? ' 留在原处' : ' stayed');
    const tally = zh ? '右侧个数' : 'Count on right';
    const x0 = compact ? 22 : W + 20, y0 = compact ? 166 : 22, len = w - x0 - 22;
    const largest = a.S(a.max), maxS = Math.max(.1, largest, counterpart ? chambers(counterpart, 0).S(Math.floor(counterpart.number! / 2)) : 0);
    const base = compact ? 229 : 137, dxk = len / (a.n + 1), X = (k: number) => x0 + (k + .5) * dxk;
    const Y = (k: number) => base - (base - y0 - 13) * Math.exp(a.S(k) - largest);
    const ticks = [0, a.max, a.n - a.max, a.n, a.k, last.k];
    const bars = seq(a.n + 1);
    const ratio = 'Ω ' + (a.step && diff ? ways(last.entropy) + ' → ' : '') + ways(a.entropy);
    const peak = (zh ? '最多 ' : 'Max ') + ways(largest);
    const entropy = 'S / kB = ' + num(a.entropy, 5);
    const l = 21, end = w - l, b = h - 54, top = compact ? 293 : 214;
    const steps = Math.max(a.steps, counterpart?.steps ?? 0);
    const U = (i: number) => l + (end - l) * i / steps, V = (s: number) => b - (b - top) * s / maxS;
    const curve = a.history.slice(0, a.step + 1).map((v, i) => U(i) + ',' + V(v)).join(' ');
    const label = (zh ? '第 ' : 'Step ') + a.step + ' / ' + a.steps + (zh ? ' 步' : '');
    const hx = U(a.step), hy = V(a.entropy);
    return _jsxs("g", { "role": "group", "aria-label": [label, caption, ratio, entropy].join(' · '), children: [[a.n - a.k, a.k].map((v, i) => {
                const x = 10 + (box + G) * i, c = i ? teal : blue;
                return _jsxs("g", { "key": i, children: [_jsx(Txt, { "x": x + box / 2, "y": 22, "w": box, "text": (i ? zh ? '右  k = ' : 'Right  k = ' : zh ? '左 ' : 'Left ') + v, "c": c, "bold": true, "id": 'side' + i }), _jsx("rect", { "x": x, "y": 34, "width": box, "height": H, "rx": 6, "stroke": c, "strokeWidth": 1.8, "fill": c, "fillOpacity": .05 })] });
            }), seq(n).map(i => {
                const x = 10 + (i % cols + .5) * dx, y = 34 + (Math.floor(i / cols) + .5) * dy;
                const picked = i === active;
                return _jsx("g", { "key": i, ...spot('cell' + i, '#' + (i + 1) + (a.cells[i] ? zh ? ' 右' : ' right' : zh ? ' 左' : ' left')), children: [0, 1].map(j => {
                        const here = Number(a.cells[i]) === j, old = !here && picked && diff;
                        const u = x + (box + G) * j, c = here ? picked ? warm : j ? teal : blue : old ? warm : faint;
                        return _jsxs("g", { "key": j, children: [_jsx("circle", { "cx": u, "cy": y, "r": r, "fill": here ? c : 'none', "stroke": c, "strokeWidth": old ? 2 : 1, "strokeDasharray": old ? '3 3' : undefined }), picked && here && _jsx("circle", { "cx": u, "cy": y, "r": r + 2.4, "fill": "none", "stroke": warm, "strokeWidth": 1.7 }), r >= 11 && (here || old) && _jsx(Tag, { "x": u, "y": y + 5, "size": 15, "color": here ? paper : warm, "strong": true, children: i + 1 })] });
                    }) });
            }), !!diff && _jsx(Arrow, { "x1": W / 2 - diff * 16, "x2": W / 2 + diff * 16, "y1": 34 + H / 2, "y2": 34 + H / 2, "color": warm, "width": 3 }), _jsx(Txt, { "x": W / 2, "y": H + 59, "w": W - 12, "text": caption, "c": a.step ? warm : muted, "bold": true, "id": "selected" }), _jsx(Txt, { "x": x0, "y": y0, "w": len * .6, "text": ratio, "align": "start", "bold": true, "c": tone, "id": "ways" }), _jsx(Txt, { "x": x0 + len, "y": y0, "w": len * .38, "text": peak, "align": "end", "c": ochre, "id": "most" }), _jsxs("g", { ...spot('counts', zh ? '各右侧粒子数对应的安排数' : 'Multiplicity by count on right', 'line'), children: [_jsx(Guide, { "x": x0, "u": x0 + len, "y": base, "v": base, "dash": false, "width": 1 }), dxk < 2 && _jsx("path", { "d": bars.map(k => `M${X(k)} ${base}V${Y(k)}`).join(' '), "stroke": blue, "opacity": .33, "strokeWidth": dxk, "strokeLinecap": "butt" }), (dxk < 2 ? [...new Set(ticks)] : bars).map(k => {
                        const half = Math.min(27, .37 * dxk), y = Y(k), selected = a.k === k;
                        const max = Math.min(k, a.n - k) === a.max, c = selected ? tone : max ? ochre : blue;
                        return _jsxs("g", { "key": k, children: [_jsx("rect", { "x": X(k) - half, "y": y, "width": 2 * half, "height": base - y, "fill": c, "opacity": selected || max ? 1 : .25 }), k === last.k && !!diff && _jsx("rect", { "x": X(k) - half, "y": y, "width": 2 * half, "height": base - y, "stroke": warm, "fill": "none", "strokeWidth": 2, "strokeDasharray": "4 3" }), selected && _jsx(Dot, { "x": X(k), "y": y, "c": tone, "r": 4.6 }), (dxk > 26 || [0, a.max, a.n].includes(k)) && _jsx(Tag, { "x": X(k), "y": base + 19, "color": selected ? tone : ink, "size": 15, "strong": selected, children: k })] });
                    })] }), !compact && _jsx(Txt, { "x": x0 + len / 2, "y": base + 41, "w": len - 5, "text": tally + '  k', "size": 16, "c": muted }), _jsx(Txt, { "x": l, "y": top - 13, "w": w * .46, "align": "start", "text": entropy, "c": tone, "bold": true, "id": "S" }), _jsx(Txt, { "x": end, "y": top - 13, "w": w * .42, "align": "end", "text": label, "c": muted, "size": 16 }), _jsx(Guide, { "x": l, "y": b, "u": end, "v": b, "color": muted, "dash": false }), largest > 0 && _jsx(Guide, { "x": l, "y": V(largest), "u": end, "v": V(largest), "color": ochre }), _jsx(Trace, { "points": curve, "c": teal, "id": "history", "name": zh ? '各步的熵' : 'Entropy per step' }), a.step > 0 && _jsx(Guide, { "x": U(a.step - 1), "y": V(last.entropy), "u": hx, "v": hy, "color": tone, "width": 3.7, "dash": false }), _jsx(Dot, { "x": hx, "y": hy, "c": tone, "id": "time", "name": label + ' · ' + entropy, "open": true, "r": 6 }), _jsx(Drag, { "control": "time", "cx": hx, "cy": hy, "label": zh ? '拖回前一步' : 'Scrub the steps', "value": x => 6 * Math.round((x - l) * steps / (end - l)) / a.steps }), _jsx(Txt, { "x": w * .29, "y": h - 16, "w": w * .55, "text": (zh ? '种子 ' : 'Seed ') + p.seed, "c": muted, "size": 16 }), _jsx(Pick, { "x": w * .78, "y": h - 16, "w": w * .39, "text": zh ? '换一组随机数' : 'New seed', "control": "seed", "at": "end", "value": (p.seed! + 1) % 4294967296, "active": true })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */