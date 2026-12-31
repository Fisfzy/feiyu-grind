// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/structures-tree.tsx.
import { inputs } from "../../../core/model/lecture/labs/step-film.js";
import { heapFilm, heapSteps, treeFilm, treeInput } from "../../../core/model/lecture/labs/structures-tree.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap, line,navy, Pointer } from "./c01-ink.js";
import { Branches, Print, scoreCorner,Sequence, type Trace } from "./c01-tree.js";
import { blue, Drag, faint, Guide, ink, muted, type SceneProps,seq, Tag, teal, useMark, waitingForMark, warm } from "./paper.js";
import { extent,Label, mix, ramp, Scale } from "./step-paper.js";
type Setup = SceneProps['p'];
// 对照只换插入顺序。输入本身已排好时，改用反向顺序。相同的键仍由原模型去重。
function alternate(p: Setup) {
    const keys = treeInput(p);
    for (const order of [0, 1, 2]) {
        const other = { ...p, order };
        if (order !== p.order && treeInput(other).some((v, i) => v !== keys[i]))
            return other;
    }
    return { ...p, order: p.order ? 0 : 1 };
}
function trace(p: Setup, t: number, masterEnd?: number): Trace {
    const keys = treeInput(p), built = treeFilm.at(p, keys.length).now.slots;
    // 主树先结束时，最后一次比较到结果帧之间只让对照树继续走。两边都在找时始终一拍一次。
    const end = masterEnd === undefined ? 0 : treeFilm.clock.duration(p);
    const fast = masterEnd !== undefined && masterEnd < end && t >= masterEnd - 1 && t < masterEnd;
    if (masterEnd !== undefined && masterEnd < end && t > masterEnd - 1)
        t += (t - masterEnd + 1) * (end - masterEnd);
    const { now: a, next, f } = treeFilm.at(p, t);
    return { p, keys, built, a, next, f, fast };
}
function summary({ a, p, built, keys }: Trace, b: Trace | undefined, zh: boolean, compact: boolean, paired: boolean) {
    const target = p.key!, mode = p.mode!, finish = a.stage === 'finish';
    if (a.stage === 'build')
        return a.used === 0 ? (zh ? '小的往左，大的往右' : 'Smaller left, larger right') :
            a.used === keys.length ? (zh ? '从根开始比较' : 'Start at the root') : (zh ? '逐个插入' : 'Insert in order');
    if (a.stage === 'replace')
        return zh ? '找后继 · 先向右，再往左到底' : 'Successor · right, then far left';
    if (mode === 1 && finish)
        return a.found ? (zh ? '已有这个键' : 'Already present') : (zh ? '接到空位上' : 'Attached at the gap');
    if (mode === 2 && finish) {
        if (!a.found)
            return zh ? '没找到，树不变' : 'Absent · unchanged';
        const children = built.filter(n => n.up === target).length;
        if (!children)
            return zh ? '直接删掉叶节点' : 'Remove the leaf';
        return children === 1 ? (zh ? '唯一的孩子接上' : 'Lift the only child') : (zh ? '用后继接替，中序仍递增' : 'Successor preserves order');
    }
    if (b?.fast) {
        const who = zh ? (compact ? '上图' : '左图') : (compact ? 'Top' : 'Left');
        const other = zh ? (compact ? '下图' : '右图') : (compact ? 'bottom' : 'right');
        return zh ? who + (a.found ? '先找到，' : '比完了，') + other + '快放' : who + (a.found ? ' first · ' : ' done · ') + other + ' sped up';
    }
    // 手动对比能改两组键。只有两棵树都含目标时，才能比较谁先找到。
    if (!mode && b && b.p.key === target && !b.p.mode && (!paired || keys.includes(target) && b.keys.includes(target))) {
        const first = a.found && (!b.a.found || a.count < b.a.count);
        if (a.found || b.a.found) {
            if (a.found && b.a.found && a.count === b.a.count)
                return zh ? '同时找到' : 'Found together';
            if (paired)
                return first ? (zh ? '先找到' : 'Found first') : a.found ? (zh ? '找到' : 'Found') : (zh ? '继续找' : 'Still looking');
            const who = compact ? (first ? '上图' : '下图') : (first ? '左图' : '右图');
            const side = compact ? (first ? 'Top' : 'Bottom') : (first ? 'Left' : 'Right');
            const gap = a.found && b.a.found ? Math.abs(a.count - b.a.count) : 0;
            return zh ? who + '先找到' + (gap ? '，少比 ' + gap + ' 次' : '') : side + ' first' + (gap ? ' · ' + gap + ' fewer' : '');
        }
        if (finish && b.a.stage === 'finish')
            return zh ? '都没找到' : 'Neither found it';
    }
    if (finish && !a.found)
        return zh ? '走到空位，没找到' : 'Empty link · absent';
    return a.found ? (zh ? '找到了' : 'Found') : (zh ? '每次比较一个节点' : 'One check per step');
}
function Trail({ run, zh, w, y, id, small, sortedBelow }: {
    run: Trace;
    zh: boolean;
    w: number;
    y: number;
    id: string;
    small: boolean;
    sortedBelow: boolean;
}) {
    const { a, p, keys, built } = run, mode = p.mode!, key = p.key!, last = a.path.at(-1);
    let text = a.path.join(' → '), tone = ink;
    if (a.stage === 'build') {
        const v = keys[a.used - 1], skip = v !== undefined && keys.indexOf(v) < a.used - 1;
        text = a.used === keys.length ? (zh ? '建好树，等着找 ' + key : 'Ready to find ' + key) :
            v === undefined ? (zh ? '空树' : 'Empty tree') : skip ? (zh ? '已有 ' + v + '，跳过' : 'Skip duplicate ' + v) : (zh ? '插入 ' : 'Insert ') + v;
        if (a.used < keys.length)
            text += '  ·  ' + a.used + ' / ' + keys.length;
        tone = muted;
    }
    else if (a.stage === 'replace') {
        text = (zh ? '后继路径  ' : 'Successor  ') + text;
        tone = teal;
    }
    else if (a.stage === 'finish' && mode !== 0) {
        text = (zh ? '中序  ' : 'Inorder  ') + (a.slots.map(n => n.key).join('  ') || '∅');
        tone = blue;
    }
    else if (a.stage === 'finish' && !a.found) {
        text += last !== undefined && key < last ? ' ↙ ∅' : ' ↘ ∅';
        tone = warm;
    }
    else if (a.stage === 'seek' && !a.found && last !== undefined) {
        text += key < last ? (zh ? '  ↙ 左' : '  ↙ L') : (zh ? '  ↘ 右' : '  ↘ R');
    }
    const replacement = mode === 2 && a.stage === 'finish' && a.found && built.some(n => n.up === key) ? last : undefined;
    const swap = replacement === undefined ? '' : zh ? replacement + ' 接替 ' + key : replacement + ' replaces ' + key;
    // 普通讲解聚焦中序时，外层已经显示完整序列。自己试和圈问保留图内结果。
    if (sortedBelow && mode && a.stage === 'finish') {
        text = swap || a.line[zh ? 0 : 1];
        tone = teal;
    }
    return _jsxs("g", { children: [swap && !sortedBelow && _jsx(Label, { "x": w / 2, "y": y - 29, "width": w - 22, "size": 19, "tone": teal, "strong": true, "text": swap }), _jsx(Label, { "x": w / 2, "y": y, "text": text, "width": w - 22, "size": small ? 16 : 19, "tone": tone, "strong": true, "id": id + 'path' })] });
}
function Panel({ run, id, zh, w, h, small, uid, sortedBelow = false }: {
    run: Trace;
    id: string;
    zh: boolean;
    w: number;
    h: number;
    small: boolean;
    uid: string;
    sortedBelow?: boolean;
}) {
    const { a, p, keys } = run, count = a.count;
    const order = (zh ? ['原顺序', '升序插入', '降序插入'] : ['As entered', 'Ascending', 'Descending'])[p.order!]!;
    const action = (zh ? ['找', '插入', '删除'] : ['Find', 'Insert', 'Delete'])[p.mode!]!;
    const gap = small ? 15 : 20, sz = small ? 16 : 18;
    const countWidth = zh ? (small ? 74 : 115) : 101;
    const left = gap + (zh ? order.length * sz : order.length * sz * .53) + 7;
    // 很长的带符号键单占一行，保留完整输入顺序。
    const wide = keys.join('').length * 7 + keys.length * 3 > w - left - countWidth - 9;
    const bottom = h - (small ? 38 : 70), top = wide ? 64 : small ? 50 : 64;
    const corner = !wide && small && w < 400 ? scoreCorner(run.built, w, top, bottom, countWidth) : undefined;
    const tx = corner ?? w - countWidth / 2 - 5, ty = corner ? top + 11 : 23;
    const space = w - left - (corner ? 18 : countWidth + 9);
    const built = a.stage === 'build', miss = a.stage === 'finish' && !a.found && p.mode !== 1;
    const score = zh ? (small ? '' : '比较 ') + count + ' 次' : count + (count === 1 ? ' check' : ' checks');
    const checking = built && a.used < keys.length;
    const name = order + ' ' + keys.join(' ') + ' · ' + score;
    return _jsxs("g", { "role": "group", "aria-label": name, children: [_jsx(Tag, { "x": gap, "y": 21, "size": sz, "color": muted, "anchor": "start", children: order }), _jsx(Sequence, { "x": wide ? 12 : left, "w": wide ? w - 24 : space, "y": wide ? 41 : 21, "keys": keys, "active": checking ? a.used - 1 : -1, "zh": zh, "id": id }), _jsxs("g", { "data-checks": count, children: [a.found && !p.mode && _jsx("path", { "d": `M${tx - countWidth * .39} ${ty - 6}l${countWidth * .81} -2 -3 9 -${countWidth * .81} 2Z`, "fill": "var(--lab-amber)" }), _jsx("text", { "x": tx, "y": ty, "fontSize": built ? sz : zh && small ? corner ? 27 : 24 : 19, "fill": built ? muted : miss ? warm : blue, "textAnchor": "middle", "fontWeight": 690, "className": "dt2-lab-bare", "data-spot": id + 'checks', "data-name": (zh ? '查找比较 ' + count + ' 次' : score), children: score })] }), _jsx(Branches, { "run": run, "id": id, "uid": uid, "w": w, "top": top, "bottom": bottom, "action": action, "zh": zh, "small": small }), _jsx(Trail, { "run": run, "zh": zh, "id": id, "w": w, "y": h - 2, "small": small, "sortedBelow": sortedBelow })] });
}
export function Tree({ p, t, compact = false, zh, uid, paired = false, counterpart, elapsed, focus, trying }: SceneProps) {
    const mark = useMark(), hidden = waitingForMark(mark);
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const action = (zh ? ['找', '插入', '删除'] : ['Find', 'Insert', 'Delete'])[p.mode!]!;
    if (hidden)
        return _jsxs("g", { children: [_jsx(Tag, { "x": w / 2, "y": h * .17, "color": muted, children: zh ? '按这个顺序插入' : 'Insert in this order' }), _jsx(Sequence, { "x": 23, "y": h * .31, "keys": treeInput(p), "active": -1, "w": w - 46, "zh": zh, "id": "", "large": true }), _jsxs(Tag, { "x": w / 2, "y": h * .52, "size": 28, "color": blue, "strong": true, children: [action, p.key] }), _jsx(Tag, { "x": w / 2, "y": h * .65, "color": muted, children: zh ? '从根出发，每到一个节点比一次' : 'One check per node, starting at the root' }), _jsx(Scale, { "w": w, "y": h - 35, "n": 7, "answer": 0, "word": zh ? '比较次数' : 'Checks' })] });
    const main = trace(p, t), dual = !p.mode && !paired;
    const other = dual ? trace(alternate(p), t, treeFilm.clock.duration(p)) :
        counterpart ? trace(counterpart, elapsed ?? t) : undefined;
    const title = dual ? (zh ? '同样找 ' + p.key + '，要比较几次？' : 'Find ' + p.key + ' · How many checks?') : action + ' ' + p.key;
    const note = summary(main, other, zh, compact, paired);
    const header = compact && dual ? 34 : 38, bottom = h - (mark ? 87 : 17);
    const tall = dual && compact;
    const pw = dual && !tall ? w / 2 : w, ph = tall ? (bottom - header - 12) / 2 : bottom - header;
    const accent = main.a.stage === 'finish' && !main.a.found && p.mode !== 1 ? warm : main.a.found || other?.a.found || main.a.stage === 'finish' ? teal : muted;
    const room = compact ? (dual ? 180 : 238) : 290;
    const initial = compact && dual ? (zh ? '同样找 ' + p.key + '，比几次？' : 'Find ' + p.key + ' · Checks?') : title;
    const scale = dual ? (compact ? (zh ? '上图比较次数' : 'Top · checks') : (zh ? '左图比较次数' : 'Left · checks')) : (zh ? '比较次数' : 'Checks');
    return _jsxs("g", { children: [_jsx(Print, { "uid": uid }), _jsx(Tag, { "x": 15, "y": 24, "strong": true, "size": Math.min(compact ? 18 : 21, (w - room - 35) / extent(initial)), "color": "var(--lab-print)", "anchor": "start", children: initial }), _jsx(Label, { "x": w - 12 - room / 2, "y": 23, "width": room, "text": note, "size": compact ? 16 : 18, "tone": accent, "strong": true, "id": "outcome" }), _jsxs("g", { "transform": `translate(0 ${header})`, children: [_jsx(Panel, { "run": main, "id": "", "zh": zh, "w": pw, "h": ph, "small": dual, "uid": uid, "sortedBelow": focus === 'sorted' && !trying && !mark && !paired }), dual && other && _jsx(_Fragment, { children: [tall ? _jsx(Guide, { "x": 14, "y": ph + 7, "u": w - 14, "v": ph + 7, "color": faint }) : _jsx(Guide, { "x": pw, "y": 3, "u": pw, "v": ph, "color": faint }), _jsx("g", { "transform": `translate(${tall ? 0 : pw} ${tall ? ph + 12 : 0})`, children: _jsx(Panel, { "run": other, "id": "other-", "zh": zh, "w": pw, "h": ph, "small": true, "uid": uid }) })] })] }), mark && _jsx(Scale, { "w": w, "y": h - 35, "n": 7, "answer": main.a.count, "word": scale })] });
}
export function Heap({ p, t, zh, compact }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, v = inputs(p, 7);
    const { now: a, next, f, i } = heapFilm.at(p, t), steps = heapSteps(p), k = ramp(f);
    const max = !!p.maxHeap, removed = a.removed, initial = i === 0, up = removed === null;
    // 追踪的是输入编号。两个键相等时也能认出新来和补位的那一项。
    const focus = up ? 6 : steps.find(s => s.mark?.[0] === 'fill')!.heap[0]!;
    const path = steps.slice(0, i + 1).filter(s => (s.removed === null) === up).map(s => s.heap.indexOf(focus))
        .filter((j, n, all) => j >= 0 && all[n - 1] !== j);
    const here = a.heap.indexOf(focus), nextPos = next.heap.indexOf(focus);
    const exchange = !initial && a.heap.length === next.heap.length && nextPos >= 0 && nextPos !== here;
    const active = exchange ? [...path, nextPos] : path;
    // 文字、拖点和层序都读当前帧。每拍只让箭头指向去处，到下一拍再同步换位或补根。
    const progress = mix(.37, .63, k), leaving = up && next.removed !== null;
    const X = (j: number) => w / 2 + [0, -2, 2, -3, -1, 1, 3][j]! * w / 8;
    const Y = (j: number) => (compact ? 76 : 58) + (compact ? 79 : 56) * Math.floor(Math.log2(j + 1));
    const tip = exchange ? {
        x: mix(X(here), X(nextPos), progress), y: mix(Y(here), Y(nextPos), progress),
        angle: Math.atan2(Y(nextPos) - Y(here), X(nextPos) - X(here)) * 180 / Math.PI,
    } : null;
    const d = (w - 24) / 7, S = (j: number) => 12 + d * (j + .5), base = h - 46;
    const label = zh ? (max ? '大顶堆 · 父 ≥ 子' : '小顶堆 · 父 ≤ 子') : (max ? 'Max · parent ≥ child' : 'Min · parent ≤ child');
    const lhs = v[focus]!, rhs = v[a.heap[nextPos]!]!;
    const action = initial ? (zh ? '兄弟之间不必排序' : 'Siblings need no ordering') :
        exchange ? (zh ? (up ? '上浮' : '下沉') : (up ? 'Swim' : 'Sink')) + '  ' + lhs + (lhs < rhs ? ' < ' : ' > ') + rhs :
            up ? (zh ? '堆顶是 ' : 'Root is ') + v[a.heap[0]!] : (zh ? '下一次取 ' : 'Next out ') + v[a.heap[0]!];
    const status = initial ? (zh ? '待插入 ' : 'Next in ') + v[6] :
        up ? (zh ? '新项 ' : 'New key ') + lhs : (zh ? '已取出 ' : 'Removed ') + v[removed];
    const trail = initial ? (zh ? '第 2、3 格是兄弟' : 'Slots 2 and 3 are siblings') :
        (zh ? '位置  ' : 'Slot  ') + path.map(j => j + 1).join(' → ');
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .23, "y": 23, "width": w * .42, "text": label, "tone": navy, "strong": true }), _jsx(Label, { "x": w * .73, "y": 23, "width": w * .49, "text": action, "tone": blue, "strong": true, "id": "heap-action" }), seq(a.heap.length - 1).map(j => {
                const child = j + 1, par = Math.floor(j / 2), on = active.includes(par) && active.includes(child);
                return _jsx(Guide, { "key": j, "x": X(child), "y": Y(child), "u": X(par), "v": Y(par), "color": on ? blue : line, "dash": false, "width": on ? 4.6 : 2 });
            }), initial && _jsx("path", { "d": `M${X(1) + 29} ${Y(1)}H${X(2) - 29}`, "fill": "none", "stroke": teal, "strokeDasharray": "3 6", "strokeWidth": 2 }), leaving && _jsxs("g", { children: [_jsx(Pointer, { "x": X(0) - 27, "y": Y(0), "u": X(0) - mix(52, 76, k), "v": Y(0), "tone": warm }), _jsx(Label, { "x": X(0) - 121, "y": Y(0) + 5, "width": 80, "size": 16, "strong": true, "text": zh ? '待取出' : 'Next out', "tone": warm })] }), tip && _jsxs("g", { children: [_jsx(Pointer, { "x": X(here), "y": Y(here), "u": X(nextPos), "v": Y(nextPos), "tone": blue, "width": 3 }), _jsx("path", { "d": "M-7 6L3 0L-7 -6", "fill": "none", "stroke": blue, "strokeWidth": 3.4, "transform": `translate(${tip.x} ${tip.y}) rotate(${tip.angle})` })] }), a.heap.map((id, j) => _jsx(Tag, { "key": j, "x": X(j) + (j % 2 ? -1 : 1) * (compact ? 32 : 39), "y": Y(j) + 5, "size": 14, "color": active.includes(j) ? blue : muted, children: j + 1 })), seq(7).map(j => _jsxs("g", { "key": j, children: [_jsx("rect", { "x": S(j) - d * .45, "y": base - 18, "width": d * .9, "height": 36, "rx": 5, "stroke": line, "strokeDasharray": "4 5", "fill": "none" }), _jsx(Tag, { "x": S(j), "y": h - 9, "size": 16, "color": active.includes(j) ? blue : muted, children: j + 1 })] })), _jsx(Label, { "x": w * .23, "y": base - 39, "width": w * .43, "text": status, "tone": up ? teal : warm, "size": 17, "strong": true, "id": "heap-item" }), _jsx(Label, { "x": w * .73, "y": base - 39, "width": w * .51, "text": trail, "size": 17, "strong": true, "tone": blue, "id": "heap-path" }), [...a.heap].sort((x, y) => x - y).map(id => {
                const j = a.heap.indexOf(id), cx = X(j), cy = Y(j);
                const value = v[id]!, key = 'v' + (id + 1), sibling = initial && (j === 1 || j === 2);
                const tone = sibling ? teal : blue;
                const kind = focus === id ? 'gold' : sibling || active.includes(j) ? 'solid' : a.lit.includes(j) ? 'tint' : 'plain';
                const word = zh ? `第 ${j + 1} 格，键 ${value}` : `Slot ${j + 1}, key ${value}`;
                return _jsxs("g", { "key": id, children: [_jsx(Keycap, { "x": cx, "y": cy, "w": Math.min(compact ? 49 : 61, Math.max(40, String(value).length * 11)), "h": 40, "round": true, "value": value, "id": key, "word": word, "tone": tone, "kind": kind }), _jsx(Drag, { "cx": cx, "cy": cy, "r": 23, "control": key, "label": word, "fixed": true, "value": (_, y) => value + (cy - y) / 9, "at": "keep" }), _jsx(Keycap, { "x": S(j), "y": base, "w": d * .9, "h": 36, "value": value, "id": 'slot' + j, "word": word, "size": 19, "tone": tone, "kind": kind })] });
            })] });
}
