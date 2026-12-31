// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-roads.tsx.
import { fmt } from "../../../core/model/lecture/labs/lab-kit.js";
import {
dijkstraFilm, dijkstraSteps,   edges, namePath,
shortest, treeRoad, vertices, } from "../../../core/model/lecture/labs/program-graph.js";
import { digits } from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap, line, navy, Pointer, tint } from "./c01-ink.js";
import { blue, Drag, Guide, MathLine, muted, paper, type SceneProps,seq, spot, teal, warm } from "./paper.js";
import { Label, mix, ramp } from "./step-paper.js";
type Graph = ReturnType<typeof edges>;
const total = (graph: Graph, ids: number[], cost: number) => {
    const term = (v: number) => v < 0 ? '(' + fmt(v, 5) + ')' : fmt(v, 5);
    return ids.map(j => term(graph[j]!.weight)).join('+') + '=' + fmt(cost, 5);
};
export function Roads({ p, t, name, compact, zh }: SceneProps) {
    const dir = name === 'dijkstra', w = compact ? 400 : 640, h = compact ? 400 : 320, e = edges(p);
    const frame = dir ? dijkstraFilm.at(p, t) : treeRoad.at(p, t);
    const d = 'dist' in frame.now ? frame.now : null, m = 'picked' in frame.now ? frame.now : null;
    const { edge, finish } = frame.now, active = e[edge];
    const taken = m?.picked ?? e.filter(link => d!.parent[link.v] === link.u).map(link => link.id);
    const labels = d ? d.done.map(j => vertices[j]!) : m!.picked.map(id => vertices[e[id]!.u] + '–' + vertices[e[id]!.v]);
    const ordered = zh ? dir ? '定点顺序' : '选边顺序' : dir ? 'Settle order' : 'Edge order';
    const method = dir ? 'Dijkstra' : p.method ? 'Kruskal' : 'Prim';
    const route = shortest(e.filter(g => taken.includes(g.id)), dir);
    const best = shortest(e, dir), negative = e.some(q => q.weight < 0);
    const diff = route.cost - best.cost;
    const missed = d?.missed ? dijkstraSteps(p).find(q => q.missed) : undefined;
    const cause = missed && e[missed.edge];
    const message = () => {
        if (m) {
            const gap = diff > 1e-10 ? (zh ? '树上多走 ' + fmt(diff, 5) : 'Tree detour +' + fmt(diff, 5)) :
                (zh ? '这次两条路等长' : 'Equal trip costs');
            return method + (zh ? ' 连通总价 ' : ' · network ') + fmt(m.cost, 5) + '  ·  ' + gap;
        }
        if (cause && missed) {
            const v = vertices[cause.v], prior = fmt(missed.dist[cause.v]!, 5), after = fmt(missed.dist[cause.u]! + cause.weight, 5);
            return zh ? `${v} 已定为 ${prior}，后来经 ${vertices[cause.u]} 只需 ${after}` :
                `${v} fixed at ${prior} · later via ${vertices[cause.u]} costs ${after}`;
        }
        return negative ? (zh ? '这次相同，有负边仍不能保证正确' : 'Costs match here · negative edges can mislead') :
            (zh ? '边权非负，已定的距离不会再缩短' : 'Nonnegative edges · settled distances hold');
    };
    function network(other: boolean, ox: number, cy: number, width: number, ry: number) {
        const path = other ? best : route, prefix = other ? 'verify-' : '', tone = other ? teal : blue;
        const inset = finish ? 34 : compact ? 50 : 76;
        const X = [ox + inset, ox + width / 2, ox + width / 2, ox + width - inset], Y = [cy, cy - ry, cy + ry, cy];
        const nodeText = (i: number) => vertices[i] + (d && !finish ? ' ' + (Number.isFinite(d.dist[i]) ? digits(d.dist[i]!, 6) : '∞') : '');
        const box = (i: number) => !finish && dir ? Math.max(56, Math.min(86, nodeText(i).length * 10 + 9)) : finish ? 34 : 44;
        const height = finish ? 32 : 39;
        const title = other ? (zh ? '逐条核对' : 'Check all') : dir ? (zh ? '定点版' : 'Dijkstra') : (zh ? '沿树走' : 'On tree');
        const label = title + '   ' + namePath(path.path);
        const math = finish ? total(e, path.ids, path.cost) : '';
        return _jsxs("g", { children: [finish && _jsx(Label, { "x": ox + width / 2, "y": cy - ry - 29, "text": label, "width": width - 12, "size": 18, "tone": tone, "strong": true, "id": other ? 'exact' : 'route' }), e.map(({ u, v, key, weight, id }) => {
                    const x = X[u]!, y = Y[u]!, xx = X[v]!, yy = Y[v]!, len = Math.hypot(xx - x, yy - y);
                    const dx = (xx - x) / len, dy = (yy - y) / len;
                    const hot = !finish && id === edge, seen = finish ? path.ids.includes(id) : taken.includes(id);
                    const branch = finish && !other && m?.picked.includes(id) && !seen;
                    const risk = weight < 0;
                    const color = hot && m?.rejected ? warm : hot ? blue : seen ? tone : branch ? tint(blue, 56) : line;
                    const gap = Math.min(box(v) / 2 / Math.abs(dx), height / 2 / Math.abs(dy)) + 2;
                    const endX = xx - dx * gap, endY = yy - dy * gap;
                    const bold = hot || seen;
                    const word = vertices[u] + (dir ? ' → ' : ' – ') + vertices[v] + ' · ' + weight;
                    const dashed = other && seen || hot && m?.rejected === true;
                    const thick = bold ? 3.5 : branch ? 2.8 : 1.4;
                    return _jsxs("g", { "key": key, ...spot(prefix + 'edge' + id, word), children: [dir ? _jsx(Pointer, { "x": x, "y": y, "u": endX, "v": endY, "tone": color, "head": finish && compact ? 6 : 7, "width": thick, "dash": dashed }) : _jsx(Guide, { "x": x, "y": y, "u": xx, "v": yy, "color": color, "width": thick, "dash": dashed }), risk && !seen && _jsx("circle", { "cx": x * .67 + xx * .33, "cy": y * .67 + yy * .33, "r": 3, "fill": warm }), hot && m?.rejected && _jsx("path", { "d": `M${mix(x, xx, .28) - 6} ${mix(y, yy, .28) - 6}l12 12m0 -12l-12 12`, "stroke": warm, "strokeWidth": 3 }), !finish && frame.next.edge === id && frame.f > 0 && _jsx("circle", { "cx": mix(x, xx, ramp(frame.f)), "cy": mix(y, yy, ramp(frame.f)), "r": 5, "fill": blue })] });
                }), vertices.map((s, j) => {
                    const fixed = d?.done.includes(j), lit = !finish && (d ? d.done.at(-1) === j : p.method ? taken.some(id => e[id]!.u === j || e[id]!.v === j) : m?.used.includes(j));
                    const mark = finish ? path.path.includes(j) : fixed || lit;
                    const value = nodeText(j), focus = finish && j === 3;
                    return _jsx(Keycap, { "key": s, "x": X[j]!, "y": Y[j]!, "w": box(j), "h": height, "size": finish ? 17 : 18, "value": value, "round": !fixed || finish, "tone": tone, "word": value + (fixed && !finish ? (zh ? ' 已定' : ' settled') : ''), "id": prefix + s, "kind": focus ? 'gold' : lit ? 'solid' : mark ? 'tint' : 'plain' });
                }), e.map(({ u, v, key, weight, id }) => {
                    const x = (X[u]! + X[v]!) / 2, y = (Y[u]! + Y[v]!) / 2, val = digits(weight, 6);
                    const span = Math.min(width * .195, Math.max(28, val.length * 10 + 6)), hot = !finish && id === edge;
                    const color = weight < 0 || hot && m?.rejected ? warm : (finish ? path.ids : taken).includes(id) ? tone : muted;
                    return _jsxs("g", { "key": key, children: [_jsx("rect", { "x": x - span / 2, "y": y - 11, "width": span, "height": 22, "fill": paper, "rx": 6, "stroke": hot ? color : 'none', "strokeWidth": 1.7 }), _jsx(Label, { "x": x, "y": y + 6, "width": span - 2, "size": 17, "text": val, "strong": true, "tone": color, "id": prefix + 'weight' + key }), _jsx(Drag, { "cx": x, "cy": y, "r": finish ? 18 : 23, "fixed": true, "control": key, "value": (_, yy) => weight + (y - yy) / 7, "at": "end" })] });
                }), finish && _jsx("g", { ...spot(other ? 'best' : 'cost', label + ' · ' + path.cost), children: _jsx(MathLine, { "x": ox + width / 2, "y": cy + ry + 34, "w": width - 10, "h": 30, "math": math, "size": Math.min(18, (width - 22) / Math.max(1, math.length * .76)) }) })] });
    }
    if (finish) {
        const width = compact ? w : w / 2, ry = compact ? 39 : 69, cy = compact ? 86 : 134;
        return _jsxs("g", { children: [network(false, 0, cy, width, ry), compact ? _jsx(Guide, { "x": 18, "y": 176, "u": w - 18, "v": 176, "color": line }) : _jsx(Guide, { "x": w / 2, "y": 22, "u": w / 2, "v": 264, "color": line }), network(true, compact ? 0 : w / 2, compact ? 265 : cy, width, ry), _jsx(Label, { "x": w / 2, "y": h - 32, "width": w - 16, "text": ordered + '   ' + labels.join('   →   '), "size": 16, "tone": muted, "id": "order" }), _jsx(Label, { "x": w / 2, "y": h - 8, "width": w - 20, "text": message(), "size": 18, "strong": true, "tone": cause || diff > 1e-10 ? warm : navy, "id": "conclusion" })] });
    }
    const n = dir ? 4 : 3;
    function detail() {
        if (d) {
            const u = d.done.at(-1);
            if (u === undefined)
                return zh ? '待选   S  0     A  ∞     B  ∞     T  ∞' : 'Open   S  0     A  ∞     B  ∞     T  ∞';
            const open = d.dist.flatMap((_, i) => !d.done.includes(i) || i === u ? [i] : []);
            open.sort((i, j) => d.dist[i]! - d.dist[j]!);
            return (zh ? '本轮候选   ' : 'Candidates   ') + open.map(i => vertices[i] + ' ' + (Number.isFinite(d.dist[i]) ? digits(d.dist[i]!, 6) : '∞')).join('   ·   ');
        }
        if (taken.length === 3)
            return (zh ? '沿树走  ' : 'Tree trip  ') + namePath(route.path) + '  =  ' + fmt(route.cost, 5);
        const groups = vertices.map((_, i) => i);
        for (const id of taken) {
            const { u, v } = e[id]!, from = groups[v];
            groups.forEach((g, j) => { if (g === from)
                groups[j] = groups[u]!; });
        }
        const merged = [...new Set(groups)].map(id => vertices.filter((_, i) => groups[i] === id).join(' ')).join('  |  ');
        return (m?.rejected ? (zh ? '成环，仍为   ' : 'Cycle · still   ') : (zh ? '连通分组   ' : 'Components   ')) + merged;
    }
    const dx = Math.min(88, (w * .68) / n), lane = h - (compact ? 104 : 87);
    const title = d ? (zh ? '方框中的距离已定' : 'Boxed distances are settled') :
        (zh ? '连通总价 ' : 'Network cost ') + fmt(m!.cost, 5);
    const proposal = d && active ? d.dist[active.u]! + active.weight : 0;
    const held = !!(d && active && d.done.includes(active.v) && proposal < d.dist[active.v]!);
    const analysis = d && active ?
        (held ? (zh ? '更短，已定不改' : 'Cheaper · locked') :
            d.changed ? (zh ? '更短，更新' : 'Update') : (zh ? '没有更短' : 'No gain')) : '';
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .22, "y": 22, "width": w * .36, "text": method, "tone": navy, "size": 19, "strong": true }), _jsx(Label, { "x": w * .675, "y": 22, "width": w * .57, "text": title, "tone": blue, "size": 17, "id": "cost" }), network(false, 0, compact ? 153 : 123, w, compact ? 88 : 61), _jsx(Label, { "x": w * .17, "y": lane + 6, "width": w * .29, "text": ordered, "tone": muted, "size": 16 }), _jsx("g", { ...spot('order', labels.join(' → ')), children: seq(n).map(j => {
                    const x = w * .655 + (j - (n - 1) / 2) * dx, latest = j === labels.length - 1;
                    return _jsxs("g", { "key": j, children: [j < n - 1 && _jsx(Guide, { "x": x, "y": lane, "u": x + dx, "v": lane, "color": line, "dash": false }), _jsx(Keycap, { "x": x, "y": lane, "w": dx * .75, "h": 31, "value": labels[j] ?? '·', "size": 16, "kind": latest ? 'gold' : labels[j] ? 'tint' : 'ghost' })] });
                }) }), d && active ? _jsxs("g", { children: [_jsx(MathLine, { "x": w * .34, "y": h - 37, "w": w * .64, "h": 36, "math": `d(${vertices[active.u]})+w=${fmt(d.dist[active.u]!, 5)}+(${fmt(active.weight, 5)})=${fmt(proposal, 5)}`, "size": Math.min(compact ? 15 : 18, w * .57 / (12 + String(proposal).length)) }), held && compact && !zh ? _jsxs("g", { ...spot('settled', 'Shorter path, no update to a settled distance'), children: [_jsx(Label, { "x": w * .825, "y": h - 43, "text": "Shorter path", "width": w * .31, "size": 16, "tone": warm, "strong": true }), _jsx(Label, { "x": w * .825, "y": h - 21, "text": "No update", "width": w * .31, "size": 16, "tone": warm, "strong": true })] }) : _jsx(Label, { "x": w * .825, "y": h - 31, "text": analysis, "width": w * .30, "size": 17, "tone": held ? warm : blue, "strong": true })] }) : _jsx(_Fragment, { children: [m && m.picked.length > 0 && _jsx(MathLine, { "x": w / 2, "y": h - 50, "h": 29, "w": w - 18, "math": (m.picked.length === 1 ? '0+' : '') + total(e, m.picked, m.cost), "size": m.cost > 10000 ? 13 : 16 }), _jsx(Label, { "x": w / 2, "y": h - 14, "text": detail(), "width": w - 24, "size": 17, "tone": m?.rejected ? warm : navy })] })] });
}
