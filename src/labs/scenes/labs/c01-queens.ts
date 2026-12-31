// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-queens.tsx.
import { queensFilm,searchQueens } from "../../../core/model/lecture/labs/algorithms.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap, line, navy, Pointer, tint } from "./c01-ink.js";
import { blue, Guide, muted, paper, type SceneProps,seq, spot, Tag, teal, warm } from "./paper.js";
import { Label, ramp,Tap } from "./step-paper.js";
function Crown({ x, y, d, removed, hot }: {
    x: number;
    y: number;
    d: number;
    removed?: boolean;
    hot?: boolean;
}) {
    const tone = removed ? warm : hot ? navy : blue;
    return _jsxs("g", { "transform": `translate(${x} ${y}) scale(${Math.min(1.6, d / 49)})`, children: [_jsx("path", { "d": "M-11 7l-5-18 10 8 6-12 6 12 10-8-5 18Z", "fill": removed ? paper : hot ? '#ffd461' : blue, "stroke": tone, "strokeWidth": 1.9, "strokeDasharray": removed ? '3 2' : undefined }), _jsx("path", { "d": "M-10 11H10", "stroke": tone, "strokeWidth": 3.5 }), !removed && _jsx("path", { "d": "M-7 3H7", "stroke": hot ? '#10295e' : paper, "strokeWidth": 1.5, "strokeDasharray": ".5 3" }), removed && _jsx("path", { "d": "M-14 13L14-14", "stroke": warm, "strokeWidth": 2.5 })] });
}
export function Queens({ p, t, compact, zh }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const { now: a, next, i, f } = queensFilm.at(p, t), n = p.n!, first = Math.round(p.first! * (n - 1));
    const history = searchQueens(p), before = history[i - 1];
    const row = a.cols.length, finished = a.kind === 'finish', blocked = a.kind === 'blocked';
    const removed = a.kind === 'back' && before?.step === a.step - 1 ? before.cols[row] : undefined;
    const lifted = next.kind === 'back' && next.step === a.step + 1;
    const retry = removed !== undefined && next.kind === 'place' && next.step === a.step + 1 ? next.cols[row] : undefined;
    const board = Math.min(compact ? 245 : 252, Math.max(143, n * 66)), d = board / n;
    const left = (compact ? 208 : 159) - board / 2, top = (compact ? 194 : 174) - board / 2;
    const X = (c: number) => left + (c + .5) * d, Y = (r: number) => top + (r + .5) * d;
    const label = (r: number, c: number) => zh ? `第 ${r + 1} 行第 ${c + 1} 列` : `Row ${r + 1}, column ${c + 1}`;
    const attacks = (c: number) => a.cols.flatMap((j, r) => j === c || Math.abs(j - c) === row - r ? [r] : []);
    const cap = zh ? `第 ${a.step} 步   ·   撤回 ${a.backs} 次` : `Step ${a.step}   ·   ${a.backs} ${a.backs === 1 ? 'undo' : 'undos'}`;
    const count = zh ? `保留 ${row} 枚` : `${row} on board`;
    const action = finished ? (row === n ? zh ? '每行各一枚，互不攻击' : 'One per row · no conflicts' :
        zh ? '试完所有起点，无解' : 'No solution from any start') :
        blocked ? (zh ? `第 ${row + 1} 行无处可放` : `Row ${row + 1} is blocked`) :
            a.kind === 'back' ? (zh ? `只撤第 ${row + 1} 行，保留上面 ${row} 行` : `Undo row ${row + 1}, keep ${row} above`) :
                i === 0 ? (zh ? '点第一行，换个起点' : 'Tap row 1 to change the start') : a.line[zh ? 0 : 1];
    const detail = finished ? (row === n ? zh ? '按行读出每一枚的列号' : 'Read the columns in row order' : zh ? '换个棋盘大小再试' : 'Try a different board size') :
        retry !== undefined ? (zh ? `第 ${removed! + 1} 列已试，下次试第 ${retry + 1} 列` : `Tried column ${removed! + 1} · try ${retry + 1} next`) :
            blocked ? (zh ? '沿线看谁封住了这一格' : 'Follow each line to its attacker') :
                a.kind === 'back' ? (zh ? '划掉刚试过的列' : 'Cross out the column just tried') :
                    (zh ? '× 同列或同斜线' : '× Same column or diagonal');
    const cx = compact ? w / 2 : 465, tileW = Math.min(42, ((compact ? w : 298) - 18) / (compact ? n : Math.min(6, n)));
    const lineY = compact ? 341 : 151;
    return _jsxs("g", { children: [_jsx(Label, { "x": compact ? 125 : 159, "y": 21, "width": compact ? 228 : 282, "text": cap, "size": 18, "strong": true, "tone": navy, "id": "backs" }), _jsx(Label, { "x": compact ? 312 : cx, "y": 21, "width": compact ? 148 : 268, "text": count, "size": 18, "tone": blue, "id": "placed", "strong": true }), _jsx(Label, { "x": cx, "y": compact ? 46 : 68, "width": compact ? 380 : 294, "text": action, "tone": blocked || a.kind === 'back' ? warm : navy, "size": 18, "strong": true, "id": "action" }), seq(n).map(j => _jsxs("g", { "key": j, children: [_jsx(Tag, { "x": X(j), "y": top - 6, "color": first === j ? teal : muted, "size": 15, children: j + 1 }), _jsx(Tag, { "x": left - 14, "y": Y(j) + 5, "color": j === row && !finished ? blue : muted, "size": 15, children: j + 1 })] })), seq(n * n).map(k => {
                const r = Math.floor(k / n), c = k % n, x = X(c), y = Y(r), q = a.cols[r] === c, active = r === row && !finished;
                const bad = active && attacks(c).length > 0;
                const tone = bad ? warm : active ? teal : blue;
                const word = label(r, c) + (q ? (zh ? ' · 皇后' : ' · queen') : bad ? (zh ? ' · 被攻击' : ' · attacked') : '');
                return _jsxs("g", { "key": k, ...spot('cell' + k, word), children: [_jsx("rect", { "x": x - d / 2, "y": y - d / 2, "width": d, "height": d, "fill": tint(tone, active ? 13 : (r + c) % 2 ? 10 : 2), "stroke": line, "strokeWidth": .85 }), bad && _jsx("path", { "d": `M${x - d * .115} ${y - d * .115}l${d * .23} ${d * .23}m0 ${-d * .23}l${-d * .23} ${d * .23}`, "fill": "none", "stroke": warm, "strokeWidth": 2.4 }), r === 0 && first === c && _jsx("circle", { "cx": x, "cy": y, "r": Math.min(d * .43, 45), "fill": "none", "stroke": teal, "strokeDasharray": "3 4", "strokeWidth": 2 })] });
            }), row < n && !finished && seq(n).map(c => attacks(c).map(r => {
                const u = X(a.cols[r]!), v = Y(r);
                return _jsx(Guide, { "key": r, "x": u, "y": v, "u": X(c), "v": Y(row), "color": tint(warm, blocked ? 82 : 54), "width": blocked ? 2 : 1.5, "dash": !blocked || n > 6 });
            })), a.cols.map((c, r) => _jsx(Crown, { "key": r, "x": X(c), "y": Y(r) - (lifted && r === row - 1 ? d * .24 * ramp(f) : 0), "d": d, "hot": r === row - 1 && !finished })), removed !== undefined && _jsxs("g", { ...spot('removed', label(row, removed)), children: [_jsx(Crown, { "removed": true, "x": X(removed), "y": Y(row), "d": d }), retry !== undefined && _jsx(_Fragment, { children: [_jsx(Pointer, { "x": X(removed), "y": Y(row) - d * .31, "u": X(retry), "v": Y(row) - d * .18, "cy": Y(row) - d * .61, "tone": teal, "head": Math.min(7, d * .19) }), _jsx("circle", { "cx": X(retry), "cy": Y(row), "r": d * .16, "fill": "none", "stroke": teal, "strokeWidth": 2 })] })] }), n > 1 && seq(n).map(c => _jsx(Tap, { "key": c, "x": X(c), "y": Y(0), "w": d, "h": d, "control": "first", "value": c / (n - 1), "at": "start", "label": label(0, c) })), _jsx(Label, { "x": cx, "y": compact ? 346 : 110, "width": compact ? 380 : 294, "text": detail, "tone": muted, "size": 16 }), !compact && _jsx(Label, { "x": cx, "y": lineY, "text": zh ? '逐行记录列号' : 'Columns by row', "width": 282, "size": 16, "tone": muted }), seq(n).map(r => {
                const j = compact ? r : r % 6, cols = compact ? n : Math.min(6, n - 6 * Math.floor(r / 6));
                const y = compact ? h - 25 : lineY + 36 + 44 * Math.floor(r / 6), x = cx + (j - (cols - 1) / 2) * tileW;
                const held = a.cols[r] !== undefined, undo = r === row && removed !== undefined;
                const value = held ? a.cols[r]! + 1 : undo ? removed + 1 : '·';
                return _jsxs("g", { "key": r, children: [_jsx(Keycap, { "x": x, "y": y, "w": tileW - 4, "h": 31, "value": value, "size": 17, "tone": undo ? warm : blue, "kind": undo ? 'tint' : !held ? 'ghost' : r === row - 1 ? 'gold' : 'tint', "id": 'trail' + r }), undo && _jsx("path", { "stroke": warm, "strokeWidth": 2, "d": `M${x - 10} ${y + 10}l20-20` })] });
            }), !compact && _jsx(Label, { "x": cx, "y": 280, "width": 277, "text": zh ? '虚圈是首行起点' : 'Dashed ring · first choice', "tone": teal, "size": 16 })] });
}
