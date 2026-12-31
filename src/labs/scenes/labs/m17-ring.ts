// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-ring.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {productsShown,ring} from "../../../core/model/lecture/labs/algebra.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
// 沿 k 的顺序连余数。第一次回到 0 后就在原路上循环，重复的线段不增加深浅。
function Remainders({ a, count, x, y, r, zh }: {
    a: ReturnType<typeof ring>;
    count: number;
    x: number;
    y: number;
    r: number;
    zh: boolean;
}) {
    const n = a.n, here = a.image[count - 1]!, seen = new Set(a.image.slice(0, count)), dense = n > 16;
    const point = (v: number, rad = r) => {
        const u = 2 * Math.PI * v / n;
        return [x + rad * Math.sin(u), y - rad * Math.cos(u)] as const;
    };
    const last = Math.min(count - 1, a.ideal.length), start = dense ? Math.max(0, last - 14) : 0;
    const ticks = dense ? [...new Set([0, 1, here, ...a.image.slice(start, last + 1)])] : seq(n);
    const find = a.inverse >= 0 && a.inverse < count;
    return _jsxs("g", { children: [_jsx("circle", { "cx": x, "cy": y, "r": r, "fill": "none", "stroke": faint, "strokeWidth": 2 }), seq(last - start).map(j => {
                const k = start + j + 1, U = a.image[k - 1]!, V = a.image[k]!;
                if (U === V)
                    return null;
                const [l, t] = point(U), [b, d] = point(V);
                const hit = V === 1, zero = V === 0, tone = hit ? teal : zero ? warm : blue;
                const span = Math.hypot(l - b, t - d);
                const offset = span > 25 ? 9 / span : 0;
                return _jsx("g", { "key": k, ...spot('route' + k, U + ' → ' + V, 'line'), children: _jsx(Arrow, { "x1": l, "y1": t, "x2": b + offset * (l - b), "y2": d + offset * (t - d), "color": tone, "width": 2.3 }) });
            }), ticks.map(v => {
                const [u, b] = point(v), [U, B] = point(v, r + 20);
                const fill = v === 1 ? teal : !v && a.zero > 0 && count > a.zero ? warm : blue;
                return _jsxs("g", { "key": v, ...spot('residue' + v, (zh ? '余数 ' : 'Residue ') + v), children: [v === 1 && _jsx("circle", { "cx": u, "cy": b, "r": 10, "strokeWidth": 2.2, "strokeDasharray": find ? undefined : '3 3', "fill": "none", "stroke": teal }), _jsx("circle", { "cx": u, "cy": b, "r": dense ? 3.3 : 5.8, "stroke": seen.has(v) ? fill : muted, "strokeWidth": seen.has(v) ? 2.1 : 1.3, "fill": seen.has(v) ? fill : paper }), here === v && _jsx("circle", { "cx": u, "cy": b, "r": 8.4, "stroke": ink, "strokeWidth": 1.9, "fill": "none" }), (!dense || v === 0) && _jsx(Tag, { "x": U, "y": B + 5, "color": v === 1 ? teal : seen.has(v) ? fill : muted, "size": 16, "strong": v === 1 || here === v, children: v })] });
            }), dense && _jsx(Label, { "x": x, "y": y + r + 25, "width": 2 * r + 40, "size": 15, "tone": muted, "text": zh ? '只连本圈后 14 步' : 'Last 14 links shown' })] });
}
export function Ring({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = ring(p), n = a.n, count = productsShown(n, t);
    const k = count - 1, now = a.image[k]!, limit = Math.min(n, n >= 1000 ? (compact ? 3 : 6) : n >= 100 ? (compact ? 4 : 7) : compact ? 6 : 9);
    const start = Math.max(0, count - limit), left = compact ? 220 : 305, step = (w - left - 8) / limit;
    const center = (left + w - 15) / 2, ui = compact ? 200 : 355;
    const R = compact ? 61 : 70, x = compact ? 96 : 137, y = compact ? 145 : 128;
    const buttons = Math.min(n, n >= 1000 ? 6 : compact ? 8 : 12), lo = Math.max(0, Math.min(n - buttons, a.a - Math.floor(buttons / 2)));
    const gap = (w - 70) / buttons;
    const row = compact ? 74 : 61, s = compact ? 41 : 37;
    const size = new Set(a.image.slice(0, count)).size;
    const summary = t < 4 ? (zh ? '继续找 1' : 'Looking for 1') : a.inverse < 0 ? (zh ? '没有逆元' : 'No inverse') :
        a.inverse === k ? (zh ? '逆元是 ' : 'Inverse ') + a.inverse : a.a + ' × ' + a.inverse + ' ≡ 1';
    const zero = t < 4 ? '' : !a.a ? (zh ? '乘数为 0，整行都是 0' : 'Zero multiplier · all products vanish') :
        a.zero > 0 ? a.a + ' × ' + a.zero + ' ≡ 0' : (zh ? '非零 k 乘不出 0' : 'No nonzero k gives 0');
    const field = t < 5 ? (zh ? '再检查整个环' : 'Now test the whole ring') :
        a.field ? (zh ? n + ' 是素数，非零元都可逆，是域' : n + ' is prime · field') :
            n + ' = ' + a.divisor + ' × ' + n / a.divisor + (zh ? '，环不是域' : ' · not a field');
    const hit = t >= 4 ? (zh ? '理想有 ' + size + ' 个元素' : 'Ideal size ' + size) : (zh ? '已到达 ' : 'Reached ') + size + ' / ' + n;
    return _jsxs("g", { children: [_jsx(Label, { "x": x, "y": 25, "width": x * 1.93, "text": 'a = ' + a.a + '   ·   mod ' + n, "strong": true, "size": 18 }), _jsx(Label, { "x": center, "y": 25, "width": ui, "text": zh ? '沿余数圈找 1' : 'Look for residue 1', "size": 17, "tone": teal, "strong": true }), _jsx(Remainders, { "a": a, "count": count, "x": x, "y": y, "r": R, "zh": zh }), _jsx(Tag, { "x": left - 15, "y": row, "size": 16, "color": muted, children: "k" }), _jsx(Tag, { "x": left - 15, "y": row + s, "size": 16, "color": muted, children: zh ? '余' : '≡' }), _jsx(Guide, { "x": left, "y": row + 13, "u": w - 9, "v": row + 13, "color": faint, "dash": false }), seq(limit).map(j => {
                const u = left + step * (j + .5), i = start + j, z = a.image[i]!, done = i <= k, selected = i === k;
                const tone = z === 1 ? teal : z === 0 && i ? warm : blue;
                return _jsxs("g", { "key": i, children: [selected && _jsx("rect", { "x": u - step * .47, "y": row - 19, "width": step * .94, "height": s + 27, "rx": 4, "fill": blue, "opacity": .10 }), _jsx(Label, { "x": u, "y": row, "width": step - 3, "text": String(i), "size": 16, "tone": selected ? ink : muted, "strong": selected }), _jsx(Label, { "x": u, "y": row + s, "width": step - 3, "text": done ? String(z) : '·', "size": 18, "tone": done ? tone : muted, "strong": selected }), _jsx(Tap, { "x": u, "y": row + s / 2 - 6, "h": s + 26, "w": step, "control": "time", "value": 4 * i / (n - 1) + (i > 0 && i < n - 1 ? 1e-7 : 0), "label": (zh ? '乘到 ' : 'Show up to ') + 'k = ' + i })] });
            }), _jsx(Label, { "x": center, "y": row + s + 36, "width": ui, "text": a.a + ' × ' + k + ' ≡ ' + now, "size": 19, "tone": blue, "strong": true, "id": "last" }), _jsx(Label, { "x": center, "y": row + s + 66, "width": ui, "text": hit, "size": 17, "tone": muted, "id": "span" }), _jsx(Label, { "x": center, "y": row + s + 97, "width": ui, "text": summary, "size": 18, "tone": t < 4 ? muted : a.inverse < 0 ? warm : teal, "strong": true, "id": "inv" }), zero && _jsx(Label, { "x": w / 2, "y": h - (compact ? 125 : 85), "width": w - 20, "text": zero, "size": 18, "tone": a.zero < 0 ? muted : warm, "id": "zero" }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 80 : 55), "width": w - 13, "text": field, "size": 18, "strong": t >= 5, "id": "field", "tone": t < 5 ? muted : a.field ? teal : ink }), _jsx(Label, { "x": 32, "y": h - 19, "width": 58, "size": 16, "text": zh ? '换 a' : 'Pick a', "tone": muted }), seq(buttons).map(i => {
                const cx = 62 + gap * (i + .5), v = i + lo, on = a.a === v;
                return _jsxs("g", { "key": v, children: [_jsx(Label, { "x": cx, "y": h - 19, "width": gap - 4, "text": String(v), "tone": on ? blue : muted, "strong": on, "size": 17 }), on && _jsx(Guide, { "x": cx - 11, "y": h - 11, "u": cx + 11, "v": h - 11, "color": blue, "width": 2.7, "dash": false }), _jsx(Tap, { "x": cx, "y": h - 24, "w": gap, "h": 41, "control": "a", "value": v, "label": 'a = ' + v })] });
            })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */