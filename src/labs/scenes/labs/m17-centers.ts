// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m17-centers.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import {models} from "../../../core/model/lecture/labs/learning.js";
import {cloud,dist2,lloyd,type Point} from "../../../core/model/lecture/labs/learning-fit.js";
import {useContext} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Hand,type Hands,snapToScale} from "../physics/drag.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,mix,ramp,Tap} from "./step-paper.js";
type Row = ReturnType<typeof lloyd>[number];
const tones = [blue, teal];
const ids = ['A', 'B'];
const members = (a: Row, j: number) => cloud.filter((_, k) => a.owner[k] === j);
const name = (q: Point) => '(' + fmt(q[0], 3) + ', ' + fmt(q[1], 3) + ')';
function meanLine(a: Row, after: Row, j: number, zh: boolean) {
    const points = members(a, j), group = ids[j]!;
    if (!points.length)
        return group + (zh ? ' 空组，中心不动' : ' stays put · empty');
    const x = after.centers[j]![0], val = fmt(x, 3), eq = Number(val) === x ? ' = ' : ' ≈ ';
    return group + (zh ? ' 组的平均 x = ' : ' mean x = ') + '(' + points.map(q => q[0]).join('+') + ')/' + points.length + eq + val;
}
// 已经移到均值但还没重新分组时，连线保留原组。环圈指出下一步将改变归属的样本。
function transfer(a: Row, b: Row, prev: Row, zh: boolean) {
    const from = a.moved ? a : prev, to = a.moved ? b : a;
    const changes = from.owner.length ? cloud.flatMap(([x], i) => from.owner[i] !== to.owner[i] ? [x] : []) : [];
    const { ties } = a;
    if (!a.owner.length)
        return { marked: [], word: zh ? '按距离分组  →' : 'Assign by distance  →' };
    if (a.stable)
        return { marked: [], word: zh ? '再分一次，六个点都不换组' : 'All six keep their groups' };
    if (changes.length) {
        const k = cloud.findIndex(([x]) => x === changes[0]);
        const dir = ids[from.owner[k]!] + ' → ' + ids[to.owner[k]!];
        const lead = a.moved ? (zh ? '下次换组' : 'Next') : (zh ? '刚换组' : 'Reassigned');
        return { marked: changes, word: lead + ' · x = ' + changes.join(', ') + ' · ' + dir };
    }
    if (ties.length) {
        const which = ties.length === cloud.length ? (zh ? '全部点' : 'All points') : 'x = ' + ties.join(', ');
        return { marked: ties, word: which + (zh ? ' 等距，归 A' : ' tied · assign to A') };
    }
    return { marked: [], word: zh ? '先分组，再分别求横坐标均值' : 'Assign first, then average each group’s x values' };
}
// 图上整根滑轨用题目给定的完整范围。越过局部滑尺时选取对应刻度，让滑尺跟到新起点。
// 按下和取消仍交给课堂，保留原来那一帧与起点。
function useStartRail(): Hands | null {
    const hand = useContext(Hand);
    if (!hand)
        return null;
    const controls = models.kmeans!.spec.controls;
    return { ...hand, controls, change(key, n, at, gesture, second) {
            const axis = controls.find(c => c.key === key);
            const local = hand.controls.find(c => c.key === key);
            if (axis && local && (gesture === 'drop' || gesture === 'move')) {
                const value = n === hand.p[key] ? n : snapToScale(axis, n);
                const mode = value < local.min || value > local.max ? 'pick' : gesture;
                hand.change(key, value, at, mode);
            }
            else
                hand.change(key, n, at, gesture, second);
        } };
}
export function Centers({ p, t, compact, zh }: SceneProps) {
    const rail = useStartRail();
    const { w, h } = space(compact), rows = lloyd(p), i = Math.min(Math.floor(t), rows.length - 1);
    const a = rows[i]!, b = rows[i + 1] ?? a, prev = rows[i - 1] ?? a, after = a.moved ? a : b;
    const moving = i > 0 && !a.moved && t > i && a.centers.some((q, j) => dist2(q, b.centers[j]!) > 0);
    const { word, marked } = moving ? { marked: [] as number[], word: zh ? '移向均值，分组暂时不变' : 'Move to means · keep the groups fixed' } : transfer(a, b, prev, zh);
    const label = (j: number) => ids[j] + (moving ? (zh ? ' 从 ' : ' from ') : '  ') + name(a.centers[j]!);
    const unit = Math.min((w - 60) / 13, 34.5), cy = compact ? 122 : 103;
    const X = (x: number) => w / 2 + unit * (x - 5.5), Y = (y: number) => cy - unit * (y - 2);
    const axis = compact ? 185 : 161, stage = compact ? 218 : 189;
    const inverse = (px: number) => (px - w / 2) / unit + 5.5;
    const f = ramp(t - i), xy = a.centers.map(([x, y], j) => [X(mix(x, b.centers[j]![0], f)), Y(mix(y, b.centers[j]![1], f))] as Point);
    const close = Math.hypot(xy[0]![0] - xy[1]![0], xy[0]![1] - xy[1]![1]) < 22;
    const starts = [p.left!, p.right!];
    return _jsx(Hand.Provider, { "value": rail, children: _jsxs("g", { children: [a.centers.map((_, j) => _jsx(Label, { "key": j, "x": w * (j ? .75 : .25), "y": 22, "width": w * .48, "size": 17, "text": label(j), "tone": tones[j]!, "id": j ? 'b' : 'a', "strong": true })), a.owner.length ? _jsxs("g", { children: [_jsx(Label, { "x": w * .225, "y": 47, "width": w * .435, "text": zh ? 'A 组 ' + members(a, 0).length + ' 点 · B 组 ' + members(a, 1).length + ' 点' : 'A × ' + members(a, 0).length + ' · B × ' + members(a, 1).length, "size": 16, "tone": ink, "id": "size" }), _jsx(Label, { "x": w * .72, "y": 47, "width": w * .54, "text": (moving ? (zh ? '移动前平方和  ' : 'Prior inertia  ') : (zh ? '组内平方和  ' : 'Inertia  ')) + fmt(a.score, 3), "size": 17, "id": "cost" })] }) : _jsx(Label, { "x": w / 2, "y": 48, "width": w - 12, "text": zh ? '横拖 A 或 B 换起点' : 'Drag A or B to set the starts', "size": 16, "tone": muted }), _jsx(Guide, { "x": X(-1), "y": cy, "u": X(12), "v": cy, "color": faint }), cloud.map(([x, y], k) => {
                    const j = a.owner[k], on = marked.includes(x);
                    return _jsxs("g", { "key": k, children: [_jsx(Guide, { "x": X(x), "y": Y(y) + 8, "u": X(x), "v": axis - 15, "color": faint }), j !== undefined && _jsx(Guide, { "x": X(x), "y": Y(y), "u": xy[j]![0], "v": xy[j]![1], "color": tones[j]!, "dash": j === 1, "width": 1.9 }), _jsx(Tag, { "x": X(x), "y": axis, "size": 16, "color": on ? warm : muted, "strong": on, children: x })] });
                }), xy.map(([x, y], j) => {
                    const last = (a.moved ? prev : a).centers[j]!, u = X(last[0]), v = Y(last[1]), color = tones[j]!;
                    const offset = j ? 16 : -16, d = Math.hypot(x - u, y - v);
                    return d > 1 && _jsxs("g", { "key": j, ...spot('move' + j, name(last) + ' → ' + name(after.centers[j]!), 'line'), children: [d > 24 && _jsx("circle", { "cx": u, "cy": v, "r": 9, "fill": "none", "stroke": color, "strokeDasharray": "3 4", "strokeWidth": 1.8 }), _jsx(Guide, { "x": u, "y": v, "u": u, "v": v + offset, "color": color }), _jsx(Arrow, { "x1": u, "y1": v + offset, "x2": x, "y2": y + offset, "color": color, "width": 2.5 })] });
                }), cloud.map(([x, y], k) => {
                    const j = a.owner[k], label = '(' + x + ', ' + y + ')' + (j !== undefined ? ' → ' + ids[j] : '');
                    return _jsxs("g", { "key": k, ...spot('point' + k, label), children: [marked.includes(x) && _jsx("circle", { "cx": X(x), "cy": Y(y), "r": 12, "fill": "none", "stroke": warm, "strokeWidth": 2.5 }), j === 1 ? _jsx("rect", { "x": X(x) - 6.6, "y": Y(y) - 6.6, "width": 13.2, "height": 13.2, "fill": teal, "stroke": paper, "strokeWidth": 1.4 }) : _jsx("circle", { "cx": X(x), "cy": Y(y), "r": 7, "fill": j === 0 ? blue : muted, "stroke": paper, "strokeWidth": 1.4 })] });
                }), xy.map(([x, y], j) => {
                    const color = tones[j]!, r = close && j ? 16 : 11;
                    return _jsxs("g", { "key": j, ...spot('center' + j, label(j)), children: [_jsx("circle", { "cx": x, "cy": y, "r": r, "stroke": color, "strokeWidth": 2.3, "fill": "none", "strokeDasharray": j ? '5 2' : undefined }), [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v], k) => _jsx(Guide, { "key": k, "x": x + u! * (r - 3), "y": y + v! * (r - 3), "u": x + u! * (r + 4), "v": y + v! * (r + 4), "color": color, "dash": false, "width": 2.9 })), !i && _jsx(Drag, { "cx": x, "cy": y, "r": Math.abs(starts[0]! - starts[1]!) * unit >= 42 ? 20 : 0, "fixed": true, "control": j ? 'right' : 'left', "at": "start", "value": inverse })] });
                }), _jsx(Label, { "x": w / 2, "y": stage, "text": word, "width": w - 18, "tone": marked.length ? warm : a.stable ? teal : blue, "size": 17, "strong": true, "id": "step" }), !i && _jsx(Tap, { "x": w / 2, "y": stage - 6, "w": w * .65, "h": 32, "control": "time", "value": 1, "label": word }), starts.map((start, j) => {
                    const tone = tones[j]!, y = h - 67 + j * 44, x = X(start), right = x < w / 2;
                    const s = i ? meanLine(a, after, j, zh) : j ? (zh ? '空组的中心不动' : 'Empty centers stay put') : (zh ? '等距时选 A' : 'Ties go to A');
                    return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": compact ? w / 2 : w * (j ? .75 : .25), "y": compact ? 250 + j * 30 : 219, "width": compact ? w - 12 : w * .49, "text": s, "id": 'mean' + j, "size": 16, "tone": tone }), _jsx(Guide, { "x": X(-1), "y": y, "u": X(12), "v": y, "color": faint, "dash": false }), _jsx("rect", { "x": x + (right ? 16 : -129), "y": y - 13, "width": 113, "height": 26, "fill": paper }), _jsx(Tag, { "x": x + (right ? 25 : -25), "y": y + 6, "anchor": right ? 'start' : 'end', "size": 16, "color": tone, children: (zh ? '起点 ' : 'Start ') + fmt(start, 3) }), _jsx("circle", { "cx": x, "cy": y, "r": 16, "fill": paper, "stroke": tone, "strokeWidth": 2.1, "strokeDasharray": "4 3" }), _jsx(Tag, { "x": x, "y": y + 6, "color": tone, "size": 17, "strong": true, children: ids[j] }), _jsx(Drag, { "cx": x, "cy": y, "r": 21, "fixed": true, "control": j ? 'right' : 'left', "at": "start", "value": inverse })] });
                })] }) });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */