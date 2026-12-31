// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/automata.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { kmpFilm,matching,strings } from "../../../core/model/lecture/labs/automata-search.js";
import { growTree,rotationFilm } from "../../../core/model/lecture/labs/automata-tree.js";
import { inputs } from "../../../core/model/lecture/labs/step-film.js";
import type { ComponentType } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Costs } from "./c01-costs.js";
import { Keycap,line,navy,Pointer } from "./c01-ink.js";
import { Brackets,Sets } from "./c01-languages.js";
import { blue,Guide,muted,paper,type SceneProps,Tag,teal,warm } from "./paper.js";
import { space } from "./plot-paper.js";
import { Label,mix,Options,ramp,Tap } from "./step-paper.js";
function Rotations({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), steps = growTree(p), { i, now: a, f, next, end } = rotationFilm.at(p, t);
    const moving = f > 0 && a.rotations !== next.rotations;
    // 最后一步只是核对。保留最后一次结构变化，翻色时也能看到此前的两条红边。
    const j = i === end ? i - 1 : i;
    const flip = steps[j - 1]?.reason[1] === 'Flip colors' && steps[j]?.reason[1] === 'Black root';
    const checking = steps[j]?.mark?.[0] === 'before' && steps[j - 1]?.reason[1] === 'Insert';
    const at = moving ? next : steps[flip ? j - 1 : j]!, prev = moving ? a : steps[Math.max(0, j - (flip || checking ? 2 : 1))]!;
    const changed = at.rotations !== prev.rotations, check = a.reason[1] === 'Check heights';
    const pivot = changed ? at.active[1] : undefined, down = changed ? at.active[0] : undefined;
    const rb = !!p.method, method = rb ? 'LLRB' : 'AVL';
    const keys = inputs(p, 7), order = a.nodes.map(u => u.key);
    const levels = (row: typeof a) => Math.max(0, ...row.nodes.map(u => u.level + 1));
    const stagger = compact && order.length > 4;
    const pitch = (w - 14) / 7, half = stagger ? w - 67 : w * .5 - 16;
    const dx = half / Math.max(1, order.length), height = stagger ? 89 : compact ? 149 : 103;
    const dy = height / Math.max(2, levels(prev) - 1, levels(a) - 1, levels(at) - 1);
    const kind = i === end && flip ? at.reason[zh ? 0 : 1] : a.reason[zh ? 0 : 1];
    const note = () => {
        if (changed)
            return zh ? at.reason[0] + '  ·  ' + pivot + ' 上移，' + down + ' 下移' :
                at.reason[1] + ' · ' + pivot + ' up, ' + down + ' down';
        if (check) {
            const x = a.nodes.find(q => Math.abs(q.balance) > 1);
            if (x)
                return zh ? x.key + ' 的' + (x.balance > 0 ? '左' : '右') + '侧多 ' + Math.abs(x.balance) + ' 层' :
                    x.key + ' · ' + (x.balance > 0 ? 'left' : 'right') + ' taller by ' + Math.abs(x.balance);
        }
        if (rb && at.reason[1] === 'Flip colors')
            return zh ? '翻色，父子关系不变' : 'Flip colors · same parents';
        if (a.reason[1] === 'Duplicate')
            return zh ? '重复键，保留原节点' : 'Duplicate · keep original node';
        return kind;
    };
    function board(before: boolean) {
        const state = before ? prev : moving && f >= .5 ? next : a, source = before ? prev : a;
        const prefix = before ? 'was-' : '', cx = stagger ? 33 : w * (before ? .245 : .755);
        const top = stagger ? (before ? 96 : 219) : (compact ? 126 : 118);
        const mid = stagger ? (before ? 132 : 256) : (compact ? 101 : 90);
        const start = stagger ? 62 : cx - half / 2, bw = Math.min(52, dx - 5);
        const atX = (key: number) => start + (order.indexOf(key) + .5) * dx;
        const atY = (key: number) => {
            const n = source.nodes.find(q => q.key === key)!;
            const dest = moving && !before ? next.nodes.find(q => q.key === key) : undefined;
            return top + dy * mix(n.level, dest?.level ?? n.level, ramp(f));
        };
        const root = source.nodes.find(q => !q.level)?.key ?? '∅', dest = next.nodes.find(q => !q.level)?.key;
        const swap = !before && moving && root !== dest;
        const heading = swap ? (zh ? '换根' : 'Root') : before ? (zh ? '之前' : 'Before') : (zh ? '现在' : 'Now');
        const label = swap ? root + ' → ' + dest : (zh ? '根 ' : 'Root ') + root;
        return _jsxs("g", { children: [stagger ? _jsxs("g", { children: [_jsx(Label, { "x": cx, "y": mid - 5, "width": 58, "text": heading, "size": 16, "tone": before ? muted : blue, "strong": true }), _jsx(Label, { "x": cx, "y": mid + 16, "width": 60, "text": label, "size": 16, "tone": navy, "id": prefix + 'root' })] }) : _jsx(Label, { "x": cx, "y": mid - 5, "width": half, "text": heading + '  ·  ' + label, "size": 17, "tone": before ? muted : blue, "strong": true, "id": prefix + 'root' }), !state.nodes.length && _jsx(Label, { "x": stagger ? w * .55 : cx, "y": top + height * .5, "width": half, "text": "\u2205", "size": 23, "tone": muted }), state.nodes.map(q => {
                    const parent = q.parent;
                    if (parent === null)
                        return null;
                    const [x, y, u, v] = [atX(parent), atY(parent), atX(q.key), atY(q.key)];
                    const active = changed && [down, pivot].includes(q.key) && [down, pivot].includes(parent);
                    return _jsxs("g", { "key": q.key, children: [_jsx(Guide, { "x": x, "y": y, "u": u, "v": v, "width": q.red ? 6 : active ? 3 : 2.1, "color": q.red ? warm : active ? blue : muted, "dash": false }), q.red && _jsx(Guide, { "x": x, "y": y, "u": u, "v": v, "width": 2, "color": paper, "dash": false })] });
                }), state.nodes.map(q => {
                    const x = atX(q.key), y = atY(q.key), lift = q.key === pivot, lower = q.key === down;
                    const label = q.key + (rb ? q.red ? zh ? ' 红' : ' red' : zh ? ' 黑' : ' black' : (zh ? ' 高度差 ' : ' balance ') + q.balance);
                    const active = !before && at.active.includes(q.key);
                    return _jsxs("g", { "key": q.key, children: [_jsx(Keycap, { "round": true, "x": x, "y": y, "w": bw, "h": stagger ? 29 : 32, "value": q.key, "size": 18, "id": prefix + 'node' + q.key, "word": label, "tone": q.red ? warm : lift || lower || active ? blue : navy, "kind": lift ? (before ? 'tint' : 'gold') : lower ? (before ? 'solid' : 'tint') : active ? 'solid' : 'plain' }), q.red && _jsx("circle", { "cx": x + bw * .35, "cy": y - 12, "r": 4.6, "fill": warm, "stroke": paper })] });
                })] });
    }
    const gap = stagger ? 193 : w * .5;
    const heading = moving ? (zh ? '旋转 ' : 'Turns ') + a.rotations + ' → ' + next.rotations :
        (zh ? '旋转 ' : 'Turns ') + a.rotations + '  ·  ' + levels(a) + (zh ? ' 层' : ' levels');
    return _jsxs("g", { children: [keys.map((key, k) => {
                const x = 7 + (k + .5) * pitch, label = (zh ? '插入 ' : 'Insert ') + key, on = k < p.take!;
                return _jsxs("g", { "key": k, children: [_jsx(Keycap, { "x": x, "y": 21, "w": pitch - 6, "h": 31, "value": key, "size": 17, "id": 'in' + k, "word": label, "kind": !on ? 'ghost' : k === a.used - 1 ? 'solid' : k < a.used ? 'tint' : 'plain' }), _jsx(Tap, { "x": x, "y": 21, "w": pitch, "h": 40, "label": label, "control": on ? 'time' : 'take', "value": on ? steps.findIndex(s => s.used === k + 1) : k + 1 })] });
            }), _jsx(Label, { "x": w * .295, "y": 62, "width": w * .56, "text": note(), "size": 17, "strong": true, "tone": blue, "id": "motion" }), _jsx(Label, { "x": w * .79, "y": 62, "width": w * .403, "text": heading, "size": 16, "tone": muted, "id": "count" }), stagger ? _jsx(Guide, { "x": 11, "y": gap + 7, "u": w - 11, "v": gap + 7, "color": line }) : _jsx(Pointer, { "x": gap - 11, "y": compact ? 90 : 76, "u": gap + 11, "v": compact ? 90 : 76, "tone": navy, "head": 7 }), board(true), board(false), _jsx(Label, { "x": w / 2, "y": h - 55, "width": w - 14, "text": (zh ? '中序  ' : 'Inorder  ') + (order.join(' < ') || '∅'), "size": 18, "strong": true, "tone": teal, "id": "inorder" }), _jsx(Options, { "x": 5, "y": h - 17, "w": w * .48, "selected": p.method!, "items": ['AVL', 'LLRB'], "control": "method" }), _jsx(Label, { "x": w * .741, "y": h - 12, "width": w * .48, "text": rb ? (zh ? '双线表示红边' : 'Double = red link') :
                    (zh ? method + ' 看左右高度差' : 'AVL · compare heights'), "tone": muted, "size": 16 })] });
}
function Search({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), { now: a, i, end, f, next } = kmpFilm.at(p, t);
    const { text, pattern, pi } = strings(p), history = matching(p), naive = !!p.naive;
    const done = i === end, miss = a.status === 'miss', shifting = miss && f > 0, realign = a.status === 'shift';
    const prior = realign ? history[i - 1]! : a, after = shifting ? next : a, compare = shifting || realign;
    const start = after.i - after.j, old = prior.i - prior.j;
    const origin = shifting ? mix(old, start, ramp(f)) : start;
    const trail = prior.j - after.j, keep = compare && !naive ? after.j : 0;
    const length = Math.max(text.length, start + pattern.length);
    const lead = compact ? 59 : 84, pitch = Math.min(57, (w - lead - 6) / length);
    const X = (index: number) => lead + (w - lead - 6 - length * pitch) / 2 + pitch * (index + .5);
    const top = compact ? 91 : 74, board = compact ? 238 : 189, mid = (top + board) / 2;
    const by = compare ? board : mid + 17, dy = compact ? 38 : 34;
    const status = done ? (a.found < 0 ? zh ? '未找到 −1' : 'No match −1' : (zh ? '起点下标 ' : 'Start index ') + a.found) :
        realign ? (zh ? '重新对齐' : 'Realign') : miss ? (zh ? '失配' : 'Mismatch') : (zh ? '逐个比较' : 'Compare');
    const count = zh ? '已比 ' + a.checks + ' 次' : a.checks + (a.checks === 1 ? ' check' : ' checks');
    const legend = (naive ? zh ? '朴素法' : 'Naive' : 'KMP') + '  ·  ' + status;
    const message = () => {
        if (done && !counterpart) {
            const other = matching({ ...p, naive: 1 - p.naive! }).at(-1)!.checks;
            const method = naive ? 'KMP' : zh ? '朴素法' : 'Naive', delta = other - a.checks;
            const diff = !delta ? (zh ? '一样多' : 'same count') :
                zh ? (delta > 0 ? '多 ' : '少 ') + Math.abs(delta) + ' 次' : Math.abs(delta) + (delta > 0 ? ' more' : ' fewer');
            return method + (zh ? '比 ' + other + ' 次，' : ' · ' + other + (other === 1 ? ' check' : ' checks') + ' · ') + diff;
        }
        if (done)
            return a.found < 0 ? zh ? '未找到，返回 −1' : 'Not found · return −1' :
                (zh ? '完整匹配，从下标 ' : 'Full match at index ') + a.found;
        if (miss)
            return text[a.i] + ' ≠ ' + pattern[a.j] + '   ·   ' + (zh ? '前 ' + a.j + ' 个已匹配' : a.j + ' matched before this');
        if (realign) {
            if (naive)
                return zh ? '起点右移一格，下标回到 ' + a.i : 'Advance start one · back to index ' + a.i;
            return keep ? (zh ? '沿用 ' + pattern.slice(0, keep) + '，模式串右移 ' + trail + ' 格' :
                'Reuse ' + pattern.slice(0, keep) + ' · shift pattern right by ' + trail) :
                (zh ? '没有可沿用的字符，原文指针不动' : 'No reuse · same text cursor');
        }
        return naive ? (zh ? '失配后换起点，重新核对' : 'After a miss, try the next start') :
            (zh ? 'π 记录前缀和后缀能重合多少格' : 'π records how many letters can be reused');
    };
    function row(s: string, y: number, from: number, role: 'old' | 'text' | 'pattern') {
        const source = role === 'text', before = role === 'old', k = source ? 'word' : 'pattern';
        const name = source ? (zh ? '原文' : 'Text') : before ? (zh ? '失配' : 'Miss') :
            shifting ? (zh ? '右移' : 'Shift') : realign ? (zh ? '移后' : 'After') : (zh ? '模式' : 'Find');
        return _jsxs("g", { children: [_jsx(Label, { "x": lead * .48, "y": y + 6, "width": lead - 5, "text": name, "size": 16, "tone": before ? warm : navy, "strong": true }), [...s].map((c, j) => {
                    const x = X(from + j), index = Math.round(from) + j;
                    const label = (source ? (zh ? '原文 ' : 'Text ') : (zh ? '模式 ' : 'Pattern ')) + j + ' · ' + c;
                    const bad = before ? j === prior.j : miss && (source ? j === a.i : !shifting && j === a.j);
                    const matched = source ? j >= start && j < after.i : before ? j < prior.j : j < after.j;
                    const retained = keep > 0 && (before ? j >= trail && j < prior.j : source ? matched : j < keep);
                    const focus = !done && !before && !shifting && index === after.i && after.i < text.length && after.j < pattern.length;
                    const tone = bad ? warm : retained || matched ? teal : focus ? blue : muted;
                    return _jsxs("g", { "key": j, children: [source && _jsx(Tag, { "x": x, "y": y - dy / 2 - 10, "color": focus ? blue : muted, "strong": focus, "size": 15, children: j }), _jsx(Keycap, { "x": x, "y": y, "w": pitch - 3, "h": dy, "value": c, "size": 18, "kind": bad ? 'solid' : retained ? 'gold' : focus ? 'solid' : matched ? 'tint' : before ? 'ghost' : 'plain', "id": (before ? 'old' : k) + j, "word": label, "tone": tone }), !before && _jsx(Tap, { "x": x, "y": y, "w": pitch, "h": dy + 7, "control": k, "value": p[k]! + (c === 'C' ? -2 : 1) * 3 ** j, "at": "keep", "label": label })] });
                })] });
    }
    const cursor = a.i === text.length ? (zh ? '原文读完，指针 ' : 'End · cursor ') + a.i :
        (zh ? '原文下标 ' : 'Index ') + (realign && naive ? prior.i + ' → ' : '') + a.i;
    const matched = (zh ? '已对上 ' : 'Matched ') + a.j + (zh ? ' 格' : '');
    const fromIndex = compare ? prior.j - 1 : miss ? a.j - 1 : -1;
    const piY = by + (compact ? 48 : 39);
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .305, "y": 22, "width": w * .59, "text": legend, "tone": miss ? warm : navy, "size": 18, "strong": true, "id": "status" }), _jsx(Label, { "x": w * .802, "y": 22, "width": w * .354, "text": count, "tone": blue, "size": 17, "strong": true, "id": "checks" }), Array.from({ length: after.j }, (_, j) => {
                const x = X(start + j);
                return _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": x, "y": top + dy / 2, "u": x, "v": (compare ? mid : by) - dy / 2, "color": teal, "dash": false, "width": 2 }), compare && _jsx(Pointer, { "x": x, "y": mid + dy / 2, "u": X(origin + j), "v": by - dy / 2 - 1, "tone": teal, "head": 5 })] });
            }), compare && _jsx(Guide, { "x": X(prior.i), "y": top + dy / 2, "u": X(prior.i), "v": mid - dy / 2, "color": warm, "width": 2 }), row(text, top, 0, 'text'), compare && row(pattern, mid, old, 'old'), row(pattern, by, origin, 'pattern'), !naive ? _jsxs("g", { children: [_jsx(Label, { "x": lead * .48, "y": piY + 5, "width": lead - 5, "text": "\u03C0", "size": 19, "tone": muted }), pi.map((value, j) => {
                        const hit = fromIndex === j, x = X(origin + j);
                        return _jsxs("g", { "key": j, children: [hit && _jsx("rect", { "x": x - Math.min(14, pitch * .45), "y": piY - 12, "width": Math.min(28, pitch * .9), "height": 24, "rx": 4, "fill": teal }), _jsx(Tag, { "x": x, "y": piY + 6, "size": 16, "color": hit ? paper : muted, "strong": hit, "id": 'pi' + j, "word": 'π[' + j + '] = ' + value, children: value })] });
                    })] }) : realign && prior.i !== a.i && _jsx(Pointer, { "x": X(prior.i), "y": piY - 4, "u": X(a.i), "v": piY - 4, "tone": warm }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 73 : 61), "width": w - 18, "text": message(), "tone": miss ? warm : compare ? teal : navy, "strong": true, "size": 17, "id": "effect" }), _jsx(Label, { "x": w * .266, "y": h - (compact ? 42 : 34), "width": w * .50, "text": cursor, "size": 16, "strong": true, "tone": blue, "id": "cursor" }), _jsx(Label, { "x": w * .765, "y": h - (compact ? 42 : 34), "width": w * .44, "text": matched, "size": 16, "tone": teal, "id": "matched" }), _jsx(Options, { "x": w * .17, "y": h - 11, "w": w * .66, "control": "naive", "selected": p.naive!, "items": ['KMP', zh ? '朴素' : 'Naive'] })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    rotations: Rotations, kmp: Search, amortized: Costs, subsets: Sets, nesting: Brackets,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */