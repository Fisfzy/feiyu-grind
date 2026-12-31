// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c94-routes.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {explore,transformed} from "../../../core/model/lecture/labs/policy.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {blue,Drag,faint,Guide,ink,muted,paper,Pin,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export function Bandit({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), rows = explore(p), i = Math.max(0, Math.min(rows.length - 1, Math.floor(t))), a = rows[i]!, limit = Math.max(p.turns!, counterpart?.turns ?? 1);
    const left = 44, step = (w - left - 15) / limit, X = (k: number) => left + step * (k - .5), r = Math.min(6, step * .37);
    const Y = (j: number) => compact ? 62 + 38 * j : 54 + 30 * j, y = compact ? 204 : 163, W = w * .38;
    const head = i ? (zh ? '第 ' + i + ' 次 ' : 'Pull ' + i + ' ') + 'AB'[a.played] + ' +' + a.win + (zh ? '\u3000累计 ' : '\u3000Total ') + a.total :
        (zh ? '当前 0 分\u3000成功一次得 1 分' : 'Total 0 · one point per hit');
    const baseline = i < 2 ? 0 : rows[i - 1]!.total / (i - 1);
    const reason = !i && p.mode === 2 ? (zh ? '最初 A、B 各占一半' : 'Both arms start equally likely') :
        i < 2 && p.mode !== 2 ? (zh ? '先各试一次' : 'One initial pull each') :
            p.mode === 2 && i ? (zh ? '奖励减旧均值 ' : 'Reward − previous mean ') + a.win + ' − ' + clean(baseline, 3) + ' = ' + clean(a.win - baseline, 3) :
                p.mode === 1 ? (zh ? '两边各分到探索机会 ' : 'Exploration per arm ') + clean(p.epsilon! * 50) + '%' :
                    (zh ? '同分选 A，按已有均值选择' : 'Highest sample mean · tie goes to A');
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 24, "width": w - 15, "text": head + (zh ? '\u3000● 成功 ○ 失败' : '\u3000● hit ○ miss'), "size": 17, "strong": true, "id": "score" }), [0, 1].map(j => _jsxs("g", { "key": j, children: [_jsx(Tag, { "x": 21, "y": Y(j) + 6, "color": j ? teal : blue, "size": 17, "strong": true, children: 'AB'[j] }), _jsx(Guide, { "x": left, "y": Y(j), "u": left + step * p.turns!, "v": Y(j), "color": faint, "dash": false })] })), i > 0 && _jsx(Guide, { "x": X(i), "y": Y(0) - 11, "u": X(i), "v": Y(1) + 11, "color": muted }), seq(p.turns!).map(k => {
                const row = rows[k + 1]!, v = row.played, x = X(k + 1), tone = v ? teal : blue, done = k < i;
                const label = done ? (k + 1) + '\u3000' + 'AB'[v] + ' +' + row.win : (zh ? '回合 ' : 'Pull ') + (k + 1);
                return _jsxs("g", { "key": k, children: [done && _jsx("circle", { "cx": x, "cy": Y(v), "r": r, "fill": row.win ? tone : paper, "stroke": tone, "strokeWidth": Math.min(2, r * .54), ...spot('outcome' + k, label) }), _jsx(Tap, { "x": x, "y": (Y(0) + Y(1)) / 2, "w": step, "h": Y(1) - Y(0) + 20, "control": "time", "value": k + 1, "label": label })] });
            }), [0, 1].map(j => {
                const x = w * (j ? .75 : .25), v = a.tries[j]!, hits = a.hits[j]!, frac = v ? hits / v : 0, truth = j ? p.b! : p.a!, col = j ? teal : blue;
                const u = x + W * (truth - .5);
                const label = 'AB'[j] + '\u3000' + (v ? hits + ' / ' + v + '\u3000' + clean(frac * 100) + '%' : zh ? '未试' : 'No pulls');
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": y - (compact ? 38 : 31), "text": label, "width": w * .48, "tone": col, "size": 17, "strong": a.played === j, "id": 'wins' + j }), _jsx("rect", { "x": x - W / 2, "y": y - 7, "width": W, "height": 14, "fill": faint }), _jsx("rect", { "x": x - W / 2, "y": y - 7, "width": W * frac, "height": 14, "fill": col }), _jsx(Guide, { "x": u, "y": y - 15, "u": u, "v": y + 15, "color": ink, "dash": false, "width": 2.5 }), _jsx("circle", { "cx": u, "cy": y - 15, "r": 4, "fill": ink }), _jsx(Label, { "x": x, "y": y + (compact ? 42 : 36), "text": (zh ? '竖线\u3000真实 ' : 'True rate ') + clean(100 * truth, 4) + '%', "tone": muted, "size": 16, "width": w * .45, "id": 'rate' + j }), _jsx(Drag, { "cx": u, "cy": y, "fixed": true, "control": j ? 'b' : 'a', "value": z => (z - x) / W + .5, "at": "end" })] });
            }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 107 : 90), "width": w - 12, "text": reason, "tone": muted, "size": 16, "id": "why" }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 65 : 54), "width": w - 10, "size": 18, "id": "chance", "strong": true, "tone": teal, "text": (zh ? '下次选 B\u3000' : 'Next P(B)\u3000') + (p.mode === 2 && i ? clean(a.preference * 100, 4) + '% → ' : '') + clean(a.after * 100, 5) + '%' }), _jsx(Options, { "x": 0, "y": h - 16, "w": w, "items": zh ? ['只看均值', '留探索', '策略梯度'] : ['Greedy', 'ε-greedy', 'Policy gradient'], "control": "mode", "selected": p.mode! })] });
}
export function Perspective({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = transformed(p, t), start = transformed(p, 0), first = transformed(p, 2);
    const other = { ...p, movefirst: 1 - p.movefirst! }, b = transformed(other, t);
    const all = counterpart ? [p, counterpart] : [p];
    // Bound both orders, both simultaneous setups and all replay times in the same frame.
    const refs = all.flatMap(s => [0, 1].flatMap(movefirst => seq(41).flatMap(j => transformed({ ...s, movefirst, depth: 1, focal: Math.max(.5, s.focal! / s.depth!) }, j / 10).points)));
    const xx = refs.map(v => v.x), yy = refs.map(v => v.y);
    const l = Math.min(0, ...xx), r = Math.max(0, ...xx), bottom = Math.min(0, ...yy), top = Math.max(0, ...yy);
    const width = compact ? 310 : 350, height = compact ? 189 : 184;
    const unit = Math.min(width / (r - l), height / (top - bottom));
    const cx = compact ? w / 2 : 214, cy = compact ? 141 : 144;
    const X = (x: number) => cx + (x - (l + r) / 2) * unit, Y = (y: number) => cy - (y - (top + bottom) / 2) * unit;
    const size = (compact ? 90 : 110) / unit, base = 10 ** Math.floor(Math.log10(size));
    const length = base * (size >= 5 * base ? 5 : size >= 2 * base ? 2 : 1);
    const shape = (s: typeof a) => s.points.map(v => X(v.x) + ',' + Y(v.y)).join(' ');
    const pretty = (n: number) => clean(Math.abs(n) < 1e-12 * Math.max(1, r - l) ? 0 : n, 4);
    const pair = (s: typeof a) => '(' + pretty(s.tip.x) + ', ' + pretty(s.tip.y) + ')';
    const reverse = p.movefirst && p.move! < -1 ? -1 : 1, chosen = !!p.movefirst;
    const x1 = X(a.tip.x), y1 = Y(a.tip.y), u = compact ? w / 2 : 528;
    const barY = compact ? 262 : 258;
    const orders = zh ? ['先转再移', '先移再转'] : ['Rotate then shift', 'Shift then rotate'];
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 23, "width": w - 15, "size": 17, "text": 'f / z = ' + p.focal + ' / ' + p.depth + ' = ' + clean(a.ratio, 5), "tone": ink, "id": "scale" }), _jsx(Guide, { "x": cx - width / 2 - 11, "y": Y(0), "u": cx + width / 2 + 11, "v": Y(0), "color": faint, "dash": false }), _jsx(Guide, { "x": X(0), "y": cy - height / 2 - 7, "u": X(0), "v": cy + height / 2 + 7, "color": faint, "dash": false }), _jsx(Tag, { "x": cx + width / 2 + 25, "y": Y(0) + 6, "size": 16, "color": muted, children: "x" }), _jsx(Tag, { "x": X(0) - 23, "y": cy - height / 2 + 1, "size": 16, "color": muted, children: "y" }), _jsx("polygon", { "points": shape(start), "fill": "none", "stroke": muted, "strokeDasharray": "5 4" }), t > 2 && _jsx("polygon", { "points": shape(first), "fill": "none", "stroke": teal, "strokeDasharray": "2 3" }), [other, p].map((q, i) => {
                const path = seq(49).map(j => transformed(q, t * j / 48).tip);
                return _jsx("polyline", { "key": i, "points": path.map(v => X(v.x) + ',' + Y(v.y)).join(' '), "fill": "none", "stroke": i ? blue : warm, "strokeWidth": i ? 2.7 : 2.4, "strokeDasharray": i ? undefined : '6 5' });
            }), _jsx("polygon", { "points": shape(a), "strokeWidth": 2, "stroke": blue, "fill": blue, "fillOpacity": .16, ...spot('body', zh ? '转动和平移后的投影' : 'Projection after transform') }), _jsx("rect", { "x": X(b.tip.x) - 6, "y": Y(b.tip.y) - 6, "width": 12, "height": 12, "stroke": warm, "strokeWidth": 2, "fill": paper, ...spot('other', pair(b)) }), _jsx(Pin, { "x": x1, "y": y1, "word": pair(a) + ' m', "id": "tip", "color": blue, "r": 6 }), (!chosen || p.move !== -1) && _jsx(Drag, { "cx": x1, "cy": y1, "control": "turn", "at": "end", "fixed": true, "value": (x, y) => Math.atan2((Y(0) - y) * reverse, (x - X(0) - (chosen ? 0 : p.move! * unit * a.ratio)) * reverse) * 180 / Math.PI }), _jsx("path", { "d": 'M' + (compact ? 27 : 61) + ' ' + (barY - 6) + 'v6h' + length * unit + 'v-6', "fill": "none", "stroke": ink, "strokeWidth": 2 }), _jsxs(Tag, { "x": (compact ? 37 : 71) + length * unit, "y": barY + 4, "size": 16, "color": muted, "anchor": "start", children: [clean(length), "m"] }), _jsx(Label, { "x": compact ? w * .73 : 220, "y": compact ? barY + 4 : 286, "width": compact ? w * .52 : 310, "size": 16, "tone": muted, "text": p.turn + '°\u3000' + (zh ? '横移 ' : 'Shift ') + p.move + ' m' }), [a, b].map((v, i) => {
                const label = i ? (zh ? '换序' : 'Reversed') : (zh ? '当前' : 'Current'), tone = i ? warm : blue;
                const y = compact ? 302 + i * 34 : 94 + i * 99;
                return _jsx("g", { "key": i, children: compact ? _jsx(Label, { "x": u, "y": y, "width": w - 12, "size": 17, "tone": tone, "strong": !i, "id": i ? 'ref' : 'coords', "text": (i ? '□ ' : '● ') + label + '\u3000' + pair(v) + ' m' }) : _jsxs("g", { children: [_jsx(Label, { "x": u, "y": y, "width": 202, "size": 16, "tone": tone, "text": (i ? '□ ' : '● ') + label }), _jsx(Label, { "x": u, "y": y + 31, "width": 205, "size": 18, "tone": tone, "strong": !i, "text": pair(v) + ' m', "id": i ? 'ref' : 'coords' })] }) });
            }), _jsx(Options, { "x": compact ? 0 : 318, "y": h - 17, "w": compact ? w : w - 318, "items": orders, "control": "movefirst", "selected": p.movefirst! })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */