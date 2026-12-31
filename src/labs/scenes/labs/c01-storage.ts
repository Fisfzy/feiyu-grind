// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-storage.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { assignRegisters,optimFilm,program,written } from "../../../core/model/lecture/labs/compiler.js";
import { collect,garbageFilm,links } from "../../../core/model/lecture/labs/compiler-gc.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap,line,navy,Pointer,tint } from "./c01-ink.js";
import { blue,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm } from "./paper.js";
import { space } from "./plot-paper.js";
import { Label,mix,Options,ramp,Tap } from "./step-paper.js";
export function Optimize({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { now: a, f } = optimFilm.at(p, t), g = program(p), slot = p.slots!;
    const active = a.a, steps = assignRegisters(p), index = a.i - 4;
    const count = a.list.length, stores = active?.stores ?? 0, loads = active?.loads ?? 0;
    const traffic = zh ? '额外暂存 ' + stores + ' 次   ·   读回 ' + loads + ' 次' : 'Spill stores ' + stores + '   ·   Loads ' + loads;
    const source = (q: Parameters<typeof written>[0]) => written(q).replace(/([+×]) -(\d+)/g, '$1 (−$2)');
    function changes() {
        const Y = (j: number) => h * (.253 + j * .116);
        const passes = zh ? ['只交出 r', '折叠并代入常量', '从 r 找依赖', '删掉未用指令'] :
            ['Observe r', 'Fold and substitute', 'Trace from r', 'Drop unused lines'];
        const arrows = a.i === 1 ? ['u'] : a.i === 2 ? ['u', p.observe ? 'd' : 'v'] : [];
        const start = Y(a.i === 1 ? 0 : 4);
        return _jsxs("g", { children: [_jsx(Label, { "x": w * .22, "y": h * .145, "width": w * .40, "text": zh ? '原程序' : 'Original', "tone": muted, "strong": true, "size": 17 }), _jsx(Label, { "x": w * .728, "y": h * .145, "width": w * .451, "text": passes[a.i]!, "tone": blue, "strong": true, "size": 17 }), g.raw.map((raw, j) => {
                    const k = a.list.findIndex(q => q.key === raw.key), q = a.list[k], y = Y(j);
                    const dead = a.i >= 2 && !g.live.has(raw.key);
                    const change = a.i === 1 && q && written(raw) !== written(q);
                    const tone = dead ? warm : change ? blue : raw.key === 'r' || a.i === 2 ? teal : muted;
                    const name = source(raw);
                    return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": w * .217, "y": y + 6, "width": w * .405, "text": name, "size": 17, "tone": dead ? muted : ink, "id": 'raw' + raw.key }), dead && _jsx(Guide, { "x": w * .056, "u": w * .378, "y": y, "v": y, "color": warm, "dash": false, "width": 2 }), q ? _jsxs("g", { children: [_jsx(Pointer, { "x": w * .427, "y": y, "u": w * .519, "v": Y(k), "tone": dead ? warm : change ? blue : line, "width": 2, "dash": dead }), change && _jsx("rect", { "x": w * .535, "y": Y(k) - 15, "width": w * .384, "height": 30, "rx": 5, "fill": tint(blue, 12) }), _jsx(Label, { "x": w * .727, "y": Y(k) + 6, "width": w * .4, "text": source(q), "tone": tone, "size": 17, "strong": !dead && tone !== muted, "id": 'line' + raw.key }), dead && _jsx(Guide, { "x": w * .576, "u": w * .884, "y": y, "v": y, "color": warm, "dash": false, "width": 2 })] }) : _jsx(Tag, { "x": w * .443, "y": y + 6, "color": warm, "size": 20, children: "\u00D7" })] });
                }), arrows.map((to, j) => {
                    const x = w - 10 - j * 10, y = Y(a.list.findIndex(q => q.key === to)), color = a.i === 1 ? blue : teal;
                    return _jsxs("g", { "key": to, ...spot('use' + to, a.i === 1 ? 'k → u' : 'r → ' + to), children: [_jsx("path", { "d": `M${w * .91} ${start + 5 * j}H${x}V${y}`, "fill": "none", "stroke": color, "strokeWidth": 2.2 }), _jsx(Pointer, { "x": x, "y": y, "u": w * .918, "v": y, "tone": color, "head": 6, "width": 2.2 })] });
                })] });
    }
    function registers() {
        if (!active)
            return null;
        const inst = a.list[index]!, prev = steps[index - 1], row = (z: typeof prev) => [...seq(slot).map(k => z?.reg[k] ?? ''), z?.slot ?? ''];
        const before = row(prev), now = row(active), target = now.indexOf(inst.key);
        const left = compact ? 81 : 119, dx = (w - left - 8) / (slot + 1), X = (j: number) => left + (j + .5) * dx;
        const y0 = h * .398, y1 = h * .626, dy = compact ? 39 : 34;
        // 让原模型执行到这一行，读取该行的结果作为格内的数值。
        const values = new Map(a.list.map((q, j) => [q.key, g.run([...a.list.slice(0, j), { ...q, key: 'r' }])]));
        const operand = (k: string | number) => {
            const n = typeof k === 'number' ? k : (values.get(k) ?? p[k]!);
            return n < 0 ? '(−' + Math.abs(n) + ')' : String(n);
        };
        const operation = inst.key + ' ← ' + operand(inst.left) + ' ' + inst.op + ' ' + operand(inst.right);
        const label = (s: string) => s ? s + ' = ' + values.get(s) : '—';
        const spill = stores > (prev?.stores ?? 0), load = loads > (prev?.loads ?? 0);
        const action = spill ? (zh ? '先暂存 ' : 'Spill ') + active.slot : load ? (zh ? '读回 ' : 'Load ') + prev?.slot :
            (zh ? '写入 ' : 'Write ') + inst.key + ' → R' + target;
        const cell = (key: string, j: number, y: number, prior: boolean) => {
            const temp = j === slot, current = key === inst.key, tone = temp ? warm : current ? blue : teal;
            const txt = label(key), id = (prior ? 'was' : 'now') + j;
            const name = (temp ? (zh ? '内存' : 'Spill') : 'R' + j) + ' · ' + txt;
            return _jsx(Keycap, { "key": j, "x": X(j), "y": y, "w": dx - 9, "h": dy, "size": 17, "id": id, "word": name, "kind": !key ? 'ghost' : prior ? 'tint' : temp ? 'gold' : 'solid', "tone": tone, "value": key === 'r' || txt.length * 10 > dx - 9 ? key : txt });
        };
        return _jsxs("g", { children: [_jsx(Label, { "x": w * .34, "y": h * .166, "width": w * .65, "text": operation, "size": 18, "strong": true, "tone": navy, "id": "instruction" }), _jsx(Label, { "x": w * .837, "y": h * .166, "width": w * .31, "text": action, "size": 17, "strong": true, "tone": load || spill ? warm : blue, "id": "transfer" }), seq(slot + 1).map(k => _jsx(Label, { "key": k, "x": X(k), "y": h * .275, "width": dx - 5, "text": k === slot ? zh ? '暂存槽' : compact && slot === 3 ? 'Spill' : 'Spill slot' : 'R' + k, "size": 16, "strong": true, "tone": k === slot ? warm : navy })), [y0, y1].map((y, k) => _jsx(Label, { "key": k, "x": left * .51, "y": y + 6, "width": left - 5, "text": k ? zh ? '现在' : 'Now' : zh ? '上一步' : 'Before', "tone": k ? blue : muted, "size": 16, "strong": true })), before.map((key, k) => {
                    if (!key)
                        return null;
                    const pos = now.indexOf(key), n = pos >= 0 ? pos : target;
                    const x = X(k), u = X(n), y = y0 + dy * .5 + 2, v = y1 - dy * .5 - 3;
                    const color = k === slot || n === slot ? warm : k === n && pos >= 0 ? teal : blue;
                    return _jsxs("g", { "key": k, ...spot('move' + key, key + ' → ' + (n === slot ? zh ? '内存' : 'Spill' : 'R' + n), 'line'), children: [_jsx(Pointer, { "x": x, "y": y, "u": u, "v": v, "tone": color, "head": 7, "width": 2.6, "dash": pos === k }), !!f && pos !== k && _jsx("circle", { "cx": mix(x, u, ramp(f)), "cy": mix(y, v, ramp(f)), "r": 4, "fill": color })] });
                }), before.map((v, k) => cell(v, k, y0, true)), now.map((v, k) => cell(v, k, y1, false)), a.list.map((q, j) => {
                    const dx = (w - 8) / a.list.length, x = 4 + dx * (j + .5);
                    const txt = source(q);
                    return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": h * .766, "width": dx - 4, "size": 16, "text": txt, "tone": j === index ? blue : muted, "strong": j === index, "id": 'line' + q.key }), _jsx(Tap, { "x": x, "y": h * .766 - 5, "w": dx, "h": 27, "label": txt, "control": "time", "value": 4 + j })] });
                })] });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .193, "y": 21, "width": w * .38, "text": 'a = ' + p.a + ',  b = ' + p.b, "tone": navy, "size": 16, "id": "inputs" }), _jsx(Label, { "x": w * .51, "y": 21, "width": w * .24, "text": count + (zh ? ' 条指令' : ' lines'), "tone": muted, "size": 16, "id": "count" }), _jsx(Label, { "x": w * .814, "y": 21, "width": w * .354, "text": 'r = ' + g.result, "strong": true, "tone": teal, "size": 18, "id": "result" }), active ? registers() : changes(), _jsx(Label, { "x": w / 2, "y": h - 46, "width": w - 12, "text": traffic, "tone": stores ? warm : teal, "strong": true, "size": 17, "id": "traffic" }), [1, 2, 3].map(j => {
                const x = w * .168 * (j - .5), label = j + (zh ? ' 个寄存器' : j === 1 ? ' register' : ' registers');
                return _jsxs("g", { "key": j, children: [_jsxs(Tag, { "x": x, "y": h - 16, "color": slot === j ? blue : muted, "strong": slot === j, "size": 17, children: [j, "R"] }), slot === j && _jsx(Guide, { "x": x - 14, "y": h - 8, "u": x + 14, "v": h - 8, "color": blue, "width": 2.5, "dash": false }), _jsx(Tap, { "x": x, "y": h - 21, "w": w * .16, "h": 35, "control": "slots", "value": j, "label": label, "at": "keep" })] });
            }), _jsx(Options, { "x": w * .56, "y": h - 16, "w": w * .42, "items": ['u × v', 'u × d'], "control": "observe", "selected": p.observe!, "at": "keep" })] });
}
/** 可达性取自同一组根、边下的标记过程。只沿已标出的前驱回看证据。 */
export function Garbage({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { i, end, now: a } = garbageFilm.at(p, t);
    const rc = !!p.rc, done = i === end, letters = 'ABCD', name = (j: number) => letters[j]!;
    const left = compact ? 81 : 98, dx = (w - left - 5) / 4, X = (j: number) => left + dx * (j + .5);
    const y = compact ? 146 : 128, root = compact ? 57 : 48, lower = compact ? 248 : 202, tests = lower + (compact ? 39 : 34);
    const all = seq(4), on = (e: number) => !!(p.edges! & (1 << e));
    const reach = rc ? collect({ ...p, rc: 0 }).at(-1)!.marked : a.marked;
    const lost = a.live.filter(j => !reach.includes(j)), active = links.filter((_, e) => on(e));
    const trace = new Map<number, number[]>();
    for (const v of reach) {
        const u = reach.find(k => trace.has(k) && active.some(([from, to]) => from === k && to === v));
        trace.set(v, a.roots.includes(v) || u === undefined ? [v] : [...trace.get(u)!, v]);
    }
    const example = !rc && a.marked.includes(a.current) ? a.current : reach.at(-1);
    const path = example === undefined ? [] : trace.get(example)!;
    const gone = a.current >= 0 && a.dead.includes(a.current);
    const caption = () => {
        if (gone)
            return (zh ? '清掉 ' : 'Freed ') + name(a.current) + (rc ? ' · ' + (zh ? '入边为 0' : '0 in') : ' · ' + (zh ? '未标记' : 'unmarked'));
        if (done && lost.length)
            return (zh ? '根到不了 ' : 'Unreachable ') + lost.map(name).join(' ');
        if (!rc && i === 0)
            return zh ? '从根开始标记' : 'Start at the roots';
        if (!path.length)
            return zh ? '根到不了任何对象' : 'No reachable objects';
        return (zh ? '根' : 'Root') + ' → ' + path.map(name).join(' → ');
    };
    function link(from: number, to: number, k: number) {
        if (!on(k) || a.dead.includes(from))
            return null;
        const x = X(from), u = X(to), short = Math.abs(from - to) === 1, d = Math.sign(u - x);
        const focus = path.some((v, j) => v === from && path[j + 1] === to);
        const inaccessible = done && rc && lost.includes(from);
        const color = focus ? teal : inaccessible ? warm : muted;
        const width = focus || inaccessible ? 2.9 : 2;
        const label = name(from) + ' → ' + name(to);
        const z = y + (from > to ? 9 : to === 2 ? -9 : 0);
        const level = y + (k === 4 ? 52 : k === 5 ? -43 : 33), sign = k === 5 ? -1 : 1;
        const delta = k === 4 ? 9 : -9, start = x + delta, stop = u + delta;
        const walk = `M${start} ${y + sign * 19}V${level}H${stop}`;
        return _jsx("g", { "key": k, ...spot('edge' + k, label, 'line'), children: short ? _jsx(Pointer, { "x": x + d * 22, "y": z, "u": u - d * 22, "v": z, "tone": color, "width": width, "head": 7 }) : _jsxs("g", { children: [_jsx("path", { "d": walk, "fill": "none", "stroke": paper, "strokeWidth": width + 4 }), _jsx("path", { "d": walk, "fill": "none", "stroke": color, "strokeWidth": width, "strokeLinejoin": "round" }), _jsx(Pointer, { "x": stop, "y": level, "u": stop, "v": y + sign * 21, "tone": color, "head": 6, "width": width })] }) });
    }
    const testsLabel = rc ? (zh ? '根可达' : 'Reachable') : (zh ? '已标记' : 'Marked');
    const flip = (on(2) ? zh ? '断开 ' : 'Break ' : zh ? '接上 ' : 'Add ') + 'C → B';
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .257, "y": 20, "width": w * .49, "text": a.title[zh ? 0 : 1], "tone": blue, "strong": true, "size": 17, "id": "stage" }), _jsx(Label, { "x": w * .764, "y": 20, "width": w * .45, "text": (zh ? '还剩 ' : 'Remaining ') + a.live.length, "tone": navy, "strong": true, "size": 17, "id": "remaining" }), _jsx(Label, { "x": left * .51, "y": root + 6, "width": left - 5, "text": zh ? '根' : 'Roots', "size": 16, "tone": blue }), _jsx(Label, { "x": left * .51, "y": y + 6, "width": left - 5, "text": zh ? '对象' : 'Object', "size": 16, "tone": muted }), _jsx(Label, { "x": left * .51, "y": lower + 6, "width": left - 5, "text": zh ? '入边数' : 'Count', "size": 16, "tone": navy }), _jsx(Label, { "x": left * .51, "y": tests + 6, "width": left - 5, "text": testsLabel, "size": 16, "tone": teal }), a.roots.map(j => _jsx(Pointer, { "key": j, "x": X(j), "y": root + 15, "u": X(j), "v": y - 23, "tone": blue, "head": 7 })), links.map(([u, v], k) => link(u, v, k)), all.map(j => {
                const x = X(j), on = a.roots.includes(j), dead = a.dead.includes(j), mark = reach.includes(j);
                const title = (zh ? '根' : 'Root') + ' → ' + name(j), v = a.counts[j]!;
                const unreachable = rc && !mark && !dead && done;
                const label = dead ? zh ? '已清除' : 'freed' : unreachable ? zh ? '不可达，尚存' : 'retained but unreachable' :
                    mark ? testsLabel : zh ? '未标记' : 'unmarked';
                const checked = rc || done || a.dead.length > 0 || a.mark?.[0] === 'marked';
                const key = dead ? '×' : mark ? zh ? '是' : 'Yes' : checked ? zh ? '否' : 'No' : '…';
                return _jsxs("g", { "key": j, children: [_jsx(Keycap, { "x": x, "y": root, "w": Math.min(79, dx - 14), "h": 28, "value": (on ? '✓ ' : '+ ') + name(j), "id": 'root' + j, "size": 16, "tone": blue, "kind": on ? 'solid' : 'ghost', "word": title + (on ? zh ? ' 已接上' : ' on' : zh ? ' 未接' : ' off') }), _jsx(Tap, { "x": x, "y": root, "w": dx - 5, "h": 36, "control": "roots", "value": p.roots! ^ 1 << j, "label": title }), _jsx(Keycap, { "x": x, "y": y, "w": 44, "h": 42, "round": true, "value": name(j), "id": 'obj' + j, "word": name(j) + ' · ' + label, "kind": dead ? 'ghost' : a.current === j ? 'gold' : mark ? 'solid' : unreachable ? 'tint' : 'plain', "tone": mark ? teal : unreachable ? warm : navy }), dead && _jsx(Guide, { "x": x - 16, "y": y + 16, "u": x + 16, "v": y - 16, "color": warm, "width": 2.4, "dash": false }), _jsx(Keycap, { "x": x, "y": lower, "w": 49, "h": 26, "value": dead ? '×' : v, "id": 'count' + j, "size": 17, "word": name(j) + ' · ' + (dead ? label : (zh ? '入边数 ' : 'Count ') + v), "tone": unreachable || !v ? warm : navy, "kind": dead ? 'ghost' : unreachable ? 'gold' : v ? 'plain' : 'tint' }), _jsx(Tag, { "x": x, "y": tests + 6, "size": 16, "strong": true, "color": dead ? muted : mark ? teal : unreachable ? warm : muted, "id": 'reach' + j, "word": name(j) + ' · ' + label, children: key })] });
            }), _jsx(Label, { "x": w * .313, "y": h - 50, "width": w * .61, "size": 16, "text": caption(), "tone": gone || done && lost.length ? warm : teal, "strong": true, "id": "why" }), _jsx(Label, { "x": w * .817, "y": h - 50, "width": w * .34, "text": flip, "size": 16, "tone": blue, "strong": true, "id": "flip" }), _jsx(Guide, { "x": w * .686, "y": h - 43, "u": w * .948, "v": h - 43, "color": blue, "width": 1.4 }), _jsx(Tap, { "x": w * .817, "y": h - 55, "w": w * .35, "h": 32, "control": "edges", "value": p.edges! ^ 4, "label": flip }), _jsx(Options, { "x": 4, "y": h - 15, "w": w - 8, "control": "rc", "selected": p.rc!, "items": zh ? ['标记清除', '引用计数'] : ['Mark & sweep', 'Reference count'] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */