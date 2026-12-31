// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/applied.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-return -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {letters,mergeCodes,type Tree} from "../../../core/model/lecture/labs/applied.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {GroupMeans,Update} from "./applied-inference.js";
import {Control} from "./m17-pid.js";
import {Payoffs} from "./m17-reply.js";
import {blue,faint,Guide,ink,muted,paper,type SceneProps,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
// 一次合并给子树中的每次出现多写一位。树标当前代价，正文条按同样的次序增长。
function Codes({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = mergeCodes(p, t), done = t === 6;
    const names = a.tree.map(q => q.name).join(''), area = compact ? w : 324;
    const X = (v: Tree) => area * (names.indexOf(v.name) + v.name.length / 2) / Math.max(1, names.length);
    const depth = (q: Tree): number => q.children ? 1 + Math.max(...q.children.map(depth)) : 0;
    const padding = (3 - Math.max(0, ...a.tree.map(depth))) / 2;
    const Y = (d: number) => compact ? 60 + 46 * (d + padding) : 68 + 60 * (d + padding);
    const other = counterpart ? mergeCodes(counterpart, t) : a;
    const scale = Math.max(1, a.raw, other.raw, a.packed, other.packed);
    const bar = compact ? 142 : 453, right = w - 14, edge = compact ? 4 : area + 6;
    const U = (v: number) => bar + v / scale * (right - bar), center = (edge + w) / 2;
    const y0 = compact ? 265 : 121, gap = compact ? 32 : 49;
    const merges = a.merges.slice(0, a.step).map(q => q.size);
    const cost = done ? a.bits : merges.reduce((s, n) => s + n, 0);
    const delta = a.packed - a.raw, head = p.header!;
    const balance = delta === 0 ? (zh ? '一样长' : 'No change') : delta > 0 ? (zh ? '多 ' : 'Extra ') + delta + ' bit' : (zh ? '省 ' : 'Save ') + (-delta) + ' bit';
    const first = a.merges[0]?.children;
    const adding = merges.length === 1 && first ? first.map(v => v.name + ' ' + v.size).join(' + ') + ' = ' + cost + ' bit' :
        merges.length ? merges.join(' + ') + ' = ' + cost + ' bit' :
            a.leaves.length === 1 ? (zh ? '只用码字 0' : 'Single code 0') : (zh ? '每次合并最小的两项' : 'Merge the two smallest');
    const heading = (zh ? '开销 ' : 'Header ') + head + ' bit  ·  ' + balance;
    const id = (v: Tree) => (zh ? '次数 ' : 'Count ') + v.size;
    function draw(v: Tree, d: number): React.ReactNode {
        const x = X(v), y = Y(d), leaf = !v.children, index = a.merges.indexOf(v);
        const hot = !leaf && v === a.merges[a.step - 1];
        const tone = hot ? warm : leaf ? blue : teal;
        const title = leaf ? v.name + (done ? ' → ' + a.codes[v.name] : ' · ' + v.size) : String(v.size);
        const width = leaf ? area * .228 : Math.min(area * .23, Math.max(41, 16 + 9 * title.length));
        return _jsxs("g", { "key": v.name, children: [v.children?.map((child, i) => {
                    const cx = X(child), cy = Y(d + 1), color = i ? blue : teal;
                    return _jsxs("g", { "key": child.name, children: [_jsx(Guide, { "x": x, "y": y, "u": cx, "v": cy, "width": 2.3, "color": color, "dash": !i }), _jsx(Tag, { "x": (x + cx) / 2 + (i ? 11 : -11), "y": (y + cy) / 2 + 4.5, "size": 15, "color": color, "strong": true, children: i }), draw(child, d + 1)] });
                }), _jsxs("g", { ...spot('node' + v.name, v.name + ' · ' + id(v) + (done && leaf ? ' · ' + a.codes[v.name] : '')), children: [_jsx("rect", { "x": x - width / 2, "y": y - 13, "width": width, "height": 26, "fill": paper, "stroke": tone, "strokeWidth": hot ? 2.8 : 1.6, "rx": leaf ? 4 : 13 }), _jsx(Label, { "x": x, "y": y + 5.4, "width": width - 5, "text": title, "size": 16, "tone": tone, "strong": hot || leaf })] }), !leaf && _jsx(Tap, { "x": x, "y": y, "w": width + 6, "h": 34, "control": "time", "value": 6 * (index + 1) / a.merges.length, "label": (zh ? '回到合并 ' : 'Merge ') + v.name + ' · ' + v.size })] });
    }
    return _jsxs("g", { children: [letters.map((c, i) => {
                const key = c.toLowerCase(), n = p[key]!, x = w * (i + .5) / 4;
                return _jsxs("g", { "key": c, children: [_jsx(Label, { "x": x, "y": 22, "width": w / 4 - 9, "text": c + '  ' + n + '  +', "tone": n ? ink : muted, "size": 17, "strong": true }), _jsx(Tap, { "control": key, "x": x, "y": 19, "w": w / 4 - 5, "h": 37, "value": n + 1, "label": c + (zh ? ' 增加 1 次' : ' add 1') })] });
            }), a.tree.map(v => draw(v, 0)), !a.sum ? _jsx(Tag, { "x": w / 2, "y": h / 2, "color": warm, children: zh ? '点上面任一项，先加入符号。' : 'Tap a symbol to start.' }) : _jsx(_Fragment, { children: [_jsx(Label, { "x": center, "y": compact ? 237 : 70, "text": adding, "width": w - edge - 9, "size": 18, "tone": merges.length ? blue : muted, "strong": true }), _jsx(Guide, { "x": U(a.raw), "y": y0 - 13, "u": U(a.raw), "v": y0 + 2 * gap + 13, "color": muted, "width": 1.7 }), [a.raw, cost, done ? a.packed : 0].map((num, i) => {
                        const y = y0 + gap * i;
                        const kind = [zh ? '原长 ' : 'Fixed ', done ? (zh ? '正文 ' : 'Data ') : (zh ? '累计 ' : 'So far '), zh ? '总长 ' : 'Total '][i]!;
                        if (i === 2 && !done)
                            return null;
                        return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": (edge + bar) / 2, "y": y + 5, "width": bar - edge - 7, "text": kind + num + ' bit', "tone": i ? blue : muted, "size": 16, "strong": i === 2, "id": ['raw', 'payload', 'bits'][i]! }), _jsx("rect", { "x": bar, "y": y - 6, "width": right - bar, "height": 12, "fill": faint }), _jsx("rect", { "x": bar, "y": y - 6, "width": U(i === 0 ? a.raw : cost) - bar, "height": 12, "fill": i === 0 ? muted : blue }), i === 1 && merges.slice(0, -1).map((_, j) => {
                                    const x = U(merges.slice(0, j + 1).reduce((s, n) => s + n, 0));
                                    return _jsx(Guide, { "key": j, "x": x, "y": y - 6, "u": x, "v": y + 6, "color": paper, "width": 2, "dash": false });
                                }), i === 2 && _jsx("rect", { "x": U(cost), "y": y - 6, "width": U(a.packed) - U(cost), "height": 12, "fill": warm, ...spot('overhead', (zh ? '开销 ' : 'Header ') + head + ' bit') })] });
                    }), _jsx(Label, { "x": center, "y": compact ? 359 : 264, "width": w - edge - 6, "size": 17, "strong": true, "tone": done && delta > 0 ? warm : teal, "text": done ? heading : a.tree.length < 2 ? (zh ? '只有一个符号' : 'Only one symbol') :
                            (zh ? '下次合并 ' : 'Next merge ') + a.tree.slice(0, 2).map(v => v.size).join(' + ') }), _jsx(Label, { "x": w / 2, "y": h - 11, "width": w - 14, "size": 16, "tone": muted, "id": "entropy", "text": 'H = ' + digits(a.entropy, 5) + ' bit' + (done ? (zh ? '   ·   平均码长 ' : '   ·   Average ') + digits(a.average, 5) + ' bit' : '') })] })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    huffman: Codes, bestreply: Payoffs, pidcontrol: Control, groupmeans: GroupMeans, priorupdate: Update,
};

/* eslint-enable @typescript-eslint/no-unsafe-return -- End of generated scene lint override. */