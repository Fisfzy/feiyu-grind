// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/constructions.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {mediation} from "../../../core/model/lecture/labs/constructions.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Zeta} from "./constructions-primes.js";
import {Characters,Spinors} from "./constructions-rotation.js";
import {Quintic} from "./m17-quintic.js";
import {Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
type Fork = ReturnType<typeof mediation>;
const point = (i: number) => 'P' + '₁₂₃₄₅'[i];
// 保留不同的点名。重复的投影会留下两条箭头，不能把两次命中画成同一个点。
function explain(a: Fork, zh: boolean) {
    const [l, r] = a.word, flip = 1 - Number(r);
    const hits = a.candidates.flatMap((c, i) => c === a.word ? [point(i)] : []);
    if (a.sum) {
        if (!a.current)
            return zh ? '同一个点不能同时送到 0 和 1' : 'One point cannot go to both 0 and 1';
        if (a.current === 2)
            return zh ? '多出的点可送到 0 或 1' : 'The spare point can go to 0 or 1';
        return a.candidates.length === 1 ? (zh ? '两边要同一个值，合并后仍能送到' : 'Both inputs ask for the same value') :
            (zh ? '两个点各有一个指定的去处' : 'Both images are fixed');
    }
    const label = hits.length ? hits.join(zh ? ' 或 ' : ' or ') : (zh ? '缺少 ' + a.word : 'Missing ' + a.word);
    if (a.limit) {
        const condition = l + (a.current === null ? ' ≠ ' : ' = ') + flip + '  ←  ' + (zh ? '翻转 ' : 'Flip ') + r;
        return condition + '    ·    ' + (a.current === null ? (zh ? '不计入' : 'Excluded') : label);
    }
    if (!hits.length)
        return label + (zh ? '，没有可选的点' : ' · no possible image');
    return label + (a.current === 1 ? (zh ? ' 是唯一选择' : ' is the only choice') : (zh ? ' 都能选，箭头不唯一' : ' · two possible arrows'));
}
function Universal({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), a = mediation(p), count = a.candidates.length;
    const start = compact ? 110 : 65, mid = compact ? 183 : 126, answer = compact ? 265 : 211;
    const gap = Math.min(compact ? 111 : 132, (w - 16) / count);
    const X = (i: number) => w / 2 + (i - (count - 1) / 2) * gap;
    const checked = t >= 4, seen = t >= 2, all = t >= 6;
    const x0 = compact ? 87 : 122, col = (w - x0 - 8) / 4, low = compact ? 310 : 249;
    const prompt = a.sum ? (zh ? '分别指定 L、R 的去处' : 'Choose where L and R must go') :
        (zh ? '找投影为 ' + a.word + ' 的点' : 'Find points projecting to ' + a.word);
    const tone = a.current === null ? muted : a.current === 1 ? teal : warm;
    const summary = (zh ? a.allowed.length + ' 组中有 ' + a.passed + ' 组只有一条箭头' : 'Unique cases  ' + a.passed + ' / ' + a.allowed.length) + (a.unique ? '  ✓' : '  ×');
    return _jsxs("g", { children: [_jsx(Options, { "x": 4, "y": 22, "w": compact ? w - 8 : w * .49, "control": "kind", "selected": p.kind!, "items": zh ? ['积', '余积', '拉回'] : ['Product', 'Coproduct', 'Pullback'] }), !compact && _jsx(Guide, { "x": w * .5, "u": w * .5, "y": 4, "v": 34, "color": faint, "dash": false }), _jsx(Options, { "x": compact ? 4 : w * .51, "y": compact ? 64 : 22, "w": compact ? w - 8 : w * .485, "control": "shape", "selected": p.shape!, "items": zh ? ['标准', '少一个', '多一个'] : ['Standard', 'One fewer', 'One extra'] }), a.sum ? ['L', 'R'].map((s, i) => {
                const x = w * (i ? .73 : .27), j = a.candidates.findIndex(c => c.includes(s));
                return _jsxs("g", { "key": s, ...spot('source' + s, s + ' → ' + a.word[i]), children: [_jsx(Tag, { "x": x, "y": start + 4, "strong": true, "color": i ? teal : blue, children: s + ' → ' + a.word[i] }), seen && _jsx(Arrow, { "x1": x, "y1": start + 11, "x2": X(j) + (count === 1 ? (i ? 9 : -9) : 0), "y2": mid - 20, "color": i ? teal : blue, "width": 2.4, "dashed": !!i })] });
            }) : _jsxs("g", { children: [_jsx(Label, { "x": w * .255, "y": start + 5, "width": w * .41, "text": zh ? '同一个起点' : 'One starting point', "size": 17, "tone": ink }), _jsx("circle", { "cx": w / 2, "cy": start, "r": 7.5, "fill": blue, ...spot('source', zh ? '单点集' : 'Singleton') }), _jsx(Label, { "x": w * .745, "y": start + 5, "width": w * .4, "text": (zh ? '要求  ' : 'Request  ') + a.word, "size": 18, "tone": blue, "strong": true })] }), !seen && _jsx(Tag, { "x": w / 2, "y": mid + 9, "color": muted, "size": 28, children: "?" }), seen && a.candidates.map((c, i) => {
                const x = X(i), on = checked && (a.sum || c === a.word), extra = c === '?', joined = c === 'LR';
                const second = !a.sum && a.candidates.indexOf(c) !== i;
                const color = !on ? muted : joined && !a.current ? warm : second || c === 'R' ? teal : blue;
                const label = (zh ? '候选点 ' : 'Point ') + point(i) + ' · ' + c;
                const output = joined && !a.current ? '×' : a.word[c === 'R' ? 1 : 0]!;
                return _jsxs("g", { "key": i, children: [!a.sum && on && _jsx("g", { ...spot('path' + i, (zh ? '可选 ' : 'Choose ') + point(i), 'line'), children: _jsx(Arrow, { "x1": w / 2, "y1": start + 10, "x2": x, "y2": mid - 23, "color": color, "width": 2.9, "dashed": second }) }), _jsxs("g", { ...spot('point' + i, label), children: [_jsx("rect", { "x": x - 26, "y": mid - 18, "width": 52, "height": 36, "rx": 18, "fill": paper }), _jsx("rect", { "x": x - 26, "y": mid - 18, "width": 52, "height": 36, "rx": 18, "fill": color, "fillOpacity": on ? .12 : 0, "stroke": on ? color : faint, "strokeWidth": on ? 2.6 : 1.8 }), _jsx(Tag, { "x": x, "y": mid + 6, "size": 19, "color": on ? color : ink, "strong": on, children: c })] }), !a.sum && _jsxs("g", { children: [_jsx(Tag, { "x": x, "y": mid + 42, "color": color, "size": 17, "strong": on, children: point(i) }), _jsx(Tap, { "x": x, "y": mid + 7, "h": 60, "w": Math.min(gap - 3, 75), "control": "probe", "value": parseInt(c, 2), "label": label })] }), a.sum && checked && (extra ? ['0', '1'] : [output]).map((s, k) => {
                            const u = x + (extra ? (k ? 25 : -25) : 0);
                            return _jsxs("g", { "key": s, ...spot('output' + i + k, c + ' → ' + s), children: [s !== '×' && _jsx(Arrow, { "x1": x, "y1": mid + 20, "x2": u, "y2": mid + 36, "width": 2.2, "color": color, "dashed": !!k }), _jsx(Tag, { "x": u, "y": mid + 55, "size": 19, "color": color, "strong": true, children: s })] });
                        })] });
            }), _jsx(Label, { "x": w / 2, "y": answer, "width": w - 18, "id": "result", "text": checked ? explain(a, zh) : prompt, "size": 18, "tone": checked ? tone : ink, "strong": checked }), _jsx(Guide, { "x": 9, "u": w - 9, "y": low - 25, "v": low - 25, "dash": false, "color": faint }), _jsx(Label, { "x": x0 / 2, "y": low + 4, "width": x0 - 8, "text": zh ? '要求' : 'Pair', "size": 16, "tone": muted }), _jsx(Label, { "x": x0 / 2, "y": low + 34, "width": x0 - 8, "text": zh ? '箭头数' : 'Arrows', "size": 16, "tone": muted }), a.counts.map((v, j) => {
                const x = x0 + col * (j + .5), word = j.toString(2).padStart(2, '0'), on = j === p.probe, show = all || checked && on;
                const amount = show ? v === null ? '—' : String(v) : '?', label = (zh ? '要求 ' : 'Pair ') + word + ' · ' + amount;
                const color = !show || v === null ? muted : v === 1 ? teal : warm;
                return _jsxs("g", { "key": j, ...spot('pair' + j, label), children: [on && _jsx("rect", { "x": x - col * .41, "y": low - 16, "width": col * .82, "height": 58, "rx": 7, "stroke": blue, "strokeWidth": 1.8, "fill": blue, "fillOpacity": .06 }), _jsx(Tag, { "x": x, "y": low + 4, "color": on ? blue : ink, "size": 17, "strong": on, children: word }), _jsx(Tag, { "x": x, "y": low + 34, "color": color, "size": 19, "strong": show, children: amount }), _jsx(Tap, { "x": x, "y": low + 12, "h": 57, "w": col - 3, "value": j, "label": label, "control": "probe" })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 9, "width": w - 12, "id": "test", "size": 17, "strong": all, "tone": !all ? muted : a.unique ? teal : warm, "text": all ? summary : (zh ? '点下排换一组要求' : 'Tap a pair to change the request') })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    universal: Universal, quintic: Quintic, characters: Characters, spinors: Spinors, zetawaves: Zeta,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */