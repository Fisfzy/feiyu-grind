// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-languages.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { dfaFilm,parseWord,stackFilm,stateList,traceDfa } from "../../../core/model/lecture/labs/automata.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap,line,navy,Pointer } from "./c01-ink.js";
import { blue,Guide,MathLine,muted,paper,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm } from "./paper.js";
import { space } from "./plot-paper.js";
import { Label,mix,Options,ramp,Scale,Tap } from "./step-paper.js";
export function Sets({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), hide = waitingForMark(mark);
    const { now: a, i, end, f } = dfaFilm.at(p, hide ? 0 : t), history = traceDfa(p);
    const d = p.distance!, n = a.word.length, last = a.i, bit = a.word[last - 1];
    const prev = history[Math.max(0, last - 1)]!, start = last === 0;
    const before = compact ? 98 : 77, after = compact ? 184 : 143;
    const left = compact ? 79 : 112, gap = (w - left - 10) / (d + 1), X = (j: number) => left + (j + .5) * gap;
    const cell = Math.min(58, (w - left - 7) / n), B = (j: number) => (left + w - cell * n) / 2 + (j + .5) * cell;
    const title = (zh ? '读到 ' : 'Read ') + last + ' / ' + n;
    const subset = (mask: number) => '{' + stateList(mask, d).join(',') + '}';
    function state(j: number, old: boolean) {
        const x = X(j), y = old ? before : after, on = (old ? prev : a).states.includes(j);
        const tone = j === d ? teal : blue, name = (zh ? '状态 ' : 'State ') + j;
        const id = (old ? 'prev-' : '') + 'q' + j;
        const origin = !old && on && j > 0 ? last - j + 1 : 0;
        const tag = j === 0 ? (zh ? '一直在' : 'Stays') : origin ? (zh ? '第 ' + origin + ' 位' : 'Bit ' + origin) :
            j === d ? (zh ? '终点' : 'Final') : '';
        return _jsxs("g", { "key": j, children: [j === d && _jsx("circle", { "cx": x, "cy": y, "r": 21, "stroke": teal, "fill": "none", "strokeWidth": 1.8 }), _jsx(Keycap, { "x": x, "y": y, "round": true, "w": 33, "h": 33, "value": j, "id": id, "size": 17, "word": name + (on ? zh ? ' 活跃' : ' active' : ''), "kind": !on ? 'ghost' : old ? 'tint' : j === d ? 'gold' : 'solid', "tone": tone }), !old && _jsx(Label, { "x": x, "y": after + (compact ? 43 : 37), "width": gap - 4, "text": tag, "tone": on ? tone : muted, "size": 15, "id": 'origin' + j })] });
    }
    function transition(j: number, k: number, on: boolean) {
        const x = X(j), u = X(k), y = before + 20, v = after - 21, ink = k === d ? teal : blue;
        return _jsxs("g", { "key": k, ...(on ? spot('move' + k, j + ' → ' + k + ' · ' + bit) : {}), children: [_jsx(Pointer, { "x": x, "y": y, "u": u, "v": v, "tone": on ? ink : line, "width": on ? 3 : 1.5, "head": 6, "dash": !on }), on && f > 0 && _jsx("circle", { "cx": mix(x, u, ramp(f)), "cy": mix(y, v, ramp(f)), "r": 4.4, "fill": ink })] });
    }
    const name = (zh ? 'NFA  ' + a.states.length + ' 个位置' : 'NFA  ' + a.states.length + ' active');
    const result = (zh ? (last < n ? '若现在结束，' : '读完，') : (last < n ? 'End here? ' : 'Done · ')) +
        (a.accept ? zh ? '两边都接收' : 'both accept' : zh ? '两边都拒绝' : 'both reject');
    const countLine = compact ? 266 : 212, verdictY = compact ? 304 : 246;
    return _jsxs("g", { children: [_jsx(Label, { "x": left / 2, "y": 28, "width": left - 6, "text": zh ? '输入' : 'Input', "size": 16, "tone": navy, "strong": true }), [...a.word].map((c, j) => {
                const x = B(j), value = p.bits! ^ (1 << (n - 1 - j)), fresh = j === last - 1;
                const label = (zh ? '翻转第 ' : 'Flip bit ') + (j + 1) + (zh ? ' 位' : '');
                return _jsxs("g", { "key": j, children: [_jsx(Keycap, { "x": x, "y": 22, "value": c, "w": cell - 5, "h": 32, "id": 'bit' + j, "word": '#' + (j + 1) + ' · ' + c, "size": 18, "kind": fresh ? 'solid' : j < last ? 'tint' : 'plain' }), _jsx(Tap, { "x": x, "y": 22, "w": cell, "h": 39, "control": "bits", "value": value, "at": "keep", "label": label }), !hide && j < last && a.states.includes(last - j) && _jsx("path", { "d": `M${x - 8} 44h16`, "stroke": last - j === d ? teal : blue, "strokeWidth": 3 })] });
            }), hide ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": compact ? 96 : 74, "width": w - 12, "text": zh ? '起点 0 可以留下，读到 1 还可分叉' : 'From 0, stay on either bit or branch on 1', "size": 17, "strong": true, "tone": navy }), seq(d + 1).map(j => {
                        const x = 42 + (w - 84) * j / d, y = compact ? 189 : 146, u = 42 + (w - 84) * (j + 1) / d;
                        return _jsxs("g", { "key": j, children: [j === 0 && _jsxs("g", { children: [_jsx("path", { "d": `M${x - 12} ${y - 10}c-46 -52 35 -55 14 -9l-2 -8m2 8l9 -5`, "stroke": muted, "strokeWidth": 2, "fill": "none" }), _jsx(Tag, { "x": x + 30, "y": y - 32, "size": 15, "color": muted, children: "0,1" })] }), j < d && _jsxs("g", { children: [_jsx(Pointer, { "x": x + 19, "y": y, "u": u - 23, "v": y, "tone": muted }), _jsx(Tag, { "x": (x + u) / 2, "y": y - 12, "size": 16, "color": muted, children: j ? '0,1' : '1' })] }), j === d && _jsx("circle", { "cx": x, "cy": y, "r": 23, "stroke": teal, "fill": "none", "strokeWidth": 2 }), _jsx(Keycap, { "round": true, "x": x, "y": y, "w": 37, "h": 37, "value": j, "kind": j === 0 ? 'solid' : 'plain', "id": 'q' + j, "word": (zh ? '状态 ' : 'State ') + j })] });
                    }), _jsx(Label, { "x": w / 2, "y": h - 87, "width": w - 20, "text": zh ? '双圈是终点，没有出边' : 'Double ring · final state with no outgoing edge', "tone": muted, "size": 16 })] }) : _jsxs("g", { children: [_jsx(Label, { "x": left / 2, "y": before + 5, "width": left - 7, "text": zh ? '读前' : 'Before', "tone": muted, "size": 16 }), _jsx(Label, { "x": left / 2, "y": (before + after) / 2 + 5, "width": left - 7, "text": start ? '—' : (zh ? '读 ' : 'Read ') + bit, "tone": blue, "strong": true, "size": 17 }), _jsx(Label, { "x": left / 2, "y": after + 5, "width": left - 7, "text": zh ? '读后' : 'After', "tone": navy, "strong": true, "size": 16 }), transition(0, 0, !start), seq(d).map(j => transition(j, j + 1, j === 0 ? bit === '1' : prev.states.includes(j))), prev.states.includes(d) && _jsx(Tag, { "x": X(d), "y": (before + after) / 2 + 6, "color": warm, "size": 20, "strong": true, children: "\u00D7" }), seq(d + 1).map(j => state(j, true)), seq(d + 1).map(j => state(j, false)), _jsx(Label, { "x": left / 2, "y": after + (compact ? 43 : 37), "width": left - 6, "text": zh ? '来源' : 'From', "tone": muted, "size": 15 }), _jsx(Label, { "x": w * .205, "y": countLine, "width": w * .39, "text": name, "strong": true, "size": 17, "tone": blue, "id": "count" }), _jsx(Pointer, { "x": w * .402, "y": countLine - 5, "u": w * .456, "v": countLine - 5, "tone": navy, "head": 6 }), _jsx(Keycap, { "x": w * .732, "y": countLine - 6, "w": w * .506, "h": 32, "value": (zh ? 'DFA 1 个状态  ' : '1 DFA state  ') + subset(a.mask), "kind": "tint", "tone": teal, "size": 17, "id": "subset", "word": (zh ? '一个 DFA 状态 ' : 'One DFA state ') + subset(a.mask) }), _jsx(Label, { "x": w * .194, "y": verdictY, "width": w * .36, "text": title, "tone": muted, "size": 15, "id": "read" }), _jsx(Label, { "x": w * .669, "y": verdictY, "width": w * .64, "text": result, "tone": a.accept ? teal : navy, "strong": true, "size": 17, "id": "verdict" }), !mark && _jsxs("g", { children: [_jsx(Label, { "x": w * .137, "y": h - 36, "width": w * .25, "text": zh ? '可达集合' : 'Reachable', "tone": muted, "id": "rows", "size": 16 }), a.rows.map(({ mask }, j) => {
                                const cols = Math.min(4, a.rows.length), step = w * .74 / cols, x = w * .25 + step * (j % cols + .5);
                                const y = h - 36 + (a.rows.length <= 4 ? 0 : (Math.floor(j / 4) - .5) * 27);
                                return _jsx(Label, { "key": j, "x": x, "y": y, "width": step - 1, "size": 15, "text": subset(mask), "tone": mask === a.mask ? blue : muted, "strong": mask === a.mask, "id": 'set' + mask });
                            })] })] }), mark && _jsx(Scale, { "w": w, "y": h - 37, "n": 5, "start": 0, "answer": !hide && i === end ? a.states.length : -1 })] });
}
export function Brackets({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), { now: a, i, end, next, f } = stackFilm.at(p, t), steps = parseWord(p);
    const n = a.source.length, proof = !!p.proof, done = i === end, base = proof && i === 0;
    const depth = p.depth!, cut = Math.min(depth, p.cut!), repeat = p.repeat!, original = steps[0]!.source;
    const limit = proof ? Math.max(original.length, n, counterpart?.proof ? 2 * counterpart.depth! +
        (counterpart.repeat! - 1) * Math.min(counterpart.depth!, counterpart.cut!) : 0) : n;
    const lead = proof ? (compact ? 65 : 90) : 9, dx = Math.min(48, (w - lead - 9) / Math.max(1, limit));
    const left = (lead + w - 9 - limit * dx) / 2;
    const X = (k: number, size = n) => left + (limit - size + k - .5) * dx;
    const Y = proof ? (compact ? 172 : 137) : (compact ? 150 : 121), before = compact ? 103 : 86;
    const stackY = compact ? 275 : 219, stackGap = Math.min(44, (w - 24) / Math.max(1, a.stack.length));
    const sx = (j: number) => (w - stackGap * a.stack.length) / 2 + stackGap * (j + .5);
    const pairs = steps.slice(0, i + 1).filter(q => q.match > 0);
    const pending = a.stack.length, opened = a.source.split('(').length - 1, closes = n - opened;
    const event = () => {
        if (base)
            return zh ? '前 ' + depth + ' 位都只能选到左括号' :
                depth === 1 ? "The first symbol is '('" : "Only '(' in the first " + depth + " slots";
        if (a.err)
            return zh ? '第 ' + a.i + ' 位是右括号，栈已空' : 'Close at ' + a.i + ' meets an empty stack';
        if (done)
            return pending ? (zh ? '栈里还剩 ' + pending + ' 个左括号' : 'Unclosed opens · ' + pending) :
                (zh ? '输入读完，栈正好空了' : 'Input finished with empty stack');
        if (!a.i)
            return zh ? '从空栈开始' : 'Start with empty stack';
        if (a.match > 0)
            return zh ? '第 ' + a.i + ' 位配上第 ' + a.match + ' 位' : 'Position ' + a.i + ' closes ' + a.match;
        return zh ? '第 ' + a.i + ' 位入栈' : 'Push position ' + a.i;
    };
    const read = (zh ? '已读 ' : 'Read ') + a.i + ' / ' + n;
    const result = done ? (a.accept ? zh ? '接收' : 'Accept' : zh ? '拒绝' : 'Reject') : read;
    const size = (zh ? '栈深 ' : 'Depth ') + pending;
    const math = 'S\\to (S)S\\mid\\varepsilon';
    function tile(c: string, k: number, orig: boolean) {
        const x = X(k, orig ? original.length : n), y = orig ? before : Y;
        const active = k === a.i && !orig, bad = active && a.err;
        const highlight = proof && k <= cut * (orig || base ? 1 : repeat);
        const paired = !orig && pairs.some(q => q.i === k || q.match === k);
        const on = !orig && (k === a.match || active), name = '#' + k + ' · ' + c;
        const tone = bad ? warm : paired ? teal : blue;
        return _jsxs("g", { "key": k, children: [_jsxs("g", { ...spot((orig ? 'original' : 'b') + (k - 1), name), children: [_jsx(Keycap, { "x": x, "y": y, "w": dx - 3, "h": orig ? 29 : 32, "value": "", "tone": tone, "kind": bad ? 'solid' : highlight ? 'gold' : on ? 'solid' : paired ? 'tint' : orig ? 'plain' : k <= a.i ? 'tint' : 'plain' }), _jsx("text", { "x": x, "y": y + 6, "fontSize": 19, "fontWeight": 650, "className": "dt2-lab-bare", "textAnchor": "middle", "fill": bad ? paper : highlight ? '#10295e' : on ? paper : paired ? teal : navy, children: c })] }), !orig && (!proof || n <= 12) && _jsx(Tag, { "x": x, "y": Y + 34, "size": 15, "color": on ? tone : muted, children: k }), !proof && _jsx(Tap, { "x": x, "y": y, "w": dx, "h": 44, "control": "word", "label": (zh ? '翻转第 ' : 'Flip ') + k + (zh ? ' 位' : ''), "value": p.word! ^ (1 << (n - k)), "at": "keep" })] });
    }
    return _jsxs("g", { children: [_jsx(Options, { "x": 10, "y": 22, "w": w - 20, "items": zh ? ['配括号', '泵引理'] : ['Stack', 'Pumping lemma'], "control": "proof", "selected": p.proof! }), proof ? _jsxs("g", { children: [_jsx(Label, { "x": w * .254, "y": compact ? 64 : 56, "width": w * .48, "text": 'p = ' + depth + '  ·  ' + (zh ? '段长 ' : 'Block ') + cut, "size": 17, "tone": navy, "strong": true, "id": "block" }), _jsx(Label, { "x": w * .752, "y": compact ? 64 : 56, "width": w * .46, "text": base ? (zh ? '先选一段 y' : 'Choose y') :
                            (zh ? '左 ' + opened + ' 个，右 ' + closes + ' 个' : 'Opens ' + opened + ' · closes ' + closes), "size": 16, "strong": true, "tone": base || opened === closes ? teal : warm, "id": "counts" }), base ? _jsx(Label, { "x": w / 2, "y": before + 6, "width": w - 12, "text": zh ? '黄色是一种选法' : 'One legal choice in yellow', "size": 16, "tone": muted }) : _jsxs("g", { children: [_jsx(Label, { "x": lead / 2, "y": before + 6, "width": lead - 4, "text": zh ? '原串' : 'Given', "tone": muted, "size": 16 }), [...original].map((s, j) => tile(s, j + 1, true)), seq(original.length).map(j => {
                                const x = X(j + 1, original.length);
                                if (j < cut && repeat === 0)
                                    return _jsx("g", { "key": j, children: _jsx("path", { "d": `M${x - 5} ${Y - 6}l10 12m0 -12l-10 12`, "stroke": warm, "strokeWidth": 2.5 }) });
                                return _jsxs("g", { "key": j, children: [_jsx(Guide, { "x": x, "y": before + 16, "u": x, "v": Y - 18, "color": line, "dash": false }), j < cut && repeat === 2 && _jsx(Guide, { "x": x, "y": before + 16, "u": x - cut * dx, "v": Y - 18, "color": warm })] });
                            })] }), _jsx(Label, { "x": lead / 2, "y": Y + 6, "width": lead - 4, "text": base ? (zh ? '原串' : 'Given') : 'y × ' + repeat, "tone": blue, "strong": true, "size": 16 })] }) : _jsxs("g", { children: [_jsx(MathLine, { "x": w * .315, "y": compact ? 61 : 51, "w": w * .582, "h": 31, "math": math, "size": 17 }), _jsx(Label, { "x": w * .79, "y": compact ? 67 : 57, "width": w * .383, "text": a.rule, "strong": true, "tone": a.err ? warm : blue, "size": 16, "id": "rule" }), pairs.map(s => {
                        const x = X(s.match), u = X(s.i), arch = Y - 24 - (s.i - s.match) * (compact ? 3.7 : 2.38);
                        return _jsx("path", { "key": s.i, "d": `M${x} ${Y - 17}V${arch + 5}q0 -5 5 -5H${u - 5}q5 0 5 5V${Y - 17}`, "stroke": s.i === a.i ? blue : teal, "strokeWidth": s.i === a.i ? 3 : 2, "fill": "none", ...spot('pair' + s.i, s.match + ' ↔ ' + s.i) });
                    })] }), n ? [...a.source].map((c, j) => tile(c, j + 1, false)) : _jsx(Tag, { "x": w * .5, "y": Y + 6, "color": muted, children: "\u03B5" }), _jsx(Label, { "x": w * .34, "y": stackY - (compact ? 38 : 29), "width": w * .65, "text": event(), "id": "event", "tone": a.err ? warm : navy, "strong": true, "size": 17 }), _jsx(Label, { "x": w * .837, "y": stackY - (compact ? 38 : 29), "width": w * .30, "text": size, "id": "depth", "size": 16, "tone": blue }), !pending ? _jsx(Keycap, { "x": w / 2, "y": stackY, "w": w * .375, "h": 31, "value": zh ? '空栈' : 'Empty stack', "kind": "ghost", "size": 16 }) :
                a.stack.map((k, j) => _jsx(Keycap, { "key": k, "x": sx(j), "y": stackY, "w": stackGap - 4, "h": 31, "value": k, "kind": j === pending - 1 ? 'solid' : 'tint', "id": 's' + j, "word": (zh ? '左括号位置 ' : 'Open at ') + k, "size": 17 })), f > 0 && next.match > 0 && pending > 0 && _jsx("circle", { "cx": mix(sx(pending - 1), X(next.i), ramp(f)), "cy": mix(stackY - 18, Y + 16, ramp(f)), "r": 5, "fill": teal, "stroke": paper }), _jsx(Label, { "x": w * .31, "y": h - (compact ? 66 : 50), "width": w * .58, "text": done ? read : zh ? '左括号位置 · 栈顶在右' : 'Open positions · top at right', "tone": muted, "size": 16 }), _jsx(Label, { "x": w * .802, "y": h - (compact ? 66 : 50), "width": w * .37, "text": result, "id": "result", "size": 18, "strong": true, "tone": done ? a.accept ? teal : warm : navy }), proof ? _jsx(Options, { "x": 10, "y": h - 15, "w": w - 20, "items": zh ? ['删除 y', '原串', '加倍 y'] : ['Remove y', 'Original', 'Double y'], "control": "repeat", "selected": repeat }) : _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 15, "size": 16, "tone": muted, "text": zh ? '点一个括号，把它翻过来' : 'Tap a bracket to flip it' })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */