// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-update.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {updating} from "../../../core/model/lecture/labs/applied-inference.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,PlaceOnAxis,type SceneProps,seq,spot,teal,useMark,warm} from "./paper.js";
import {plane,space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
// 均值与观测用同一条横轴。改分配只重排组标签，曲线与上下两排的成败次序不变。
export function Update({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), m = useMark(), hide = !!m && m.phase !== 'done';
    const a = updating(p, hide ? 0 : t), n = Math.max(a.n, (counterpart?.hits ?? 0) + (counterpart?.misses ?? 0));
    const top = compact ? 119 : 88, base = compact ? 198 : 157, left = compact ? 59 : 61;
    const g = plane(w, h, 0, n || 1, 0, 1, { top, bottom: h - base, left, right: 35 }), { X, Y } = g;
    const guess = m?.value;
    const count = Math.min(a.k, w), nodes = count ? seq(count + 1).map(i => Math.round(a.k * i / count)) : [0];
    const cols = Math.min(a.n, 64), width = Math.min(10, g.sx * a.n / Math.max(1, cols) * .78);
    const y0 = base + (compact ? 54 : 45), dy = compact ? 25 : 19;
    const start = compact ? 308 : 249, dist = compact ? 31 : 26;
    const num = digits(p.alpha! + a.count, 7), den = digits(p.alpha! + p.beta! + a.k, 7);
    const name = zh ? '后验均值' : 'Posterior mean', weight = zh ? '先验权重' : 'Prior weight';
    const fraction = num + ' / ' + den + ' = ' + digits(a.value, 8), info = name + ' ' + fraction;
    const prior = digits(100 * a.weight, 8) + '%';
    const title = hide ? (zh ? '在纵轴标出最后的均值' : 'Mark the final mean on the vertical scale') : compact ? fraction : info;
    const shape = 'Beta(' + num + ', ' + digits(p.beta! + a.k - a.count, 7) + ')';
    const first = a.corr == null ? '—' : digits(a.corr, 7);
    const diff = a.diff == null ? '—' : digits(a.diff, 7);
    return _jsxs("g", { children: [!hide && _jsx(Options, { "x": 6, "y": 20, "w": w - 12, "control": "block", "items": zh ? ['前后分组', '两两随机分组'] : ['Early vs late', 'Random within pairs'], "selected": p.block!, "at": "keep" }), !hide && compact && _jsx(_Fragment, { children: [_jsx(Label, { "x": w * .304, "y": 51, "width": w * .59, "size": 16, "text": name, "tone": blue }), _jsx(Label, { "x": w * .80, "y": 51, "width": w * .385, "size": 16, "text": weight, "tone": muted })] }), _jsx(Label, { "x": hide ? w / 2 : w * .304, "y": compact ? 76 : 47, "width": hide ? w - 20 : w * .59, "size": 18, "text": title, "tone": blue, "strong": true, "id": "posterior" }), !hide && _jsx(_Fragment, { children: [_jsx(Label, { "x": w * .80, "y": compact ? 76 : 47, "width": w * .385, "size": 16, "text": compact ? prior : weight + ' ' + prior, "tone": muted, "id": "weight" }), _jsx("rect", { "x": g.l, "y": top - 28, "width": g.r - g.l, "height": 8, "fill": blue }), _jsx("rect", { "x": g.l, "y": top - 28, "width": (g.r - g.l) * a.weight, "height": 8, "fill": muted }), _jsx(Guide, { "x": g.l + (g.r - g.l) * a.weight, "y": top - 30, "u": g.l + (g.r - g.l) * a.weight, "v": top - 18, "dash": false, "color": paper, "width": 2.4 })] }), [0, .5, 1].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": g.l, "y": Y(v), "u": g.r, "v": Y(v), "color": v ? faint : muted, "dash": v !== 0 }), _jsx(Label, { "x": g.l / 2, "y": Y(v) + 5, "width": g.l - 4, "text": String(v), "tone": muted, "size": 15 })] })), _jsx(Guide, { "x": g.l, "y": g.t, "u": g.l, "v": base, "color": muted, "dash": false }), _jsx(Guide, { "x": g.l, "y": Y(a.prior), "u": g.r, "v": Y(a.prior), "color": muted }), _jsx(Pin, { "x": X(0), "y": Y(a.prior), "id": "prior", "word": (zh ? '先验均值 ' : 'Prior mean ') + digits(a.prior, 6), "color": muted }), (n ? [0, n] : [0]).map(i => _jsx(Label, { "key": i, "x": X(i), "y": base + 25, "width": 62, "size": 15, "text": String(i), "tone": muted })), _jsx(Label, { "x": w / 2, "y": base + 25, "width": w * .62, "size": 15, "tone": muted, "text": hide ? 'n' : shape + '  ·  n = ' + a.k, "id": "n" }), !hide && _jsxs("g", { children: [_jsx("polyline", { "fill": "none", "stroke": blue, "strokeWidth": 3, "points": nodes.map(j => X(j) + ',' + Y(a.averages[j]!)).join(' '), ...spot('mean', info, 'line') }), _jsx(Pin, { "x": X(a.k), "y": Y(a.value), "id": "current", "word": info, "color": blue }), a.n > 0 && _jsx(Drag, { "cx": X(a.k), "cy": Y(a.value), "r": 18, "control": "time", "value": u => 6 * g.u(u) / a.n }), [1, 0].map(v => {
                        const y = y0 + (1 - v) * dy;
                        return _jsxs("g", { "key": v, children: [_jsx(Label, { "x": left / 2, "y": y + 5, "width": left - 6, "text": zh ? v ? '成功' : '失败' : v ? 'Hit' : 'Miss', "size": 15, "tone": muted }), _jsx(Guide, { "x": g.l, "y": y, "u": g.r, "v": y, "color": faint, "dash": false })] });
                    }), p.block === 1 && a.n <= 36 && seq(Math.ceil(a.n / 2)).map(j => _jsx("rect", { "key": j, "x": X(2 * j) + 1, "y": y0 - 10, "width": Math.max(0, g.sx * Math.min(2, a.n - 2 * j) - 2), "height": dy + 20, "fill": j % 2 ? teal : blue, "fillOpacity": .075, "rx": 3 })), seq(cols).map(i => {
                        const idx = cols === 1 ? 0 : Math.round(i * (a.n - 1) / (cols - 1));
                        if (idx >= a.k)
                            return null;
                        const x = X(idx + .5), y = y0 + (a.series[idx] ? 0 : dy), r = width / 2;
                        return _jsx("g", { "key": i, ...spot('point' + idx, (idx + 1) + ' · ' + (a.group[idx] ? 'B' : 'A') + ' · ' + a.series[idx]), children: a.group[idx] ? _jsx("rect", { "x": x - r, "y": y - r, "width": width, "height": width, "fill": teal }) : _jsx("circle", { "cx": x, "cy": y, "r": r, "fill": warm }) });
                    }), a.ca.map((total, j) => {
                        const cases = a.ya[j]!, y = start + dist * j, color = j ? teal : warm;
                        const label = (j ? '■ B  ' : '● A  ') + (total ? cases + ' / ' + total : '—');
                        const l = compact ? 134 : 185, r = w - (compact ? 110 : 150);
                        return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": l / 2, "y": y + 5, "width": l - 8, "text": label, "tone": color, "size": 16, "strong": true, "id": 'allocation' + j }), _jsx("rect", { "x": l, "y": y - 5, "width": r - l, "height": 10, "fill": faint }), !!total && _jsx("rect", { "x": l, "y": y - 5, "width": (r - l) * cases / total, "height": 10, "fill": color }), _jsx(Label, { "x": (r + w) / 2, "y": y + 5, "width": w - r - 7, "text": total ? digits(100 * cases / total, 5) + '%' : '—', "tone": color, "size": 16, "strong": true })] });
                    }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 18 : 12), "width": w - 13, "size": 16, "id": "diff", "text": 'B − A = ' + diff + '   ·   ' + (zh ? '一阶自相关 ' : 'Lag 1 ') + first, "tone": ink }), a.n > 64 && _jsxs("g", { children: [_jsx(Label, { "x": w - 17, "y": y0 + 5, "width": 33, "text": zh ? '抽样' : 'Part', "tone": muted, "size": 15 }), _jsx(Label, { "x": w - 17, "y": y0 + dy + 5, "width": 33, "text": "64", "tone": muted, "size": 15 })] })] }), guess !== undefined && _jsxs("g", { "data-mark": "", ...spot('guess', m!.describe(guess)), children: [_jsx(Guide, { "x": g.l, "y": Y(guess), "u": g.r, "v": Y(guess), "color": warm, "width": 2.3 }), _jsx("circle", { "cx": g.r, "cy": Y(guess), "stroke": warm, "fill": "none", "r": 11, "strokeDasharray": "4 4", "strokeWidth": 2.6 })] }), m?.phase === 'done' && _jsx("circle", { "data-answer": "", "cx": X(a.k), "cy": Y(a.value), "fill": blue, "r": 5 }), _jsx(PlaceOnAxis, { "x": g.l - 12, "y": g.t - 7, "width": g.r - g.l + 24, "height": g.b - g.t + 14, "vertical": true, "zero": Y(0), "unit": -g.sy })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument -- End of generated scene lint override. */