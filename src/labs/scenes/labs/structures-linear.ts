// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/structures-linear.tsx.
import { inputs } from "../../../core/model/lecture/labs/step-film.js";
import { hashFilm, hashSteps, home, laneFilm } from "../../../core/model/lecture/labs/structures-linear.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap, line, navy, Pointer, Swash, tint } from "./c01-ink.js";
import { blue, faint, Guide, ink, MathLine, muted, PlaceOnAxis, type SceneProps,seq, spot, Tag, teal, useMark, waitingForMark, warm } from "./paper.js";
import { Label, mix, ramp,Tap } from "./step-paper.js";
export { Growing } from "./c01-growing.js";
export function Probes({ p, t, compact, zh, paired }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const { now: a, i, f, next, end } = hashFilm.at(p, t);
    const resize = a.stage === 'resize', lookup = a.stage === 'get', finish = i === end;
    const start = home(a.key, a.cap), last = a.trail.at(-1);
    const origin = resize ? hashSteps(p).find(s => s.stage === 'resize' && s.cap === a.cap) : undefined;
    const old = origin?.old ?? new Map<number, number>();
    const oldSlot = [...old.keys()].find(x => old.get(x) === a.key);
    const verb = zh ? (lookup ? '查找' : resize ? last === undefined ? '准备放入' : '重新放' : '放入') :
        lookup ? 'Find' : resize ? last === undefined ? 'Pending' : 'Rehash' : 'Insert';
    const name = verb + ' ' + a.key;
    const slots = (zh ? '表长 ' : 'Slots ') + (resize ? a.prior + ' → ' : '') + a.cap;
    const rule = String(a.key) + '\\bmod ' + a.cap + '=' + start;
    const digits = String(a.key).length + String(a.cap).length + String(start).length;
    const list = (n: number, cells: Map<number, number>, isOld = false) => n > (isOld ? 8 : 16) ?
        [...new Set([...cells.keys(), ...(!isOld ? [start, ...a.trail] : [])])].sort((l, r) => l - r) : seq(n);
    const cur = list(a.cap, a.cells), past = list(a.prior, old, true);
    const point = (slot: number, prev = false) => {
        const indices = prev ? past : cur, j = indices.indexOf(slot), dx = (w - 24) / Math.max(1, Math.min(8, indices.length));
        const y0 = prev ? (compact ? 73 : 65) : resize ? (compact ? 174 : 144) : lookup && cur.length > 8 ? (compact ? 85 : 73) : (compact ? 104 : 90);
        return { x: 12 + (j % 8 + .5) * dx, y: y0 + Math.floor(j / 8) * (compact ? 83 : 70), d: dx };
    };
    const grid = (prev: boolean) => (prev ? past : cur).map(slot => {
        const { x, y, d } = point(slot, prev), num = (prev ? old : a.cells).get(slot);
        const gap = num === undefined, done = prev && !a.old.has(slot);
        const active = prev ? slot === oldSlot : slot === last, checked = !prev && a.trail.includes(slot);
        const collision = checked && !gap && num !== a.key;
        const tone = prev ? teal : collision ? warm : blue;
        const kind = active && !prev && a.hit ? 'gold' : active && !gap ? 'solid' : checked || prev && done ? 'tint' : gap ? 'ghost' : 'plain';
        const word = (prev ? (zh ? '旧表 ' : 'Old ') : '') + (zh ? '第 ' + slot + ' 格' : 'Slot ' + slot) + ' · ' + (num ?? '∅');
        const index = Math.min(65, d - 5);
        return _jsxs("g", { "key": slot, "opacity": done && !active ? .48 : 1, children: [_jsx(Label, { "x": x, "y": y - 24, "width": d - 3, "size": 16, "text": String(slot), "tone": active || checked ? tone : muted, "strong": active }), _jsx(Keycap, { "x": x, "y": y, "w": index, "h": 34, "size": 19, "kind": kind, "tone": tone, "id": (prev ? 'old' : 'cell') + slot, "word": word, "value": num ?? (active || slot === start ? '∅' : '·') }), collision && _jsx("path", { "d": `M${x + index * .29} ${y - 11}l8 -8m-8 0l8 8`, "stroke": warm, "strokeWidth": 2.5 }), !prev && num !== undefined && _jsx(Tap, { "x": x, "y": y, "w": Math.min(d - 1, 64), "label": (zh ? '查找 ' : 'Find ') + num, "control": "key", "value": num })] });
    });
    const arrows = a.trail.slice(1).map((slot, k) => {
        const prev = a.trail[k]!, u = point(prev), v = point(slot);
        if (u.y === v.y && v.x > u.x)
            return _jsx(Pointer, { "key": slot, "x": u.x + 5, "y": u.y + 20, "u": v.x - 5, "v": v.y + 20, "cy": v.y + (compact ? 52 : 42), "head": 6, "width": 2.3 });
        return _jsxs("g", { "key": slot, children: [_jsx(Pointer, { "x": u.x - 8, "y": u.y + 26, "u": u.x + 13, "v": u.y + 26, "head": 6 }), _jsx(Pointer, { "x": v.x - 13, "y": v.y + 26, "u": v.x + 8, "v": v.y + 26, "head": 6 })] });
    });
    const alt = lookup && !paired ? hashSteps({ ...p, limit: 1 - p.limit! }).filter(s => s.stage === 'get') : undefined;
    const second = alt?.[Math.min(alt.length - 1, finish ? alt.length - 1 : a.probes)];
    function route(s: typeof a, limit: number, y: number, other: boolean) {
        const title = (zh ? '扩容门槛 ' : 'Load limit ') + (limit ? '75%' : '50%');
        const used = (zh ? '已用 ' : 'Used ') + s.cells.size + '/' + s.cap;
        const prefix = other ? 'other-' : '', empty = s.trail.length > 0 && !s.cells.has(s.trail.at(-1)!);
        const result = zh ? '查 ' + s.probes + ' 格' + (s.hit ? s.probes === 1 ? '即找到' : '才找到' : empty ? '未找到' : '') :
            s.probes + (s.probes === 1 ? ' probe' : ' probes') + (s.hit ? ' · hit' : empty ? ' · miss' : '');
        const tone = s.hit ? teal : empty ? warm : other ? muted : blue;
        const wrap = s.trail.slice(1).includes(0), tail = wrap ? (zh ? '绕回表头' : 'Wrap to 0') : '';
        const room = w - (wrap ? 110 : 28), pathY = y + (compact ? 26 : 23);
        const trail = s.trail.join(compact && s.trail.join('').length > 12 ? '→' : ' → ') || '—';
        return _jsxs("g", { children: [_jsx(Label, { "x": w * .174, "y": y, "text": title, "tone": other ? muted : navy, "width": w * .32, "size": 16, "strong": true, "id": prefix + 'limit' }), _jsx(Label, { "x": w * .484, "y": y, "text": used, "tone": navy, "width": w * .284, "size": 16, "id": prefix + 'used' }), _jsx(Label, { "x": w * .81, "y": y, "text": result, "width": w * .35, "size": 17, "tone": tone, "strong": true, "id": prefix + 'probes' }), _jsx(Label, { "x": 14 + room / 2, "y": pathY, "text": trail, "width": room, "size": 19, "strong": true, "tone": tone, "id": prefix + 'probe-path' }), wrap && _jsx(Label, { "x": w - 51, "y": pathY, "text": tail, "width": 88, "size": 16, "tone": navy, "id": prefix + 'wrap' })] });
    }
    const prev = oldSlot !== undefined ? point(oldSlot, true) : null;
    const dest = last === undefined ? null : point(last);
    const kick = resize && next.stage === 'resize' && next.moved > a.moved;
    const from = kick ? [...a.old.keys()].find(j => a.old.get(j) === next.key) : undefined;
    const to = kick ? next.trail.at(-1) : undefined;
    const motion = from !== undefined && to !== undefined ? [point(from, true), point(to)] as const : null;
    const status = last === undefined ? (resize ? (zh ? '旧键要重新取余' : 'Rehash every key') : zh ? '空表，先放第一项' : 'Empty table · insert the first key') :
        a.cells.get(last) !== a.key ? (zh ? '已占用，向后查一格' : 'Occupied · try the next slot') :
            (resize ? zh ? '旧格 ' + oldSlot + ' → 新格 ' + last : 'Old ' + oldSlot + ' → new ' + last : zh ? '落在第 ' + last + ' 格' : 'Stored in slot ' + last);
    const reason = last === undefined ? (zh ? '先看第 ' + start + ' 格' : 'Start at slot ' + start) :
        a.hit ? (zh ? '第 ' + last + ' 格是 ' + a.key : 'Slot ' + last + ' holds ' + a.key) :
            !a.cells.has(last) ? (zh ? '第 ' + last + ' 格为空，停止查找' : 'Slot ' + last + ' is empty · stop') :
                (zh ? '第 ' + last + ' 格是 ' + a.cells.get(last) + '，接着看第 ' + ((last + 1) % a.cap) + ' 格' :
                    'Slot ' + last + ' holds ' + a.cells.get(last) + ' · try ' + ((last + 1) % a.cap));
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .16, "y": 23, "width": w * .29, "size": 19, "text": name, "tone": navy, "strong": true }), resize && last === undefined ? _jsx(Label, { "x": w * .51, "y": 23, "width": w * .39, "size": 17, "text": (zh ? '再放一项就超过 ' : 'Exceeds ') + (p.limit ? '75%' : '50%'), "tone": blue, "strong": true }) : _jsx(MathLine, { "x": w * .51, "y": 17, "w": w * .40, "h": 32, "math": rule, "size": Math.min(17, w * .39 / (5.3 + digits * .65)) }), _jsx(Label, { "x": w * .86, "y": 23, "width": w * .25, "size": 17, "text": slots, "tone": teal, "strong": true, "id": "size" }), !resize && !lookup && _jsx(Label, { "x": w / 2, "y": compact ? 54 : 46, "width": w - 12, "size": 17, "tone": muted, "text": (zh ? '输入  ' : 'Inputs  ') + inputs(p, 5).join('   ') }), prev && dest && _jsx(Pointer, { "x": prev.x, "y": prev.y + 19, "u": dest.x, "v": dest.y - 37, "tone": teal, "dash": true }), resize && grid(true), grid(false), arrows, motion && f > 0 && _jsx("circle", { "cx": mix(motion[0].x, motion[1].x, ramp(f)), "cy": mix(motion[0].y, motion[1].y, ramp(f)), "r": 6, "fill": teal }), lookup ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h - (second ? (compact ? 159 : 121) : 97), "text": reason, "width": w - 26, "size": 18, "strong": true, "tone": navy, "id": "probe-rule" }), second && _jsx(Guide, { "x": 16, "y": h - (compact ? 144 : 110), "u": w - 16, "v": h - (compact ? 144 : 110), "color": faint }), _jsx(Guide, { "x": 16, "y": h - (compact ? 75 : 60), "u": w - 16, "v": h - (compact ? 75 : 60), "color": faint }), route(a, p.limit!, second ? h - (compact ? 118 : 90) : h - (compact ? 49 : 39), false), second && route(second, 1 - p.limit!, h - (compact ? 49 : 39), true)] }) : _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h - 35, "width": w - 30, "text": status, "tone": navy, "strong": true, "id": "probe-path" }), _jsx(Label, { "x": w / 2, "y": h - 10, "width": w - 30, "size": 16, "text": resize ?
                            (zh ? '上排是旧表，淡色已搬走' : 'Old table above · faded keys moved') :
                            (zh ? '有冲突，向右走，到头绕回第 0 格' : 'On collision move right and wrap to slot 0'), "tone": muted })] }), a.cap > 16 && _jsx(Label, { "x": w / 2, "y": lookup ? (compact ? 183 : 151) : h - 99, "width": w - 24, "size": 16, "text": zh ? '仅列有关格号' : 'Only relevant slots shown', "tone": muted })] });
}
export function Lanes({ p, t, compact, zh }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, mark = useMark(), hidden = waitingForMark(mark);
    const { now: a, next, f } = laneFilm.at(p, hidden ? 0 : t), v = inputs(p, 5), k = ramp(f);
    const dx = (w - 38) / 5, X = (i: number) => 19 + (i + .5) * dx;
    const top = compact ? 138 : 117, dy = compact ? 53 : 39, bottom = top + dy * 4, dh = compact ? 39 : 32;
    const guess = mark?.value, ticket = compact ? 78 : 105;
    // 取出时先让编号牌离开原列。腾出空间后，队尾才向队头补位。
    const turn = .44, across = ramp(Math.min(1, f / turn)), slide = ramp(Math.max(0, (f - turn) / (1 - turn)));
    const entering = next.used > a.used && f > 0;
    function lane(stack: boolean) {
        const start = stack ? 0 : w / 2, inX = start + w * .135, outX = start + w * .37;
        const tone = stack ? blue : teal, out = stack ? a.popped : a.served;
        const name = zh ? (stack ? '栈' : '队列') : (stack ? 'Stack' : 'Queue');
        const source = stack ? a.stack : a.queue, edge = stack ? bottom - (source.length - 1) * dy : bottom;
        const title = zh ? name + (stack ? ' · 栈顶取' : ' · 队头取') : stack ? 'Stack top' : 'Queue front';
        const position = (id: number, n: typeof a) => {
            const j = (stack ? n.popped : n.served).indexOf(id), slot = (stack ? n.stack : n.queue).indexOf(id);
            return j >= 0 ? { x: outX, y: top + dy * j } : { x: inX, y: slot >= 0 ? bottom - slot * dy : top };
        };
        const leaving = next.kind === 'out' && next.used === a.used && out.length < 5;
        const previous = a.kind === 'out' && f === 0;
        const live = previous || leaving;
        const alignX = inX + ticket / 2 + 5;
        const from = stack ? (previous ? bottom - source.length * dy : Math.min(bottom, edge)) : bottom;
        const to = top + dy * (out.length - Number(previous));
        const text = zh ? '取出 ↓' : 'Out ↓';
        return _jsxs("g", { children: [_jsx(Label, { "x": inX, "y": top - dh / 2 - 16, "width": w * .245, "text": title, "tone": tone, "strong": true, "size": 18 }), _jsx(Label, { "x": outX, "y": top - dh / 2 - 16, "width": w * .18, "text": text, "tone": muted, "size": 17 }), _jsx("path", { "d": `M${inX - ticket / 2 - 4} ${top - dh * .57}V${bottom + dh * .63}${stack ? 'h' + (ticket + 8) : ''}M${inX + ticket / 2 + 4} ${bottom + dh * .63}V${top - dh * .57}`, "stroke": line, "strokeWidth": 2.1, "fill": "none" }), seq(5).map(i => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": inX - ticket * .4, "y": top + dy * i, "u": inX + ticket * .4, "v": top + dy * i, "color": faint }), _jsx("circle", { "cx": outX, "cy": top + dy * i, "r": 2.7, "fill": line })] })), live && (from === to ? _jsx(Pointer, { "x": alignX, "y": from, "u": outX - ticket / 2 - 1, "v": to, "tone": tone, "head": compact ? 5.5 : 8 }) : _jsxs("g", { children: [_jsx("path", { "d": `M${alignX} ${from}H${outX}`, "fill": "none", "stroke": tone, "strokeWidth": 2.4 }), _jsx(Pointer, { "x": outX, "y": from, "u": outX, "v": to + dh / 2 + 2, "tone": tone, "head": 7 })] })), seq(next.used).map(id => {
                    const arriving = id >= a.used;
                    if (arriving && !entering)
                        return null;
                    const u = position(id, a), b = position(id, next), moving = u.x !== b.x;
                    const x = mix(u.x, b.x, u.y === b.y ? k : across), y = mix(u.y, b.y, arriving ? k : slide);
                    const released = out.includes(id), hot = previous && out.at(-1) === id;
                    const first = released && id === out[0];
                    const key = stack ? 'stack' : 'queue', desc = name + ' · #' + (id + 1) + ' · ' + v[id];
                    return _jsxs("g", { "key": id, "transform": `translate(${x} ${y})`, "opacity": arriving ? ramp(Math.min(1, 3 * f)) : 1, ...spot(key + id, desc), "pointerEvents": "none", children: [_jsx("rect", { "x": -ticket / 2, "y": -dh / 2, "width": ticket, "height": dh, "rx": 6, "stroke": released || moving || arriving ? tone : line, "fill": hot ? tone : released ? tint(tone, 10) : 'var(--lab-paper)', "strokeWidth": hot || first ? 2.4 : 1.3 }), _jsxs(Tag, { "x": -ticket * .31, "y": 5, "size": 14, "color": hot ? 'var(--lab-paper)' : muted, children: ["#", id + 1] }), _jsx(Label, { "x": ticket * .15, "y": 6, "width": ticket * .62, "size": 19, "text": String(v[id]), "tone": hot ? 'var(--lab-paper)' : ink, "strong": true }), first && _jsx("path", { "d": `M${-ticket / 2} ${-dh / 2 + 10}v-9h10z`, "fill": "var(--lab-ochre)" })] });
                })] });
    }
    return _jsxs("g", { children: [seq(5).map(i => _jsxs("g", { "key": i, children: [!hidden && i + 1 === p.after && _jsx(Swash, { "x": X(i), "y": 13, "w": 35 }), _jsxs(Tag, { "x": X(i), "y": 19, "size": 16, "color": muted, children: ["#", i + 1] }), _jsx(Keycap, { "x": X(i), "y": 42, "w": Math.min(72, dx - 10), "h": 31, "size": 18, "value": v[i]!, "id": 'input' + i, "word": `#${i + 1} · ${v[i]}`, "kind": !hidden && i === a.popped[0] ? 'gold' : !hidden && entering && i === a.used ? 'solid' : i < a.used ? 'tint' : 'plain' }), _jsx(Tap, { "x": X(i), "y": 35, "w": dx - 3, "h": 60, "control": "after", "value": i + 1, "label": zh ? `放 ${i + 1} 项后取` : `Take one after ${i + 1} inputs` })] })), hidden ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h * .39, "text": zh ? '按编号依次放入' : 'Insert in ID order', "width": w - 35, "size": 22, "tone": navy, "strong": true }), _jsx(Label, { "x": w / 2, "y": h * .56, "text": zh ? '先从栈里取，选几号？' : 'Which ID leaves the stack first?', "width": w - 30, "tone": blue, "size": 22, "strong": true }), _jsx(Label, { "x": w / 2, "y": h * .73, "text": zh ? '点上排的编号预测' : 'Mark an ID in the top row', "width": w - 30, "tone": muted })] }) : _jsx(_Fragment, { children: [_jsx(Guide, { "x": w / 2, "y": 79, "u": w / 2, "v": h - 13, "color": faint }), lane(true), lane(false)] }), guess !== undefined && _jsx("rect", { "data-mark": "", "x": X(guess - 1) - dx / 2 + 2, "y": 2, "width": dx - 4, "height": 64, "fill": "none", "stroke": warm, "strokeDasharray": "6 5", "rx": 8, "strokeWidth": 2.5, ...spot('guess', mark!.describe(guess)) }), mark?.phase === 'done' && a.popped.length > 0 && _jsx("circle", { "data-answer": "", "cx": X(a.popped[0]!), "cy": 63, "r": 5, "fill": blue }), _jsx(PlaceOnAxis, { "x": 19, "y": 0, "width": w - 38, "height": 70, "zero": X(-1), "unit": dx })] });
}
