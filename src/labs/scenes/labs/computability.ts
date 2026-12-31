// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/computability.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {diagonalFilm,reductionFilm,tapeFilm} from "../../../core/model/lecture/labs/computability.js";
import {callFilm,mapFilm,resolveCall} from "../../../core/model/lecture/labs/computability-paradigms.js";
import {inputs} from "../../../core/model/lecture/labs/step-film.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,Drag,Guide,ink,muted,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,mix,Options,ramp,Scale,Tap,Tile} from "./step-paper.js";
function TapeView({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), hide = waitingForMark(mark);
    const { now: a, next, f } = tapeFilm.at(p, hide ? 0 : t);
    const initial = ['□', ...a.input, '□'];
    const step = Math.min(61, (w - 25) / a.cells.length), X = (i: number) => w / 2 + (i - (a.cells.length - 1) / 2) * step;
    const cx = X(mix(a.head, next.head, ramp(f))), y = h * .342;
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 24, "width": w - 18, "text": (zh ? '输入 ' : 'Input ') + a.input + '  +  1', "strong": true }), _jsx(Arrow, { "x1": cx, "y1": y - 60, "x2": cx, "y2": y - 27, "color": blue, "width": 3 }), _jsx("path", { "d": `M8 ${y - 21}H${w - 8}M8 ${y + 21}H${w - 8}`, "stroke": muted, "strokeWidth": 1.3 }), a.cells.map((value, j) => {
                const x = X(j), label = (zh ? '纸带格 ' : 'Cell ') + j + ' · ' + value;
                return _jsxs("g", { "key": j, children: [_jsx(Tile, { "x": x, "y": y, "value": value, "w": step - 3, "h": 40, "id": 'cell' + j, "word": label, "lit": j === a.head, "tone": j === a.was ? warm : j === a.head ? blue : muted }), _jsx(Tag, { "x": x, "y": y + 43, "size": 16, "color": muted, children: j }), !hide && j > 0 && j < a.cells.length - 1 && _jsx(Tap, { "x": x, "y": y, "w": step, "control": "value", "value": p.value! ^ 1 << (a.input.length - j), "label": (zh ? '翻转输入位 ' : 'Flip input ') + j, "at": "start" })] });
            }), !hide && _jsxs("g", { children: [a.cells.map((v, j) => {
                        const old = initial[j]!, changed = v !== old;
                        return _jsxs("g", { "key": j, children: [changed && _jsx("rect", { "x": X(j) - step * .465, "width": step * .93, "y": y + 49, "height": 23, "rx": 4, "fill": warm, "opacity": ".14" }), _jsx(Label, { "x": X(j), "y": y + 66, "width": step - 3, "size": 15, "tone": changed ? warm : muted, "text": changed ? old + '→' + v : '=' })] });
                    }), _jsx(Label, { "x": w / 2, "y": y + 95, "width": w - 30, "text": a.rule, "tone": blue, "strong": true, "id": "rule" }), _jsx(Label, { "x": w / 2, "y": y + 121, "width": w - 10, "size": 17, "text": (zh ? '现在 ' : 'Now ') + a.state + (zh ? '\u3000·\u3000改写 ' : '\u3000·\u3000Changed ') + a.writes, "id": "writes" })] }), mark ? _jsx(Scale, { "w": w, "y": h - 36, "n": 9, "answer": !hide && a.state === 'halt' ? a.writes : 0, "word": zh ? '共有几格变了？' : 'How many cells changed?' }) : _jsx(Label, { "x": w / 2, "y": h - 20, "width": w - 18, "text": zh ? '上方箭头是读写头。橙边是刚读过的格。' : 'Arrow: current head. Orange edge: previous read.', "tone": muted, "size": 16 })] });
}
function Diagonal({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), { now: a } = diagonalFilm.at(p, t);
    const word = (halt: boolean) => halt ? zh ? '停' : 'Halt' : zh ? '不停' : 'Loop';
    const x = w * .231, u = w - x, Y = (stop: boolean) => h * (stop ? .442 : .628);
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 24, "width": w - 24, "text": zh ? '先假设 H 对每个输入都能给出正确答案' : 'Suppose H always halts with the right answer', "size": 17, "tone": muted }), _jsx(Label, { "x": w / 2, "y": h * .183, "width": w - 18, "text": a.expr, "strong": true, "size": 22, "id": "expr" }), _jsx(Label, { "x": x, "y": h * .314, "width": w * .39, "text": zh ? 'H 的预言' : 'H predicts', "size": 17, "tone": blue }), _jsx(Label, { "x": u, "y": h * .314, "width": w * .39, "text": zh ? 'D 的行为' : 'D does', "size": 17, "tone": teal }), a.i >= 2 && _jsx(Label, { "x": w * .5, "y": h * .314, "width": w * .21, "text": a.invert ? zh ? '反过来' : 'Flip' : zh ? '照做' : 'Follow', "tone": warm, "size": 16 }), [true, false].map((v, i) => {
                const on = v === a.halt, shown = a.i === 5 || on && a.i >= 3;
                const target = v !== a.invert;
                return _jsxs("g", { "key": i, children: [_jsx(Tile, { "x": x, "y": Y(v), "w": w * .31, "h": 39, "value": word(v), "lit": on && shown, "tone": shown ? blue : muted, "id": 'answer0' + i, "word": 'H · ' + word(v), "dash": !shown }), _jsx(Tile, { "x": u, "y": Y(v), "w": w * .31, "h": 39, "value": word(v), "lit": a.ends === v && a.i >= 4, "tone": a.i === 5 || a.ends === v && a.i >= 4 ? teal : muted, "id": 'answer1' + i, "word": 'D · ' + word(v), "dash": a.i < 4 }), shown && a.i >= 4 && _jsx(Arrow, { "x1": x + w * .16, "y1": Y(v), "x2": u - w * .16, "y2": Y(target), "color": on ? warm : muted, "width": on ? 3.8 : 2.1, "dashed": !on })] });
            }), _jsx(Label, { "x": w / 2, "y": h * .798, "width": w - 15, "strong": true, "size": 17, "tone": a.i === 5 && a.invert ? warm : ink, "text": a.i === 5 ?
                    a.invert ? zh ? '两个回答都矛盾' : 'Both predictions contradict D' : zh ? '照做没有得到反证' : 'No contradiction' :
                    a.i >= 3 ? zh ? '把 D 自己的描述交给 D' : 'D takes its own description' :
                        a.i === 2 ? zh ? 'D 的输入是程序的描述' : 'D takes a program description' :
                            a.i === 1 ? zh ? '让 P 读自己的描述' : 'P reads its own description' : zh ? 'P 是程序，x 是输入' : 'P is the program, x is its input' }), _jsx(Options, { "x": 6, "w": w * .46, "y": h - 22, "items": zh ? ['预测不停', '预测停'] : ['H: loop', 'H: halt'], "selected": p.prediction!, "control": "prediction" }), _jsx(Options, { "x": w * .51, "w": w * .47, "y": h - 22, "items": zh ? ['照做', '反过来'] : ['Follow', 'Flip'], "selected": p.invert!, "control": "invert" })] });
}
function Reduction({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { now: a, i, end } = reductionFilm.at(p, t), gap = w / 5;
    const X = (j: number) => (j + .5) * gap, Y = (row: number) => h * (row ? .607 : .222);
    return _jsxs("g", { children: [[0, 1].map(row => {
                const nodes = row ? a.rest : a.selected, tone = row ? teal : blue, y = Y(row);
                const caption = (row ? zh ? '补集作覆盖候选' : 'Proposed cover' : zh ? '独立集候选' : 'Proposed independent set') + '  ·  ' + nodes.length + (row ? (a.enough ? ' ≤ ' : ' > ') + a.size : (a.enough ? ' ≥ ' : ' < ') + p.target);
                return _jsxs("g", { "key": row, children: [_jsx(Label, { "x": w / 2, "y": y - h * .158, "width": w - 16, "text": caption, "tone": a.enough ? tone : warm, "strong": true, "id": 'size' + row }), a.edges.map(([u, v], j) => {
                            const x = X(u), z = X(v), on = j === a.i - 1, checked = j < a.i;
                            const bad = checked && a.selected.includes(u) && a.selected.includes(v);
                            const color = bad ? warm : checked ? tone : muted;
                            // 跨过 1 个顶点时抬高弧线，避免冲突标记落在中间顶点下面。
                            const depth = v - u === 1 ? 0 : [0, 0, .079, .112, .146][v - u]! * h;
                            return _jsxs("g", { "key": j, ...spot('edge' + row + j, u + '–' + v + (bad ? zh ? ' 冲突' : ' conflict' : '')), children: [_jsx("path", { "d": `M${x} ${y}Q${(z + x) / 2} ${y + depth * 2} ${z} ${y}`, "stroke": color, "strokeWidth": on || bad ? 3.4 : 2, "strokeDasharray": checked ? '' : '6 4', "fill": "none" }), bad && _jsx(Tag, { "x": (x + z) / 2, "y": y + depth + 5, "size": 17, "color": warm, "strong": true, children: "\u00D7" })] });
                        }), seq(5).map(j => {
                            const label = (row ? zh ? '补集 ' : 'Complement ' : zh ? '选点 ' : 'Select ') + j;
                            return _jsxs("g", { "key": j, children: [_jsx(Tile, { "x": X(j), "y": y, "value": j, "round": true, "w": 42, "h": 41, "id": 'v' + row + j, "lit": nodes.includes(j), "tone": tone, "word": label }), _jsx(Tap, { "x": X(j), "y": y, "label": label, "control": "chosen", "value": p.chosen! ^ 1 << j, "w": 49 })] });
                        })] });
            }), a.edges.map(([u, v], j) => {
                const x = w * (j + .5) / a.edges.length, y = h * .844, bad = a.failed.some(([b, c]) => u === b && v === c);
                const tone = bad ? warm : j < a.i ? teal : muted;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": y, "width": w / a.edges.length - 5, "text": u + '–' + v, "size": 16, "tone": tone, "strong": a.i === j + 1 }), j < a.i && (bad ? _jsx("path", { "d": `M${x - 5} ${y + 5}l10 10m0 -10l-10 10`, "stroke": warm, "strokeWidth": 2.4 }) : _jsx(Guide, { "x": x - 11, "y": y + 7, "u": x + 11, "v": y + 7, "color": tone, "width": 2.3, "dash": false }))] });
            }), _jsx(Label, { "x": w / 2, "y": h - 14, "width": w - 14, "tone": a.failed.length || !a.enough ? warm : teal, "text": i === end ?
                    a.ok ? zh ? '两份证书都通过' : 'Both certificates pass' : !a.enough ? zh ? '上面选少了，下面就会超额' : 'Too few above, too many below' :
                        zh ? '上面哪条边冲突，下面就漏盖哪条边' : 'Conflicting edges above are uncovered below' :
                    (zh ? '已核对的边 ' : 'Edges checked ') + a.i + ' / ' + a.edges.length, "strong": true, "id": "result" })] });
}
function Higher({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), { now: a } = mapFilm.at(p, t), v = inputs(p, 4);
    const added = a.kept.filter(j => a.mode === 4 || a.mode === 3 && j <= a.cursor).map(j => a.mapped[j]);
    const gap = (w - 94) / 4, X = (i: number) => 84 + (i + .5) * gap, Y = (r: number) => h * (.236 + r * .188);
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .25, "y": 24, "width": w * .485, "text": p.stateful ? '2x + c\u3000·\u3000c ← c + x' : '2x', "strong": true, "tone": blue, "size": 17 }), _jsx(Label, { "x": w * .75, "y": 24, "width": w * .475, "text": (p.reverse ? '←\u3000' : '→\u3000') + (p.stateful ? 'c = ' + a.counter : zh ? '只读输入' : 'Pure'), "tone": teal, "strong": true, "id": "c" }), [zh ? '输入' : 'Input', 'map', 'filter'].map((label, row) => {
                const y = Y(row);
                return _jsxs("g", { "key": row, children: [_jsx(Label, { "x": 41, "y": y + 6, "width": 72, "text": label, "tone": a.mode === row ? blue : muted }), row === 2 && _jsx(Label, { "x": 41, "y": y + 27, "width": 78, "text": '≥ ' + p.threshold, "size": 15, "tone": muted }), v.map((val, i) => {
                            const x = X(i), shown = !row ? val : row === 1 || a.kept.includes(i) ? a.mapped[i] : '—';
                            const lit = i === a.cursor && (a.mode === row || a.mode === row + 1);
                            return _jsxs("g", { "key": i, children: [row === 1 && a.mapped[i] !== null && (p.stateful ? _jsx(Label, { "x": x, "y": (Y(0) + y) / 2 + 4, "width": gap - 8, "size": 15, "text": (zh ? '旧 c ' : 'old c ') + (a.mapped[i]! - 2 * val), "tone": warm }) : _jsx(Guide, { "x": x, "y": Y(0) + 20, "u": x, "v": y - 22, "color": lit ? blue : muted, "dash": false })), row === 2 && a.kept.includes(i) && _jsx(Arrow, { "x1": x, "y1": Y(1) + 20, "x2": x, "y2": y - 23, "color": teal, "width": 2 }), _jsx(Tile, { "x": x, "y": y, "w": gap - 6, "h": 39, "value": shown ?? '·', "lit": lit, "tone": row === 2 ? teal : blue, "id": 'v' + row + i, "word": label + ' ' + (i + 1) + ' · ' + (shown ?? '…'), "empty": shown === null || shown === '—' }), row === 0 && _jsx(Drag, { "control": 'v' + (i + 1), "cx": x, "cy": y, "fixed": true, "value": (_, cy) => val + (y - cy) / 10, "at": "end" })] });
                        })] });
            }), _jsx(Label, { "x": w / 2, "y": h * .8, "width": w - 18, "size": 17, "text": 'reduce\u3000' + (added.length ? added.map(v => v! < 0 ? '(' + v + ')' : v).join(' + ') + ' = ' : '') + a.sum, "tone": teal, "strong": true, "id": "sum" }), _jsx(Options, { "x": 8, "y": h - 20, "w": w * .45, "control": "stateful", "items": zh ? ['纯函数', '共享 c'] : ['Pure', 'Shared c'], "selected": p.stateful! }), _jsx(Options, { "x": w * .52, "y": h - 20, "w": w * .46, "control": "reverse", "items": zh ? ['从左', '从右'] : ['Left first', 'Right first'], "selected": p.reverse! })] });
}
function Dispatch({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), { now: a } = callFilm.at(p, t), q = resolveCall(p);
    const first = w * .365, second = w * .778, selected = q.param === 'Shape' ? first : second;
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 26, "width": w - 15, "text": q.declared + ' r = new ' + q.type + '()', "tone": blue, "strong": true, "id": "recv" }), _jsx(Label, { "x": w / 2, "y": 55, "width": w - 15, "text": q.param + ' x = new Circle()', "id": "arg" }), _jsx(Label, { "x": w / 2, "y": h * .283, "width": w - 12, "text": 'r.handle(x)  ' + (a.i >= 1 ? '→  ' + q.signature : ''), "tone": warm, "strong": true }), a.i >= 1 && _jsxs("g", { ...spot('signature', q.signature), children: [_jsx("rect", { "x": selected - w * .2, "y": h * .334, "width": w * .4, "height": h * .367, "fill": warm, "fillOpacity": ".09", "rx": 10 }), _jsx(Guide, { "x": selected, "y": h * .31, "u": selected, "v": h * .43 - 22, "color": warm, "dash": false, "width": 2.5 })] }), a.i >= 2 && _jsx("rect", { "x": 7, "y": h * (q.type === 'Sub' ? .61 : .43) - 23, "width": w - 14, "height": 46, "rx": 9, "fill": blue, "fillOpacity": ".095" }), ['Base', 'Sub'].map((owner, j) => {
                const y = h * (.43 + .18 * j);
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": w * .08, "y": y + 6, "width": w * .15, "text": owner, "tone": q.type === owner ? blue : muted, "strong": q.type === owner }), ['Shape', 'Circle'].map((s, i) => {
                            const x = i ? second : first, chosen = a.i > 0 && q.param === s, here = chosen && (a.i === 2 && q.type === owner || a.i >= 3 && q.owner === owner);
                            const val = j && i && !p.override ? zh ? '继承' : 'Inherited' : 'handle(' + s + ')';
                            return _jsx(Tile, { "key": s, "x": x, "y": y, "w": w * .385, "h": 39, "lit": here, "value": val, "id": 'body' + j + i, "word": owner + ' · ' + val, "tone": here ? teal : chosen ? warm : muted, "dash": !chosen });
                        })] });
            }), a.i >= 3 && q.type !== q.owner && _jsx(Arrow, { "x1": selected, "y1": h * .61 - 20, "x2": selected, "y2": h * .43 + 20, "width": 3, "color": teal }), _jsx(Label, { "x": w / 2, "y": h * .797, "width": w - 16, "text": a.i >= 3 ? q.owner + '.' + q.signature : a.i >= 2 ? zh ? '按接收对象找方法体' : 'Look up on receiver' : zh ? '按声明的参数类型选一列' : 'Select by declared argument', "tone": teal, "strong": true, "id": "body" }), !p.declaration && _jsx(Options, { "x": 10, "y": h - 20, "w": w * .454, "control": "sub", "items": ['new Base', 'new Sub'], "selected": p.sub! }), _jsx(Options, { "x": w * .498, "y": h - 20, "w": w * .49, "control": "arg", "items": ['x: Shape', 'x: Circle'], "selected": p.arg! })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { tape: TapeView, diagonal: Diagonal, reduction: Reduction, higher: Higher, dispatch: Dispatch };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */