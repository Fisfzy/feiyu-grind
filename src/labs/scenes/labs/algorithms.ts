// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/algorithms.tsx.
import { boundFilm, bounds, sortFilm, type SortStep,sortSteps } from "../../../core/model/lecture/labs/algorithms-order.js";
import { inputs } from "../../../core/model/lecture/labs/step-film.js";
import type { ComponentType } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap, line, navy, Pointer, tint } from "./c01-ink.js";
import { Coins,Steps } from "./c01-plans.js";
import { Queens } from "./c01-queens.js";
import { blue, Drag, Guide, muted, paper, type SceneProps,seq, spot, Tag, teal, useMark, waitingForMark, warm } from "./paper.js";
import { Label, mix, ramp,Scale, Tap } from "./step-paper.js";
function Seek({ p, t, zh, compact }: SceneProps) {
    const mark = useMark(), hide = waitingForMark(mark), w = compact ? 400 : 640, h = compact ? 400 : 320;
    const { now: a, i, end } = boundFilm.at(p, hide ? 0 : t), v = inputs(p, 7), done = i === end;
    const dy = compact ? 48 : 37, top = compact ? 169 : 134, y = hide ? h * .39 : compact ? 86 : 72;
    const d = (w - 40) / 8, X = (i: number) => 20 + (i + .5) * d;
    const pass = v.map(x => p.right ? x > p.key! : x >= p.key!);
    const broken = pass.some((item, j) => !item && j > a.linear);
    const visits = bounds(p).slice(0, i + 1).filter(q => q.mid >= 0);
    const note = broken ? (zh ? '条件先成立又不成立' : 'True changes back to false') :
        !a.sorted ? (zh ? '数乱序，条件仍分两段' : 'Unsorted · test still monotone') :
            done && a.lo === 7 ? (zh ? '没有符合条件的项，7 表示末尾' : 'No match · index 7 is past the end') :
                done && a.lo === 0 ? (zh ? '第一项就符合条件' : 'The first item qualifies') :
                    p.right ? (zh ? '相等时越过中点' : 'Skip equal keys') : (zh ? '相等时，中点仍可能是答案' : 'Keep equal keys as candidates');
    const output = a.lo === a.linear ? (zh ? '两种都返回下标 ' + a.lo : 'Both return index ' + a.lo) :
        zh ? '二分下标 ' + a.lo + ' · 逐查下标 ' + a.linear : 'Binary index ' + a.lo + ' · scan index ' + a.linear;
    const live = zh ? '待查 [' + a.lo + ', ' + a.hi + ')' : 'Search [' + a.lo + ', ' + a.hi + ')';
    const outcome = done ? output : live;
    const goal = (zh ? '首个 ' : 'First ') + (p.right ? '> ' : '≥ ') + p.key;
    const row = (j: number) => top + j * dy;
    const x = (i: number) => w * .21 + w * .43 * i / 7;
    return _jsxs("g", { children: [_jsx(Label, { "x": hide ? w / 2 : w * .22, "y": hide ? 49 : 24, "text": goal, "width": w * .4, "tone": navy, "strong": true, "size": hide ? 23 : 19 }), !hide && _jsx(Label, { "x": w * .71, "y": 24, "width": w * .54, "size": 18, "tone": done && a.linear !== a.lo ? warm : blue, "text": outcome, "strong": true, "id": "bounds" }), seq(8).map(j => {
                const value = v[j], picked = done && j === a.lo, on = j === a.mid;
                const conflict = broken && j === a.linear;
                const flag = pass[j] ?? false;
                return _jsxs("g", { "key": j, children: [_jsx(Tag, { "x": X(j), "y": y - 25, "color": !hide && (picked || on) ? blue : muted, "size": 16, children: j }), _jsx(Keycap, { "x": X(j), "y": y, "w": d - 5, "h": 36, "value": value ?? (zh ? '末' : 'end'), "size": j === 7 ? 15 : 19, "kind": hide ? j === 7 ? 'ghost' : 'plain' : picked ? 'gold' : on ? 'solid' : j === 7 ? 'ghost' : flag ? 'tint' : 'plain', "id": 'v' + j, "tone": conflict ? warm : blue, "word": (zh ? '下标 ' : 'Index ') + j + ' · ' + (value ?? (zh ? '末尾' : 'end')) }), !hide && j !== 7 && _jsx(Tag, { "x": X(j), "y": y + (compact ? 40 : 36), "color": conflict ? warm : flag ? teal : muted, "size": 17, "strong": true, children: flag ? '✓' : '×' }), value !== undefined && _jsx(Drag, { "cx": X(j), "cy": y, "r": Math.min(24, d / 2 - 1), "control": 'v' + (j + 1), "fixed": true, "value": (_, yy) => value + (y - yy) / 9, "at": "end" })] });
            }), hide ? _jsx("g", { children: _jsx(Label, { "x": w / 2, "y": h * .64, "text": zh ? '下标从 0 开始，7 在全部数之后' : 'Index 0 starts the row · 7 is past the end', "width": w - 24, "tone": muted }) }) : _jsx(_Fragment, { children: [_jsx(Guide, { "x": 14, "y": row(0) - dy * .59, "u": w - 14, "v": row(0) - dy * .59, "color": line, "dash": false }), visits.length === 0 && _jsx(Label, { "x": w / 2, "y": row(1) + 5, "text": zh ? '先看区间中点，再移动一端' : 'Check the middle before moving a bound', "tone": blue, "strong": true, "width": w - 28 }), visits.map((q, j) => {
                        const mid = q.mid, same = v[mid] === p.key, ok = pass[mid]!;
                        const tone = same ? blue : teal, edge = ok ? mid : mid + 1;
                        const next = (zh ? (ok ? '右端移到 ' : '左端移到 ') : (ok ? 'High to ' : 'Low to ')) + edge;
                        const cy = row(j), u = x(q.lo), b = x(q.hi), m = x(mid);
                        const op = same ? ' = ' : ok ? ' > ' : ' < ';
                        return _jsxs("g", { "key": j, ...spot('check' + j, (zh ? '中点 ' : 'Mid ') + mid + ' · ' + v[mid] + op + p.key + ' · ' + next), children: [_jsx(Label, { "x": w * .10, "y": cy + 5, "text": '[' + q.lo + ', ' + q.hi + ')', "width": w * .17, "size": 16, "tone": muted }), _jsx("path", { "d": `M${u} ${cy}H${b}`, "stroke": tint(tone, 44), "strokeWidth": 6 }), _jsx("circle", { "cx": u, "cy": cy, "r": 4, "fill": tone }), _jsx("circle", { "cx": b, "cy": cy, "r": 4, "fill": paper, "stroke": tone, "strokeWidth": 2 }), j + 1 < visits.length && _jsx(Pointer, { "x": m, "y": cy + 13, "u": x(visits[j + 1]!.mid), "v": row(j + 1) - 13, "dash": true, "tone": line, "head": 5, "width": 1.8 }), _jsx(Keycap, { "x": m, "y": cy, "value": mid, "w": 26, "h": 25, "round": true, "size": 16, "kind": "solid", "tone": tone }), _jsx(Label, { "x": w * .84, "y": cy + 6, "text": next, "width": w * .29, "size": 16, "strong": true, "tone": tone })] });
                    }), _jsx(Label, { "x": w / 2, "y": mark ? h - 71 : h - 41, "width": w - 22, "size": 17, "text": note, "tone": broken ? warm : navy, "strong": true, "id": "reason" }), !mark && _jsx(Label, { "x": w / 2, "y": h - 13, "width": w - 16, "size": 15, "tone": muted, "text": zh ? '圆内是中点下标，✓ 表示符合条件' : 'Circles show midpoint indices · ✓ passes the test' })] }), mark && _jsx(Scale, { "w": w, "y": h - 35, "n": 8, "start": 0, "answer": done ? a.lo : -1, ...(hide ? { word: zh ? '预测停下的下标' : 'Mark the final index' } : {}) })] });
}
// 每个小格只计一次键比较。快排层数由已就位的外层基准确定，归并层数由区间宽度确定。
function byLevel(pages: SortStep[]) {
    const counts: number[] = [], parents: SortStep[] = [];
    let count = 0;
    for (const page of pages) {
        if (page.count > count) {
            const depth = page.kind === 'merge' ? Math.log2(8 / (page.hi - page.lo + 1)) :
                parents.filter(q => q.lo <= page.lo && q.hi >= page.hi).length;
            counts[depth] = (counts[depth] ?? 0) + page.count - count;
            count = page.count;
        }
        if (page.kind === 'partition' && page.keys.length === 1)
            parents.push(page);
    }
    return counts;
}
function Sorts({ p, t, compact, zh, paired }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const { now: a, next, i, f } = sortFilm.at(p, t), v = inputs(p, 8), d = (w - 24) / 8;
    const X = (i: number) => 12 + (i + .5) * d;
    const names = zh ? ['归并', '快排 · 末项', '快排 · 中项'] : ['Merge', 'Quick · last', 'Quick · middle'];
    const end = a.kind === 'done', method = p.method!, other = method ? 0 : 1, trace = sortSteps(p).slice(0, i + 1);
    const tally = byLevel(trace), fixed = trace.filter(q => q.kind === 'partition' && q.keys.length === 1);
    const split = fixed[0], current = a.kind === 'partition' && a.keys.length === 1;
    const lev = compact ? 30 : 21, base = compact ? 184 : 157;
    function chart(counts: number[], algo: number, side: number) {
        const half = !paired, wid = half ? w / 2 : w, cx = half ? w * (.25 + .5 * side) : w / 2;
        const tone = algo ? blue : teal, unit = Math.min(31, (wid - 42) / 7);
        const left = cx - unit * 3.5 - 9, total = counts.reduce((s, n) => s + n, 0);
        const name = names[algo]!, unitLabel = zh ? ' 次' : ' comparisons';
        const label = name + ' · ' + total + (compact && half && !zh ? '' : unitLabel);
        return _jsxs("g", { ...spot('cost' + algo, name + ' · ' + counts.join(' + ') + ' = ' + total + (zh ? '' : unitLabel)), children: [_jsx(Label, { "x": cx, "y": base - lev, "text": label, "width": wid - 12, "size": 18, "strong": true, "tone": tone }), counts.map((n, j) => _jsxs("g", { "key": j, children: [seq(n).map(k => _jsx("rect", { "key": k, "x": left + k * unit, "y": base + j * lev - lev * .59, "width": unit - 3, "height": lev * .68, "rx": 3, "fill": tone, "opacity": k % 2 ? .79 : 1 })), _jsx(Tag, { "x": left + n * unit + 10, "y": base + j * lev, "size": 16, "color": tone, "strong": true, children: n })] })), half && _jsx(Tap, { "x": cx, "y": base - lev - 5, "w": wid - 5, "h": 33, "label": name, "control": "method", "value": algo })] });
    }
    function sizes(q: SortStep) {
        const left = q.pivot - q.lo, right = q.hi - q.pivot, key = v[q.ids[q.pivot]!]!;
        return zh ? '左 ' + left + ' 项  ·  基准 ' + key + '  ·  右 ' + right + ' 项' :
            left + ' left  ·  pivot ' + key + '  ·  ' + right + ' right';
    }
    const title = a.kind === 'start' ? (zh ? '用同一排 8 个键试不同分法' : 'Use the same eight input keys') :
        current ? sizes(a) : a.line[zh ? 0 : 1];
    const compare = zh ? '已比较 ' + a.count + ' 次' : a.count + ' comparisons';
    const note = split ? (zh ? '首次分区   ' : 'First split   ') + sizes(split) :
        end ? (zh ? '一边取完，剩余项直接接上' : 'When one side empties, append the rest') : '';
    const mate = end && !paired ? byLevel(sortSteps({ ...p, method: other })) : undefined;
    // 换位或写回时，先分到上下两排，再平移，最后落回原行。同向的键始终保持相对顺序。
    const travel = ramp(Math.min(1, Math.max(0, 2 * f - .5))), lift = ramp(Math.min(1, 4 * f, 4 * (1 - f)));
    const track = compact ? 42 : 35, card = compact ? 34 : 28, center = compact ? 108 : 94;
    const y = mix(center, compact ? 83 : 75, end ? 1 : next.kind === 'done' ? ramp(f) : 0);
    const guide = center + track + card / 2 + 7, titleY = compact ? 201 : 168, detailY = compact ? 232 : 191, bufferY = compact ? 261 : 214;
    return _jsxs("g", { children: [names.map((label, j) => {
                const x = w * (j + .5) / 3;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": 24, "text": label, "width": w / 3 - 10, "size": 17, "strong": j === method, "tone": j === method ? navy : muted }), method === j && _jsx(Guide, { "x": x - 18, "y": 32, "u": x + 18, "v": 32, "color": blue, "width": 3, "dash": false }), _jsx(Tap, { "x": x, "y": 18, "w": w / 3 - 3, "h": 35, "label": label, "control": "method", "value": j })] });
            }), !end && _jsx("path", { "d": `M${X(a.lo) - d * .42} 46v-6H${X(a.hi) + d * .42}v6`, "stroke": blue, "strokeWidth": 2, "fill": "none" }), seq(8).map(id => {
                const j = a.ids.indexOf(id), to = next.ids.indexOf(id);
                const x = mix(X(j), X(to), travel), cy = y + Math.sign(to - j) * track * lift;
                const hot = a.keys.includes(j), pivot = a.pivot === j, key = 'v' + (id + 1);
                const locked = fixed.some(q => q.pivot === j);
                return _jsxs("g", { "key": id, children: [_jsx(Keycap, { "x": x, "y": cy, "w": d - 5, "h": card, "id": key, "word": `#${id + 1} · ${v[id]}`, "value": v[id]!, "tone": method ? blue : teal, "kind": pivot ? 'gold' : hot ? 'solid' : !end && locked ? 'tint' : 'plain' }), _jsx(Drag, { "cx": x, "cy": cy, "fixed": true, "control": key, "r": Math.min(22, track / 2), "value": (_, yy) => v[id]! + (cy - yy) / 8, "at": "end" })] });
            }), end ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": compact ? 126 : 113, "text": zh ? '每行一层，每格一次键比较' : '1 row per level · 1 block per key comparison', "width": w - 18, "size": 16, "tone": muted }), chart(tally, method, 0), mate && chart(mate, other, 1), mate && _jsx(Guide, { "x": w / 2, "y": base - lev, "u": w / 2, "v": h - 42, "color": line }), _jsx(Label, { "x": w / 2, "y": h - 11, "text": note, "width": w - 20, "size": 17, "strong": true, "tone": navy, "id": "first-split" })] }) : _jsx(_Fragment, { children: [current && [a.lo, a.pivot + 1].map((l, j) => {
                        const r = j ? a.hi : a.pivot - 1;
                        return r < l ? null : _jsx(Guide, { "key": l, "x": X(l) - d * .39, "y": guide, "u": X(r) + d * .39, "v": guide, "color": j ? teal : blue, "width": 4, "dash": false });
                    }), _jsx(Label, { "x": w / 2, "y": titleY, "text": title, "width": w - 18, "size": 19, "tone": navy, "strong": true, "id": "split" }), a.buffer.length > 0 ? _jsxs("g", { children: [_jsx(Label, { "x": w * .25, "y": detailY, "text": method ? (zh ? '已归到左边' : 'Left partition') : (zh ? '已放入临时区' : 'Merge buffer'), "width": w * .47, "size": 16, "tone": muted }), a.buffer.map((id, j) => _jsx(Keycap, { "key": id, "x": X(j + (8 - a.buffer.length) / 2), "y": bufferY, "w": d - 7, "h": compact ? 30 : 27, "value": v[id]!, "id": 'buffer' + id, "kind": "tint", "tone": teal }))] }) : _jsxs("g", { children: [current && _jsx(Label, { "x": w / 2, "y": bufferY, "text": zh ? '基准不再参与下一轮' : 'The pivot stays put in later rounds', "tone": muted, "width": w - 20, "size": 16 }), current && _jsx(Pointer, { "x": X(a.pivot), "y": guide, "u": X(a.pivot), "v": y + card / 2 + 2, "tone": blue, "head": 6 })] }), _jsx(Label, { "x": a.buffer.length ? w * .75 : w / 2, "y": detailY, "width": w * .47, "text": compare, "size": 19, "strong": true, "tone": blue, "id": "count" }), seq(7).map(j => {
                        const dx = (w - 26) / 7, x = 13 + dx * (j + .5), m = tally[j] ?? 0, baseY = h - 35;
                        return _jsxs("g", { "key": j, children: [_jsx("rect", { "x": x - dx * .32, "y": baseY - m * (compact ? 8 : 5), "width": dx * .64, "height": m * (compact ? 8 : 5), "rx": 3, "fill": method ? blue : teal, "opacity": .82 }), _jsx(Tag, { "x": x, "y": baseY - 6 - m * (compact ? 8 : 5), "size": 16, "color": m ? navy : muted, children: m || '·' }), _jsx(Guide, { "x": x - dx * .4, "y": baseY + 1, "u": x + dx * .4, "v": baseY + 1, "color": line, "dash": false })] });
                    }), _jsx(Label, { "x": w / 2, "y": h - 9, "width": w - 18, "tone": muted, "size": 15, "text": zh ? '从顶层往下，分别数每层的比较次数' : 'Comparisons by depth · top level first' })] })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { bisect: Seek, partition: Sorts, stairs: Steps, greedy: Coins, queens: Queens };
