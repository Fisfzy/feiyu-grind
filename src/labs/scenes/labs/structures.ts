// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/structures.tsx.
import { ancestors, joins,roots, unionFilm } from "../../../core/model/lecture/labs/structures.js";
import type { ComponentType } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap, line, navy,Pointer } from "./c01-ink.js";
import { blue, Guide, muted, type SceneProps,seq, spot, teal, warm } from "./paper.js";
import { Label,mix, ramp, Tap } from "./step-paper.js";
import { Growing,Lanes, Probes } from "./structures-linear.js";
import { Heap,Tree } from "./structures-tree.js";
// 每棵树按叶子数分配横向空间，根在最外两棵子树的中心。组员行始终按编号排。
function forest(parent: number[], w: number) {
    const xs: number[] = [];
    let count = 0;
    const place = (j: number): number => {
        const kids = seq(8).filter(i => i !== j && parent[i] === j).map(place);
        xs[j] = kids.length ? (kids[0]! + kids.at(-1)!) / 2 : count++;
        return xs[j];
    };
    seq(8).filter(i => parent[i] === i).forEach(place);
    return xs.map(c => w / 2 + (c - (count - 1) / 2) * (w - 67) / Math.max(1, count - 1));
}
function Groups({ p, t, compact, zh }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const { now: a, next, f } = unionFilm.at(p, t), k = ramp(f);
    const search = p.key!, joining = a.stage === 'join', again = a.stage === 'again', moving = a.stage === 'compress';
    const first = unionFilm.at(p, p.joins!).now.parent;
    const past = ancestors(first, search), now = ancestors(a.parent, search);
    const reps = roots(a.parent), root = reps[search]!, n = new Set(reps).size;
    const old = forest(a.parent, w), dest = forest(next.parent, w);
    const X = (j: number) => mix(old[j]!, dest[j]!, k);
    const Y = (arr: number[], j: number) => 57 + (ancestors(arr, j).length - 1) * (compact ? 59 : 41);
    const cy = (j: number) => mix(Y(a.parent, j), Y(next.parent, j), k);
    const shown = again || moving ? now : a.path;
    const caption = joining ? (zh ? '合并 ' : 'Unions ') + a.used + ' / ' + p.joins :
        (zh ? '从 ' + search + ' 找根' : 'Find root of ' + search);
    const note = joining ? (a.used ? zh ? '根 ' + a.path[0] + ' 接到 ' + a.path[1] : 'Link ' + a.path.join(' → ') : zh ? '各自一组' : 'Separate sets') :
        moving ? (zh ? '改指针  ' : 'Relink  ') + a.path.join(' → ') :
            again ? (p.compress && past.length > 2 ? zh ? '路径变短，组员没变' : 'Shorter path · same set' :
                zh ? '路径与组员都没变' : 'Same path · same set') : (zh ? '沿箭头走到方框' : 'Follow arrows to a square');
    function edge(i: number, j: number, active: boolean, former = false) {
        const x = X(i), y = cy(i), u = X(j), v = cy(j), d = Math.hypot(x - u, y - v) || 1;
        const gap = Math.min(19, d * .45), nx = (u - x) / d, ny = (v - y) / d;
        return _jsx("g", { "key": i, "opacity": former ? .6 : 1, children: _jsx(Pointer, { "x": x + nx * 14, "y": y + ny * 14, "u": u - nx * gap, "v": v - ny * gap, "tone": former ? warm : active ? blue : line, "dash": former, "width": active ? 3.6 : 1.9, "head": Math.min(8, (d - gap - 14) * .7) }) });
    }
    function trail(path: number[], y: number, primary: boolean) {
        const title = primary ? (zh ? '首次' : 'First') : (zh ? '再查' : 'Again');
        const count = path.length - 1, tone = primary ? blue : teal;
        return _jsxs("g", { children: [_jsx(Label, { "x": w * .12, "y": y, "width": w * .21, "text": title, "tone": tone, "strong": true, "size": 17 }), _jsx(Label, { "x": w * .48, "y": y, "width": w * .49, "text": path.join(' → '), "tone": tone, "strong": true, "id": primary ? 'first-route' : 'route' }), _jsx(Label, { "x": w * .86, "y": y, "width": w * .24, "text": count + (zh ? ' 条边' : count === 1 ? ' hop' : ' hops'), "tone": tone, "strong": true, "size": 17 })] });
    }
    const dx = (w - 36) / 8;
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .22, "y": 22, "width": w * .4, "text": caption, "size": 19, "strong": true, "tone": navy }), _jsx(Label, { "x": w * .72, "y": 22, "width": w * .51, "text": note, "size": 17, "strong": true, "tone": teal, "id": "union-action" }), moving && a.path[0] !== undefined && edge(a.path[0], first[a.path[0]]!, false, true), seq(8).map(i => {
                const j = a.parent[i]!, changed = next.parent[i] !== j;
                const on = shown.includes(i) && shown.includes(j) || moving && a.path[0] === i;
                return _jsxs("g", { "key": i, children: [i !== j && _jsx("g", { "opacity": changed ? 1 - k : 1, children: edge(i, j, on) }), changed && k > 0 && _jsx("g", { "opacity": k, children: edge(i, next.parent[i]!, true) })] });
            }), seq(8).map(i => {
                const r = reps[i]!, isRoot = r === i, on = shown.includes(i);
                const label = zh ? `节点 ${i}，父节点 ${a.parent[i]}，根 ${r}` : `Node ${i}, parent ${a.parent[i]}, root ${r}`;
                return _jsxs("g", { "key": i, children: [_jsx(Keycap, { "x": X(i), "y": cy(i), "w": 34, "h": 32, "round": !isRoot, "value": i, "id": 'node' + i, "word": label, "kind": isRoot && on ? 'gold' : on ? 'solid' : isRoot ? 'tint' : 'plain', "tone": on ? blue : teal }), _jsx(Tap, { "x": X(i), "y": cy(i), "w": 40, "h": 39, "control": "key", "value": i, "label": zh ? '从 ' + i + ' 找根' : 'Find root of ' + i })] });
            }), joining ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h - 104, "text": zh ? '依次合并' : 'Unions in order', "width": w - 28, "size": 16, "tone": muted }), joins.slice(0, p.joins).map((pair, j) => _jsx(Label, { "key": j, "x": w * (j + .5) / p.joins!, "y": h - 78, "width": w / 7 - 6, "text": pair.join('–'), "size": 17, "strong": j === a.used - 1, "tone": j < a.used ? blue : muted }))] }) : _jsx(_Fragment, { children: [trail(a.stage === 'find' ? a.path : past, h - 104, true), again || moving ? trail(now, h - 78, false) : _jsx(Label, { "x": w / 2, "y": h - 78, "width": w - 16, "size": 16, "text": zh ? '下排同色相连的点属于同一组' : 'Joined marks below belong to one set', "tone": muted })] }), _jsxs("g", { ...spot('groups', (zh ? '同组 ' : 'Members ') + seq(8).filter(j => reps[j] === root).join(' ')), children: [_jsx(Label, { "x": w * .5, "y": h - 49, "width": w - 24, "text": (zh ? '共 ' + n + ' 组   ·   标出 ' + search + ' 所在组' :
                            n + (n === 1 ? ' set' : ' sets') + ' · Highlighting the set of ' + search), "size": 16, "tone": muted }), seq(8).map(j => {
                        const x = 18 + dx * (j + .5), same = reps[j] === root;
                        return _jsxs("g", { "key": j, children: [j > 0 && reps[j - 1] === reps[j] && _jsx(Guide, { "x": x - dx + 15, "y": h - 22, "u": x - 15, "v": h - 22, "color": same ? teal : line, "dash": false, "width": 3 }), _jsx(Keycap, { "x": x, "y": h - 22, "w": 30, "h": 28, "round": true, "value": j, "tone": teal, "size": 16, "kind": j === search ? 'gold' : same ? 'solid' : 'plain' })] });
                    })] })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    bst: Tree, heap: Heap, probing: Probes, lifo: Lanes, growing: Growing, disjoint: Groups,
};
