// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c94-history.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {bisectRevisions,graphFilm,reachable,type Revision,testFilm} from "../../../core/model/lecture/labs/rendering-quality.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export function Tests({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { now: a, i } = testFilm.at(p, t), limit = p.limit!;
    const past = bisectRevisions(p).slice(0, i + 1), tested = past.filter(v => !v.identified);
    const coverage = new Set(a.results.map(v => v.result)).size * 50, fails = a.results.filter(v => !v.pass).length;
    const rows = compact ? [61, 98, 133] : [53, 83, 113], base = compact ? 247 : 200;
    const start = compact ? 88 : 147, d = (w - start - 9) / 3, X = (j: number) => start + d * (j + .5), R = (k: number) => 23 + (w - 46) * k / 8;
    const header = (zh ? '门槛 ≥ ' : 'Accept ≥ ') + limit + (zh ? '\u3000检查第 ' : '\u3000Testing ') + a.tested + (zh ? ' 版' : '');
    const span = a.identified ? (zh ? '首个失败版本 ' : 'First failure ') + a.bad :
        a.bad === null ? i ? zh ? '没有失败样例，无法二分' : 'No failing case for bisection' : zh ? '第 0 版通过，接着查末版' : 'Revision 0 passes. Check the last one.' :
            (zh ? '通过 ' : 'Pass ') + a.good + (zh ? '\u3000失败 ' : '\u3000Fail ') + a.bad +
                (a.bad - a.good > 1 ? (zh ? '\u3000下一次查 ' : '\u3000Next ') + Math.floor((a.good + a.bad) / 2) : zh ? '\u3000相邻' : '\u3000Adjacent');
    const outcome = (v: boolean) => v ? zh ? '通过' : 'Yes' : zh ? '不通过' : 'No';
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 23, "width": w - 16, "text": header, "strong": true, "size": 18, "id": "revision" }), (zh ? ['输入', '应当', '实际'] : ['Input', 'Expected', 'Observed']).map((word, k) => _jsx(Label, { "key": k, "x": start / 2, "y": rows[k]!, "width": start - 8, "text": word, "size": 16, "tone": muted })), [-1, 0, 1].map((j, k) => {
                const x = X(k), value = limit + j, v = a.results.find(r => r.x === value), edge = j === 0;
                const mark = v ? v.pass ? teal : warm : muted, observed = v ? outcome(v.result) : zh ? '未测' : 'Untested';
                const label = (zh ? '输入 ' : 'Input ') + value + '\u3000' + observed + (v ? v.pass ? ' ✓' : ' ×' : '');
                return _jsxs("g", { "key": j, ...spot('case' + k, label), children: [edge && _jsx("rect", { "x": x - d * .47, "y": rows[0]! - 19, "width": d * .94, "height": rows[2]! - rows[0]! + 28, "rx": 6, "fill": mark, "fillOpacity": .085, "stroke": mark, "strokeDasharray": v ? undefined : '5 4', "strokeWidth": 1.6 }), _jsx(Label, { "x": x, "y": rows[0]!, "width": d * .89, "text": String(value), "tone": edge ? mark : ink, "size": 17, "strong": true }), _jsx(Label, { "x": x, "y": rows[1]!, "width": d * .89, "text": outcome(value >= limit), "size": 16, "tone": ink }), _jsx(Label, { "x": x, "y": rows[2]!, "width": d * .89, "text": observed + (v ? v.pass ? ' ✓' : ' ×' : ''), "tone": mark, "size": 17, "strong": edge }), edge && _jsx(Tap, { "x": x, "y": (rows[2]! + rows[0]!) / 2 - 5, "w": d * .95, "h": rows[2]! - rows[0]! + 32, "control": "edge", "value": 1 - p.edge!, "label": (p.edge ? zh ? '移除门槛 ' : 'Remove ' : zh ? '加测门槛 ' : 'Test ') + limit })] });
            }), _jsx(Label, { "x": w / 2, "y": compact ? 182 : 151, "width": w - 14, "text": (zh ? '分支覆盖 ' : 'Branch coverage ') + coverage + '%\u3000' +
                    (zh ? '失败 ' : 'Failures ') + fails + ' / ' + a.results.length, "tone": fails ? warm : teal, "size": 17, "strong": true, "id": "coverage" }), _jsx(Guide, { "x": R(0), "y": base, "u": R(8), "v": base, "color": faint, "width": 3, "dash": false }), a.bad !== null && _jsxs("g", { children: [_jsx(Guide, { "x": R(a.good), "u": R(a.bad), "y": base, "v": base, "color": blue, "width": 4.5, "dash": false }), _jsx("path", { "d": 'M' + R(a.good) + ' ' + (base - 20) + 'v-5H' + R(a.bad) + 'v5', "stroke": blue, "strokeWidth": 2, "fill": "none" })] }), seq(9).map(k => {
                const seen = tested.findIndex(v => v.tested === k), v = tested[seen], on = k === a.tested;
                const good = v?.results.every(v => v.pass), color = v ? good ? teal : warm : muted, x = R(k);
                const name = (zh ? '版本 ' : 'Revision ') + k + (v ? good ? ' ✓' : ' ×' : '');
                return _jsxs("g", { "key": k, ...spot('rev' + k, name), children: [_jsx("circle", { "cx": x, "cy": base, "r": on ? 16 : 13, "fill": paper, "stroke": color, "strokeWidth": on ? 3 : 1.5, "strokeDasharray": v ? undefined : '3 4' }), _jsx(Tag, { "x": x, "y": base + 6, "size": 17, "color": color, "strong": on, children: k }), v && _jsx(Tag, { "x": x, "y": base + 39, "color": color, "size": 17, "strong": true, children: good ? '✓' : '×' }), v && _jsx(Tap, { "x": x, "y": base + 6, "w": 44, "h": 48, "control": "time", "value": seen, "label": name })] });
            }), _jsx(Label, { "x": compact ? w / 2 : w * .305, "y": h - (compact ? 89 : 53), "width": compact ? w - 15 : w * .59, "text": span, "size": 17, "strong": true, "id": "span", "tone": a.identified ? warm : ink }), _jsx(Label, { "x": compact ? w / 2 : w * .805, "y": h - (compact ? 56 : 53), "width": compact ? w - 15 : w * .38, "text": tested.map(v => v.tested).join(' → '), "tone": blue, "size": 17, "id": "trace" }), _jsx(Options, { "x": 0, "y": h - 16, "w": w, "items": zh ? ['只查两边', '补上门槛'] : ['Either side', 'Include cutoff'], "selected": p.edge!, "control": "edge" })] });
}
export function Dag({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), { now: a, i, end } = graphFilm.at(p, t), seen = reachable(a.nodes, a.head, a.main);
    const upper = compact ? 94 : 76, lower = compact ? 193 : 152;
    const current = a.nodes.find(v => v.id === a.head)!, parents = current.parents;
    const x = (j: number) => w * (.128 + j * .248);
    const pts: Record<Revision, [
        number,
        number
    ]> = {
        A: [x(0), upper], B: [x(2), lower], C: [x(3), lower], D: [x(1), upper], M: [x(3), upper], E: [x(2), upper], F: [x(3), upper],
    };
    const reset = p.action! >= 2 && i === end, replay = p.action === 1 && i >= 3;
    const previous = graphFilm.at(p, Math.max(0, i - 1)).now, previousHead = previous.nodes.find(v => v.id === previous.head)!;
    const numbers = [current.files, a.index, a.work], last = [previousHead.files, previous.index, previous.work];
    const title = (zh ? '箭头指向父提交' : 'Arrows to parents') + '\u3000' + current.id + (zh ? ' 有 ' : ' has ') + parents.length +
        (zh ? ' 个父提交' : parents.length === 1 ? ' parent' : ' parents');
    const labels = zh ? ['HEAD', '暂存区', '工作区'] : ['HEAD', 'Index', 'Worktree'];
    const r = compact ? 30 : 34;
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 22, "width": w - 8, "text": title, "size": 17, "tone": ink, "strong": true, "id": "parents" }), a.nodes.flatMap(({ id, parents }) => parents.map(pid => {
                const [x, y] = pts[id], [u, v] = pts[pid], dx = u - x, dy = v - y;
                const k = Math.min((r + 3) / Math.abs(dx), 27 / Math.abs(dy)), focus = a.head === id;
                return _jsx(Arrow, { "key": id + pid, "x1": x + dx * k, "y1": y + dy * k, "x2": u - dx * k, "y2": v - dy * k, "width": focus ? 3.1 : 2, "color": focus ? blue : seen.has(id) ? ink : muted, "dashed": !seen.has(id) });
            })), a.nodes.map(({ id, files }) => {
                const [u, v] = pts[id], focus = a.head === id, main = a.main === id, c = seen.has(id) ? focus ? blue : main ? teal : ink : muted;
                const pointer = focus ? main ? 'main+topic' : 'topic' : 'main';
                return _jsxs("g", { "key": id, ...spot(id, id + ' · ' + files), children: [_jsx("rect", { "x": u - r, "y": v - 24, "width": r * 2, "height": 48, "rx": 9, "fill": paper, "stroke": c, "strokeWidth": focus ? 2.8 : 1.7, "strokeDasharray": seen.has(id) ? undefined : '5 4' }), _jsx(Tag, { "x": u, "y": v - 4, "color": c, "strong": true, "size": 17, children: id }), [0, 1].map(j => _jsx(Tag, { "key": j, "x": u + (j ? 9 : -9), "y": v + 17, "size": 17, "color": !seen.has(id) ? muted : j ? teal : blue, "strong": focus, children: files[j] })), (focus || main) && _jsx(Label, { "x": u, "y": upper === v ? v - 30 : v + 43, "width": w * .242, "text": pointer, "tone": c, "strong": true, "size": 16 }), replay && (id === 'F' || id === 'E') && _jsx(Label, { "x": u, "y": (lower + upper) / 2 + 6, "width": w * .239, "text": (zh ? '重放 ' : 'Replay ') + (id === 'F' ? 'C' : 'B'), "tone": teal, "size": 16 })] });
            }), compact && _jsx(Label, { "x": w / 2, "y": 266, "width": w - 18, "tone": muted, "size": 16, "text": reset ? (zh ? '从 C 回到 B，哪些内容也跟着改？' : 'Back to B from C. Which areas changed?') :
                    zh ? '每个提交下的两位数对应两个文件' : 'The two digits track the two files' }), numbers.map((val, j) => {
                const x = w * (j + .5) / 3, changed = val !== last[j], col = changed ? blue : muted;
                const value = changed ? last[j] + ' → ' + val : val;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": h - (compact ? 96 : 90), "width": w * .316, "size": 16, "text": labels[j]!, "tone": ink }), _jsx(Label, { "x": x, "y": h - (compact ? 60 : 59), "width": w * .32, "size": 18, "text": value, "strong": changed, "tone": col, "id": ['head', 'index', 'work'][j]! })] });
            }), _jsx(Options, { "x": 0, "y": h - 17, "w": w, "items": ['merge', 'rebase', 'soft', 'mixed', 'hard'], "control": "action", "selected": p.action! })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */