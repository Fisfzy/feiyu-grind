// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/applied-inference.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {groups,pairs} from "../../../core/model/lecture/labs/applied-inference.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,spot,teal,warm} from "./paper.js";
import {plane,space} from "./plot-paper.js";
import {Label,Options} from "./step-paper.js";
export {Update} from "./m17-update.js";
type Group = ReturnType<typeof groups>;
type Props = {
    a: Group;
    zh: boolean;
    w: number;
    h: number;
    l: number;
    top: number;
    compact: boolean;
};
const ptext = (p: number) => p ? digits(p, p < 1e-5 ? 5 : 7) : '< 1e−300';
// 整体检验始终用 α。三个两两检验共用另一道门槛。对照下两面板共用横尺。
function Contrasts({ a, zh, w, h, l, top, compact, alpha, correct, scale }: Props & {
    alpha: number;
    correct: number;
    scale: number;
}) {
    const mid = (w + l) / 2, width = w - l;
    const gap = compact ? 28 : 39, base = top + (compact ? 17 : 31);
    const start = l + (compact ? 103 : 88), end = w - (compact ? 106 : 89);
    const X = (p: number) => start + (end - start) * p / scale;
    const cutoff = (zh ? '每对 ' : 'Per pair ') + digits(a.threshold, 7);
    const count = a.ps.filter(v => v < a.threshold).length;
    const header = a.part >= 2 ? (zh ? '整体检验' : 'Overall') + '  F = ' + digits(a.F, 6) + '   ·   α = ' + alpha :
        a.part === 1 ? (zh ? '虚线标出总均值 ' : 'Dashed line at pooled mean ') + digits(a.mean, 6) :
            (zh ? '空心点是组均值' : 'Open circles mark group means');
    return _jsxs("g", { children: [_jsx(Label, { "x": mid, "y": top - 4, "width": width - 6, "text": header, "size": 16, "strong": true, "tone": ink, "id": "test" }), [a.tail, ...a.ps].map((v, j) => {
                const [u, b] = pairs[j - 1] ?? [0, 0];
                const name = j ? 'ABC'[u] + '–' + 'ABC'[b] : zh ? '整体 p' : 'Global p';
                const y = base + gap * j, bound = j ? a.threshold : alpha, tone = v < bound ? warm : j ? teal : blue;
                const ready = j ? a.part >= 3 : a.part >= 2;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": (l + start) / 2, "y": y + 5, "width": start - l - 7, "text": name, "size": 16, "tone": ready ? tone : muted, "strong": ready }), _jsx("rect", { "x": start, "y": y - 6, "width": end - start, "height": 12, "fill": faint }), _jsx("rect", { "x": start, "y": y - 8, "width": X(bound) - start, "height": 16, "fill": warm, "opacity": .16 }), ready && _jsxs("g", { ...spot('pval' + j, name + ' · ' + ptext(v)), children: [_jsx(Guide, { "x": start, "y": y, "u": X(v), "v": y, "color": tone, "width": 3, "dash": false }), _jsx("circle", { "cx": X(v), "cy": y, "r": 5.2, "stroke": paper, "strokeWidth": 1.6, "fill": tone })] }), _jsx(Guide, { "x": X(bound), "y": y - 10, "u": X(bound), "v": y + 10, "color": ink, "width": 1.9, "dash": false }), _jsx(Label, { "x": (end + w) / 2, "y": y + 5, "width": w - end - 8, "text": ready ? ptext(v) : '—', "size": 16, "strong": ready, "tone": ready ? tone : muted, "id": j ? 'contrast' + j : 'p' })] });
            }), _jsx(Label, { "x": mid, "y": h - (compact ? 57 : 70), "width": width - 4, "size": 16, "tone": muted, "text": cutoff + (a.part === 3 ? (zh ? '  ·  低于阈值 ' : '  ·  Below ') + count + ' / 3' : ''), "id": "cut" }), _jsx(Options, { "x": l + 5, "w": width - 10, "y": h - (compact ? 17 : 28), "control": "correct", "selected": correct, "items": zh ? ['每对用 α', '每对用 α / 3'] : ['Each at α', 'Bonferroni α / 3'] })] });
}
function Deviance({ a, zh, w, h, l, top, compact, scale }: Props & {
    scale: number;
}) {
    const mid = (w + l) / 2, width = w - l;
    const start = l + 62, end = w - 92, base = top + (compact ? 33 : 48), gap = compact ? 32 : 39;
    const stat = 'G² = ' + digits(a.deviance, 6);
    const result = a.small ? (zh ? '期望数小于 5，不报近似 p' : 'Expected < 5 · no p estimate') :
        (zh ? '近似 p ' : 'Approx. p ') + ptext(a.chi);
    return _jsxs("g", { children: [_jsx(Label, { "x": l + width * .34, "y": top, "width": width * .61, "text": zh ? '对 G² 的贡献' : 'Part of G²', "tone": muted, "size": 16 }), _jsx(Label, { "x": w - 46, "y": top, "width": 85, "text": "logit", "tone": muted, "size": 16 }), a.pieces.map((d, j) => {
                const y = base + gap * j;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": l + 29, "y": y + 5, "width": 54, "text": 'ABC'[j]!, "size": 17, "strong": true, "tone": blue }), _jsx("rect", { "x": start, "y": y - 6, "width": end - start, "height": 12, "fill": faint }), a.part >= 2 && _jsx("rect", { "x": start, "y": y - 6, "width": (end - start) * Math.max(0, d) / scale, "height": 12, "fill": teal, ...spot('piece' + j, 'G² · ' + 'ABC'[j] + ' ' + digits(d, 6)) }), _jsx(Label, { "x": w - 46, "y": y + 5, "width": 87, "text": a.part === 3 ? a.logits[j]! : '—', "tone": teal, "size": 16 })] });
            }), a.part >= 2 && _jsxs("g", { children: [_jsx(Label, { "x": mid, "y": h - 52, "width": width - 10, "size": 18, "strong": true, "text": stat, "id": "test" }), _jsx(Label, { "x": mid, "y": h - 19, "width": width - 10, "size": 17, "tone": a.small ? warm : ink, "text": result, "id": "p" })] })] });
}
export function GroupMeans({ p, t, zh, compact = false, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = groups(p, t), b = a.binary;
    const c = counterpart && !!counterpart.binary === b ? groups(counterpart, t) : a;
    const l = compact ? 0 : 294, room = compact ? w : l;
    const top = compact ? (b ? 85 : 75) : 86, base = compact ? (b ? 146 : 157) : 208;
    const lo = b ? 0 : Math.min(...[a, c].map(g => Math.min(...g.means) - g.s * 1.34));
    const hi = b ? Math.max(a.n, c.n) : Math.max(...[a, c].map(g => Math.max(...g.means) + g.s * 1.34));
    const g = plane(w, h, -.5, 2.5, lo, hi, { top, bottom: h - base, left: compact ? 49 : 46, right: w - room + 8 }), { X, Y } = g;
    const spread = (zh ? '组内标准差 ' : 'Within SD ') + digits(a.s, 5);
    const sum = (zh ? '组间平方和 ' : 'Between SS ') + digits(a.between, 5) + '  ·  ' + (zh ? '组内 ' : 'Within ') + digits(a.within, 5);
    const common = b ? a.pool * a.n : a.mean;
    const sizes = (zh ? '每组 ' : 'n = ') + a.n + (zh ? ' 次 · 共用成功率 ' : ' · pooled ') + digits(a.pool, 5);
    const scale = Math.max(a.tail, c.tail, ...a.ps, ...c.ps, p.alpha!, counterpart?.alpha ?? 0) * 1.06;
    const props = { w, h, l, a, zh, compact, top: compact ? 204 : 64 };
    return _jsxs("g", { children: [_jsx(Options, { "x": 8, "w": w - 16, "y": 20, "selected": p.binary!, "control": "binary", "items": zh ? ['连续值', '成功次数'] : ['Continuous', 'Counts'] }), b && a.invalid ? _jsx(Label, { "x": w / 2, "y": h / 2, "width": w - 12, "text": zh ? '成功次数不能大于试验次数。' : 'Successes exceed the number of trials.', "tone": warm }) : _jsx(_Fragment, { children: [_jsx(Label, { "x": room / 2, "y": compact ? 56 : 60, "width": room - 10, "size": 16, "text": b ? sizes : compact && a.part >= 2 ? sum : spread, "tone": muted }), !compact && !b && _jsxs("g", { children: [_jsx(Label, { "x": room / 2, "y": 266, "width": room - 8, "size": 16, "text": (zh ? '组间平方和 ' : 'Between SS ') + digits(a.between, 6), "tone": warm }), _jsx(Label, { "x": room / 2, "y": 292, "width": room - 8, "size": 16, "text": (zh ? '组内平方和 ' : 'Within SS ') + digits(a.within, 6), "tone": teal })] }), [lo, hi].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": g.l, "y": Y(v), "u": g.r, "v": Y(v), "color": faint }), _jsx(Label, { "x": g.l / 2, "y": Y(v) + 5, "width": g.l - 4, "text": digits(v, 3), "size": 15, "tone": muted })] })), t >= 2 && _jsx(Guide, { "x": g.l, "y": Y(common), "u": g.r, "v": Y(common), "color": warm, "width": 1.8 }), a.means.map((m, i) => {
                        const value = b ? a.hits[i]! : m, x = X(i), y = Y(value), key = ['a', 'b', 'c'][i]!;
                        const k = b ? ['left', 'mid', 'right'][i]! : key, title = 'ABC'[i] + '  ' + digits(value, 6);
                        return _jsxs("g", { "key": k, children: [b ? _jsx("rect", { "x": x - 16, "y": y, "width": 32, "height": g.b - y, "fill": blue, "fillOpacity": ".25" }) : _jsx(_Fragment, { children: [_jsx(Guide, { "x": x, "y": Y(m - a.s), "u": x, "v": Y(m + a.s), "color": teal, "width": 1.9, "dash": false }), [-1, 1].map(j => _jsx("circle", { "key": j, "cx": x, "cy": Y(m + j * a.s), "fill": teal, "r": 4.5 }))] }), t >= 2 && _jsxs("g", { children: [_jsx(Guide, { "x": x + 19, "y": y, "u": x + 19, "v": Y(common), "color": warm, "width": 3.1, "dash": false }), _jsx(Guide, { "x": x - 10, "y": y, "u": x + 19, "v": y, "width": 2, "dash": false, "color": blue })] }), _jsx(Pin, { "x": x, "y": y, "outline": true, "color": blue, "r": 6.8, "id": 'group' + k, "word": title }), _jsx(Drag, { "cx": x, "cy": y, "r": 18, "fixed": true, "control": k, "value": (_, v) => b ? Math.min(a.n, g.v(v)) : g.v(v), "at": "end" }), _jsx(Label, { "x": x, "y": g.b + (b ? 31 : 20), "width": g.sx - 4, "size": 16, "text": title, "tone": blue, "strong": true })] });
                    }), b ? _jsx(Deviance, { ...props, "scale": Math.max(1e-10, ...a.pieces, ...c.pieces) }) : _jsx(Contrasts, { ...props, "alpha": p.alpha!, "correct": p.correct!, "scale": scale })] })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument -- End of generated scene lint override. */