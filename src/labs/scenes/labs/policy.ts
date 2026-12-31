// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/policy.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {gridValues} from "../../../core/model/lecture/labs/policy.js";
import {filterTokens,kvFilm} from "../../../core/model/lecture/labs/policy-context.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Bandit,Perspective} from "./c94-routes.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Label,Options,Tap,Tile} from "./step-paper.js";
function Sampling({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), r = filterTokens(p), draw = kvFilm.at(p, t).now.generated;
    const scale = w - 48, x = (v: number) => 24 + v * scale, token = 'ABCD'[r.token]!;
    const sum = (n: number) => Math.round(r.initial.slice(0, n).reduce((a, b) => a + b, 0) * 10);
    const cumulative = sum(r.n) + '/' + sum(p.topk!);
    const boundary = (r.n > 1 ? sum(r.n - 1) + '/' + sum(p.topk!) + ' < ' : '') + p.topp + ' ≤ ' + cumulative;
    const title = draw ? 'top-k ' + p.topk + '\u3000top-p\u3000' + boundary : (zh ? '按权重留前 ' : 'Top ') + p.topk + (zh ? ' 个，再归一化' : ' by weight, then normalize');
    const values = draw ? r.probabilities : r.kOnly;
    const rows = draw ? [r.kOnly, r.probabilities] : [r.initial, r.kOnly];
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": compact ? 146 : 111, "width": w - 12, "text": title, "size": 17, "tone": blue, "strong": true, "id": "filter" }), rows.map((ar, i) => {
                const y = (compact ? 182 : 146) + i * (compact ? 67 : 52), mark = draw && (i ? p.draw : p.topp);
                return _jsxs("g", { "key": i, children: [ar.map((v, j) => {
                            if (!v)
                                return null;
                            const a = ar.slice(0, j).reduce((k, s) => k + s, 0), u = x(a), width = v * scale;
                            const picked = draw && i === 1 && r.token === j, kept = draw ? i === 1 || j < r.n : !!i || j < p.topk!;
                            const tone = kept ? picked ? blue : teal : muted;
                            const label = 'ABCD'[j] + ' ' + clean(v * 100, 4) + '%';
                            return _jsxs("g", { "key": j, ...spot('bin' + i + j, label), children: [_jsx("rect", { "x": u, "y": y - 14, "width": width, "height": 28, "fill": tone, "fillOpacity": picked ? .18 : kept ? .08 : .02, "stroke": tone, "strokeWidth": picked ? 2.6 : 1.5, "strokeDasharray": kept ? undefined : '4 4' }), _jsx(Label, { "x": u + width / 2, "y": y + 6, "width": width - 3, "text": i || width < 70 ? 'ABCD'[j]! : label, "tone": tone, "size": 16, "strong": picked })] });
                        }), typeof mark === 'number' && _jsxs("g", { children: [_jsx("path", { "d": 'M' + x(mark) + ' ' + (y - 22) + 'l-5 -6h10Z', "stroke": warm, "fill": warm }), _jsx(Guide, { "x": x(mark), "y": y - 21, "u": x(mark), "v": y - 14, "color": warm, "width": 2.6, "dash": false }), _jsx(Guide, { "x": x(mark), "y": y + 14, "u": x(mark), "v": y + 21, "color": warm, "width": 2.6, "dash": false })] })] });
            }), _jsx(Label, { "x": w / 2, "y": compact ? 303 : 236, "text": values.map((v, j) => 'ABCD'[j] + ' ' + clean(100 * v) + '%').join('\u3000'), "width": w - 10, "size": 16, "tone": muted }), _jsx(Label, { "x": w / 2, "y": h - 59, "width": w - 16, "text": draw ? (zh ? '抽样 ' : 'Draw ') + p.draw + ' → ' + token : 'top-k ' + p.topk, "size": 18, "strong": true, "id": "sample", "tone": blue })] });
}
function Cache(props: SceneProps) {
    const { p, t, zh, compact } = props, { w, h } = space(compact), a = kvFilm.at(p, t).now, capacity = p.window!, n = p.length!;
    const d = (w - 24) / capacity, X = (i: number) => 12 + (i + .5) * d, over = n > capacity, y = compact ? 57 : 47;
    const other = kvFilm.at({ ...p, cache: 1 - p.cache! }, t).now;
    const title = (a.reset ? zh ? '新会话' : 'New session' : zh ? '本次会话' : 'This session') + '\u3000' + (over ? n : a.used) + ' / ' + capacity;
    const help = over ? (zh ? '点上方格子缩短前缀' : 'Tap a slot to shorten the prefix') :
        (zh ? '本步复用 ' : 'Reused ') + a.past + (zh ? '\u3000累计计算 ' : '\u3000Computed ') + a.work;
    const last = compact ? 282 : 220, dy = Math.min(compact ? 30 : 25, (last - (compact ? 124 : 95)) / n);
    const sampling = a.index >= 2 && a.index < 4 && n < capacity;
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 21, "width": w - 16, "text": title, "size": 17, "strong": true, "tone": over ? warm : blue }), seq(capacity).map(j => {
                const past = !over && j < a.past, val = over || j >= a.used ? '·' : a.reset ? 'X' : String(j + 1);
                const width = Math.min(68, d - 5);
                return _jsxs("g", { "key": j, ...spot('slot' + j, 'token ' + val), children: [_jsx("rect", { "x": X(j) - width / 2, "y": y - 15, "width": width, "height": 30, "rx": 4, "stroke": val === '·' ? faint : past ? teal : blue, "strokeWidth": past ? 2 : 1.5, "fill": past ? teal : paper, "fillOpacity": past ? .11 : 1, "strokeDasharray": val === '·' ? '4 4' : undefined }), _jsx(Tag, { "x": X(j), "y": y + 6, "size": 17, "color": past ? teal : val === '·' ? muted : blue, "strong": past, children: val }), _jsx(Tap, { "x": X(j), "y": y, "w": d, "h": 40, "control": "length", "value": j + 1, "label": (zh ? '前缀长度 ' : 'Length ') + (j + 1) })] });
            }), _jsx(Label, { "x": w / 2, "y": compact ? 105 : 86, "width": w - 14, "text": help, "size": 17, "id": "count" }), over ? _jsx(Label, { "x": w / 2, "y": h * .55, "width": w - 22, "tone": warm, "text": zh ? '前缀放不下，也可以调大窗口' : 'Prefix too long. A larger window also works.' }) :
                sampling ? _jsx(Sampling, { ...props }) : a.reset ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h * .414, "width": w - 14, "text": zh ? '上一会话止于这里' : 'Previous session ends here', "size": 17, "tone": muted }), _jsx(Guide, { "x": 16, "u": w - 16, "y": h * .457, "v": h * .457, "color": muted }), seq(n).map(i => _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": X(i), "y": h * .617, "size": 17, "color": muted, children: i + 1 }), _jsx("path", { "d": 'M' + (X(i) - 10) + ' ' + (h * .617 + 2) + 'l20 -17', "fill": "none", "stroke": warm, "strokeWidth": 2 })] })), _jsx(Label, { "x": w / 2, "y": h - 63, "width": w - 22, "text": zh ? '只送入 X，旧位置没有带过来' : 'Only X entered the new session', "size": 17, "tone": blue })] }) : _jsxs("g", { children: [seq(n).map(i => {
                            const row = kvFilm.at(p, i + 1).now, v = last - dy * (n - i - .5), on = i < a.used;
                            return _jsxs("g", { "key": i, ...spot('row' + i, (zh ? '输入 ' : 'Input ') + (i + 1) + (on ? '\u3000+' + (row.used - row.past) : '')), children: [seq(i + 1).map(j => {
                                        const reuse = j < row.past, width = Math.min(47, d - 10), height = Math.min(17, dy - 4);
                                        return _jsx("rect", { "key": j, "x": X(j) - width / 2, "y": v - height / 2, "width": width, "height": height, "rx": 2, "fill": on && !reuse ? blue : paper, "fillOpacity": on ? .8 : 0, "stroke": on ? reuse ? teal : blue : faint, "strokeWidth": 1.5, "strokeDasharray": on ? undefined : '3 4' });
                                    }), _jsx(Tap, { "x": w / 2, "y": v, "w": w - 25, "h": dy - .5, "label": (zh ? '输入到第 ' : 'Prefix through ') + (i + 1), "value": i + 1, "control": "time" })] });
                        }), _jsx(Label, { "x": w / 2, "y": last + 25, "width": w - 20, "size": 16, "tone": muted, "text": zh ? '每行一次输入\u3000实心新算，空心复用' : 'One input per row · filled new, outline reused' }), _jsx(Label, { "x": w / 2, "y": h - 50, "width": w - 15, "size": 17, "tone": teal, "id": "comparison", "text": a.index === 2 ? (zh ? '窗口已满，不能追加' : 'Window full · no room to append') :
                                (p.cache ? zh ? '从头算需 ' : 'Recompute costs ' : zh ? '复用只需 ' : 'With cache ') + other.work + (zh ? ' 个位置' : ' positions') })] }), _jsx(Options, { "x": 0, "y": h - 16, "w": w, "control": "cache", "selected": p.cache!, "items": zh ? ['从头算', '复用 KV'] : ['Recompute', 'Use KV cache'] })] });
}
function Grid({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), rows = gridValues(p), i = Math.max(0, Math.min(rows.length - 1, Math.floor(t))), a = rows[i]!, recent = rows.slice(0, i + 1).findLast(r => r.edge === 1);
    const W = w * .23, u = w * .16, v = w * .84, y = compact ? 80 : 65, z = compact ? 206 : 160, ns = [u, v, u, v], ys = [y, y, z, z];
    const label = zh ? ['S 起点', '终点 ', 'D', '终点 '] : ['Start S', 'End ', 'D', 'End '];
    const q = a.values, mid = (y + z) / 2, x = u + W * .55;
    const calc = recent ? (zh ? '更新向下时 ' : 'Down used ') + '0 + ' + p.gamma + ' × ' + clean(recent.values[2]!, 4) + ' = ' + clean(recent.target, 4) :
        (zh ? '向下先得 0，再看 D' : 'Down pays 0. Then look at D.');
    const action = ['S →', 'S ↓', 'D →'][a.edge];
    const stamp = a.edge < 0 ? (zh ? '从 0 开始估计' : 'Start with zero estimates') :
        action + '\u3000' + (zh ? '旧值 ' : 'Old ') + clean(a.old, 4) + (zh ? '\u3000目标 ' : '\u3000Target ') + clean(a.target, 4) + '\u3000→\u3000' + clean(q[a.edge]!, 4);
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 22, "text": (zh ? '回放第 ' : 'Pass ') + a.round + (zh ? ' 轮' : '') + '\u3000γ = ' + p.gamma + '\u3000α = ' + p.alpha, "width": w - 15, "size": 17, "tone": muted }), [0, 2].map(j => _jsx(Arrow, { "key": j, "x1": u + W / 2 + 5, "y1": ys[j]!, "x2": v - W / 2 - 6, "y2": ys[j]!, "color": j === a.edge ? blue : muted, "width": j === a.edge ? 4 : 2 })), _jsx(Arrow, { "x1": u, "y1": y + 25, "x2": u, "y2": z - 25, "color": a.edge === 1 ? blue : muted, "width": a.edge === 1 ? 4 : 2 }), _jsx("path", { "d": 'M' + (x - 6) + ' ' + (z - 15) + 'H' + (x + 11) + 'V' + mid, "fill": "none", "stroke": teal, "strokeWidth": 2, "strokeDasharray": "5 4" }), _jsx(Arrow, { "x1": x + 11, "y1": mid, "x2": w * .396, "y2": mid, "color": teal, "width": 2 }), ns.map((xx, j) => {
                const text = label[j]! + (j === 1 ? p.near : j === 3 ? p.far : '');
                return _jsxs("g", { "key": j, children: [_jsx(Tile, { "x": xx, "y": ys[j]!, "h": 42, "w": W, "id": 'cell' + j, "word": text, "value": text, "tone": j % 2 ? teal : blue, "lit": j === a.edge + 1 && a.edge >= 0, "size": 17 }), j % 2 ? _jsx(Drag, { "cx": xx, "cy": ys[j]!, "fixed": true, "control": j === 1 ? 'near' : 'far', "at": "end", "value": (_, v) => (j === 1 ? p.near! : p.far!) + (ys[j]! - v) / 10 }) : null] });
            }), q.map((val, j) => _jsx(Label, { "key": j, "x": j === 1 ? w * .507 : w * .5, "y": j === 1 ? mid + 6 : j ? z - 10 : y - 10, "width": w * .34, "id": 'q' + j, "text": 'Q = ' + clean(val, 4), "strong": a.edge === j, "tone": a.edge === j ? blue : ink, "size": 17 })), _jsx(Tag, { "x": u - 17, "y": mid + 6, "size": 17, "color": muted, children: "0" }), _jsx(Label, { "x": v, "y": mid + 6, "width": w * .276, "text": q[1] === q[0] ? (zh ? '同值' : 'Tie') :
                    q[1]! > q[0]! ? (zh ? 'S ↓ 较高' : 'S ↓ higher') : (zh ? 'S → 较高' : 'S → higher'), "size": 16, "tone": teal, "id": "choice" }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 122 : 94), "width": w - 14, "text": calc, "size": 17, "tone": teal, "strong": true, "id": "backup" }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 75 : 57), "width": w - 14, "text": stamp, "size": 17, "id": "update" }), _jsx(Options, { "x": 0, "y": h - 17, "w": w, "items": zh ? ['远路正序', '远路倒序'] : ['Forward replay', 'Reverse replay'], "control": "backward", "selected": p.backward! })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { kvreuse: Cache, qgrid: Grid, bandit: Bandit, perspective: Perspective };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */