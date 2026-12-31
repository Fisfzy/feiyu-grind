// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c94-consensus.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {elect,overlap,raftFilm,votesFilm} from "../../../core/model/lecture/labs/distributed-consensus.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {amber,Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
export function Election({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), rows = elect(p), { now: a, i, end } = raftFilm.at(p, t);
    const vote = i >= 2 && i <= end - 3, append = i === end - 2, joined = i === end;
    const run = vote ? (i === 2 && p.tryC ? 2 : 1) : a.leader === 'C' ? 2 : 1, peer = 3 - run;
    const name = 'ABC'[run]!, other = 'ABC'[peer]!, yes = a.votes === 2;
    const X = (j: number) => w * (.208 + j * .19), Y = (j: number) => compact ? 85 + j * 54 : 77 + j * 46, edge = w * .967;
    const bar = compact ? 36 : 34, cut = !a.online;
    const prefix = (zh ? '已提交前缀 ' : 'Committed prefix ') + a.commit;
    const voteLabel = (zh ? '得票 ' : 'Votes ') + a.votes;
    const event = i === 0 ? (zh ? 'A 写入 X' : 'A writes X') : a.event[zh ? 0 : 1];
    const left = (zh ? '任期 ' : 'Term ') + a.term + (zh ? '\u3000主 ' : '\u3000Leader ') + a.leader;
    const y = compact ? 246 : 214, old = rows[0]!.logs;
    const status = (node: number) => {
        if (!node)
            return cut ? (zh ? '隔离' : 'Offline') : joined ? (zh ? '重连' : 'Back') : (zh ? '旧主' : 'Leader');
        if (vote)
            return node === run ? (zh ? '自投 1' : 'Self +1') : yes ? (zh ? '投 1 票' : 'Vote +1') : (zh ? '拒投' : 'Refuse');
        if (i < 2)
            return old[node]!.includes('X') ? (zh ? '存了 X' : 'Has X') : (zh ? '仅 P' : 'P only');
        if (node === run)
            return zh ? '新主' : 'Leader';
        return append ? (zh ? '待复制' : 'Waiting') : (zh ? '已复制' : 'Copied');
    };
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .25, "y": 22, "width": w * .49, "text": left, "tone": blue, "size": 18, "strong": true, "id": "term" }), _jsx(Label, { "x": w * .75, "y": 22, "width": w * .49, "text": event + (!vote ? ' · ' + voteLabel : ''), "id": "round", "size": 17, "strong": true }), _jsx(Label, { "x": w * .129, "y": 47, "width": w * .245, "text": zh ? '记录 / 任期' : 'Entry/term', "tone": muted, "size": 16 }), _jsx(Label, { "x": w * .41, "y": 47, "width": w * .298, "text": zh ? '虚线 = 待提交' : 'Dash = pending', "tone": warm, "size": 16 }), _jsx(Label, { "x": w * .779, "y": 47, "width": w * .428, "text": prefix, "tone": teal, "id": "prefix", "size": 16, "strong": true }), a.logs.map((log, k) => {
                const node = 'ABC'[k]!, leader = node === a.leader, off = !k && cut;
                const tone = off ? muted : vote && k === peer && !yes ? warm : leader || vote && k === run ? blue : ink;
                return _jsxs("g", { "key": node, children: [leader && _jsx("circle", { "cx": w * .06, "cy": Y(k), "r": 16, "stroke": blue, "strokeWidth": 1.7, "fill": paper }), _jsx(Tag, { "x": w * .06, "y": Y(k) + 6, "color": tone, "strong": true, children: node }), seq(3).map(j => {
                            const entry = log[j], committed = !!entry && j < a.commit && (!off || j < (p.saved ? 2 : 1));
                            const word = entry ? entry + ' / ' + (entry === 'Y' ? a.term : 1) : '·';
                            const compare = vote && !!k && j === old[k]!.length - 1;
                            const color = committed ? teal : entry ? warm : muted, x = X(j), height = Y(k);
                            const label = node + ' #' + (j + 1) + ' ' + word + (committed ? (zh ? ' 已提交' : ' committed') : '');
                            return _jsxs("g", { "key": j, ...spot('log' + k + j, label), children: [_jsx("rect", { "x": x - w * .083, "width": w * .166, "y": height - bar / 2, "height": bar, "rx": 5, "fill": compare ? amber : paper, "stroke": entry ? color : faint, "strokeDasharray": entry && !committed ? '5 4' : undefined, "strokeWidth": compare ? 2.5 : 1.4 }), _jsx(Label, { "x": x, "y": height + 6, "width": w * .157, "text": word, "size": 18, "tone": color, "strong": compare || entry === 'Y' }), committed && _jsx(Guide, { "x": x - w * .08, "u": x + w * .08, "y": height + bar / 2, "v": height + bar / 2, "dash": false, "color": teal, "width": 3.6 })] });
                        }), _jsx(Label, { "x": w * .813, "y": Y(k) + 6, "width": w * .238, "text": status(k), "size": 16.5, "tone": tone, "strong": vote && !!k, "id": 'state' + node })] });
            }), (vote || append || i === end - 1) && _jsxs("g", { children: [_jsx(Arrow, { "x1": edge, "x2": edge, "y1": Y(vote ? peer : run), "y2": Y(vote ? run : peer), "color": !yes ? warm : teal, "width": 2.4, "dashed": !yes || append }), !yes && _jsx("path", { "d": 'M' + (edge - 7) + ' ' + ((Y(1) + Y(2)) / 2 - 7) + 'l14 14m0-14l-14 14', "stroke": warm, "strokeWidth": 3 })] }), vote ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": y, "width": w - 12, "size": 17, "id": "lastTerm", "text": (zh ? '末项任期同为 1' : 'Last terms both 1') + '\u3000' + name + ' ' + old[run]!.length +
                            (old[run]!.length === old[peer]!.length ? ' = ' : yes ? ' > ' : ' < ') + other + ' ' + old[peer]!.length + (zh ? ' 格' : ' entries') }), _jsx(Label, { "x": w / 2, "y": y + 34, "width": w - 18, "size": 19, "tone": yes ? teal : warm, "id": "votes", "strong": true, "text": name + (zh ? ' 自投 1 + ' : ' 1 + ') + other + ' ' + (a.votes - 1) + ' = ' + a.votes + (zh ? ' 票' : yes ? ' votes' : ' vote') +
                            (yes ? (zh ? '\u3000当选' : '\u3000elected') : (zh ? '\u3000未过半' : '\u3000no majority')) })] }) : joined ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": y, "width": w - 16, "size": 17, "id": "keep", "tone": teal, "text": p.saved ? (zh ? '已提交的 P、X 都保留' : 'Both committed entries P and X survive') : (zh ? '保留 P，替换未提交的 X' : 'Keep P · replace uncommitted X') }), _jsxs(Tag, { "x": w * .19, "y": y + 33, "color": muted, "size": 17, children: ["A #", p.saved ? 3 : 2] }), _jsx(Tag, { "x": w * .39, "y": y + 33, "color": p.saved ? muted : warm, "strong": true, children: p.saved ? '·' : 'X / 1' }), !p.saved && _jsx(Guide, { "x": w * .39 - 23, "u": w * .39 + 23, "y": y + 32, "v": y + 20, "color": warm, "dash": false, "width": 2.2 }), _jsx(Arrow, { "x1": w * .49, "x2": w * .63, "y1": y + 27, "y2": y + 27, "color": teal, "width": 2.5 }), _jsxs(Tag, { "x": w * .75, "y": y + 33, "color": teal, "strong": true, children: ["Y / ", a.term] })] }) : _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": y, "width": w - 16, "size": 18, "strong": true, "id": "copies", "text": (i < 2 ? 'X' : 'Y') + (zh ? ' 的副本 ' : ' copies ') + a.logs.filter(s => s.includes(i < 2 ? 'X' : 'Y')).length + ' / 3' }), _jsx(Label, { "x": w / 2, "y": y + 34, "width": w - 16, "size": 17, "tone": muted, "text": i === 1 ? (zh ? '只有相连的 B 和 C 能互相投票' : 'Only B and C can vote for each other') :
                            i === 0 ? (zh ? '任期 1 的 X 要有两份才提交' : 'Term 1 needs two copies of X to commit') :
                                append ? (zh ? 'Y 还缺一份确认' : 'Y still needs a second copy') : (zh ? 'B 和 C 已存好本任期的 Y' : 'B and C have Y from this term') })] }), _jsx(Options, { "x": 0, "y": h - (compact ? 61 : 18), "w": compact ? w : w * .53, "items": zh ? ['X 只在 A', 'X 在 A 和 B'] : ['X on A', 'X on A + B'], "control": "saved", "selected": p.saved!, "at": i === 2 ? 'keep' : 'end' }), _jsx(Options, { "x": compact ? 0 : w * .53, "w": compact ? w : w * .47, "y": h - 18, "items": zh ? ['B 先参选', 'C 先参选'] : ['B runs first', 'C runs first'], "control": "tryC", "selected": p.tryC!, "at": i === 2 ? 'keep' : 'end' })] });
}
export function Votes({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), { n, q, both, honest, f, live } = overlap(p), { i } = votesFilm.at(p, t);
    const count = n - f, first = n - q, suspect = Math.min(f, both), detail = n <= 25;
    const x = w * .1, d = (w - x - 20) / n, X = (k: number) => x + d * k;
    const y1 = compact ? 77 : 53, y2 = compact ? 138 : 103, r = compact ? 19 : 15, y = compact ? 194 : 150;
    const col = (i >= 3 && !honest) ? warm : teal;
    const firstLabel = zh ? '左边凑足门槛票数' : 'Pack the first quorum to the left';
    const shared = (zh ? '最少重合 ' : 'Least overlap ') + q + ' + ' + q + ' − ' + n + ' = ' + both;
    const honestLabel = (zh ? '保证正常 ' : 'Correct ≥ ') + both + ' − ' + suspect + ' = ' + honest;
    const blocked = detail ? (zh ? '× 可能双投\u3000○ 正常节点拒绝第二票' : '× may vote twice\u3000○ refuses a second vote') :
        (zh ? '正常节点会拒绝第二票' : 'Correct voters refuse a second vote');
    const risk = zh ? '交集可能全是双投者' : 'All shared votes could be double votes';
    const y3 = compact ? 276 : 212;
    const split = compact && n >= 10000, head = 'n = ' + n + '\u3000 f = ' + f, rule = 'q = ' + q + (i === 4 ? '' : '\u3000 n − f = ' + count);
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": split ? 18 : 23, "width": w - 10, "text": split ? head : head + '\u3000 ' + rule, "id": "n", "strong": true, "size": 18 }), split && _jsx(Label, { "x": w / 2, "y": 42, "width": w - 10, "text": rule, "id": "threshold", "size": 17 }), i >= 2 && _jsx("rect", { "x": X(first), "y": y1 - r - 7, "width": both * d, "height": y2 - y1 + 2 * r + 14, "fill": amber, "fillOpacity": .55, "stroke": ink, "strokeWidth": 1.6, "strokeDasharray": "4 3" }), [y1, y2].map((v, j) => {
                const on = i > j, lo = j ? first : 0, hi = j ? n : q, tone = j ? teal : blue;
                const word = (zh ? '第 ' : 'Group ') + (j + 1) + (zh ? ' 组票数 ' : ' votes ') + (on ? q : '—');
                return _jsxs("g", { "key": j, children: [_jsxs("g", { ...spot('set' + j, word), children: [_jsx(Tag, { "x": w * .045, "y": v + 6, "color": tone, "strong": true, children: j ? 'B' : 'A' }), _jsx("rect", { "x": x, "y": v - r, "width": d * n, "height": 2 * r, "fill": paper, "stroke": faint }), on && _jsx("rect", { "x": X(lo), "y": v - r, "width": q * d, "height": r * 2, "fill": tone, "fillOpacity": .18, "stroke": tone, "strokeWidth": 1.7 }), i >= 3 && _jsxs("g", { children: [_jsx("rect", { "x": X(first), "y": v - r, "width": suspect * d, "height": r * 2, "fill": warm, "fillOpacity": .28 }), j === 1 && honest > 0 && _jsx("rect", { "x": X(q - honest), "y": v - r, "width": honest * d, "height": 2 * r, "fill": paper, "stroke": teal, "strokeWidth": 2, "strokeDasharray": "5 3" })] }), detail && seq(n).map(k => {
                                    const z = X(k + .5), a = Math.min(8, d * .29), inSet = on && k >= lo && k < hi;
                                    const cross = i >= 3 && k >= first && k < first + suspect, refuse = j === 1 && i >= 3 && k >= q - honest && k < q;
                                    return _jsxs("g", { "key": k, children: [!!k && _jsx(Guide, { "x": X(k), "u": X(k), "y": v - r, "v": v + r, "color": paper, "width": 2, "dash": false }), !inSet ? _jsx("circle", { "cx": z, "cy": v, "r": 2, "fill": faint }) : cross ? _jsx("path", { "d": 'M' + (z - a) + ' ' + (v - a) + 'l' + 2 * a + ' ' + 2 * a + 'm0 -' + 2 * a + 'l-' + 2 * a + ' ' + 2 * a, "stroke": warm, "strokeWidth": 2.8, "strokeLinecap": "round" }) : refuse ? _jsx("circle", { "cx": z, "cy": v, "r": a, "stroke": teal, "fill": "none", "strokeWidth": 2.3 }) : _jsx("path", { "d": 'M' + (z - a) + ' ' + v + 'l' + a * .7 + ' ' + a * .7 + 'l' + a * 1.4 + ' -' + a * 1.6, "stroke": tone, "fill": "none", "strokeWidth": 2.5, "strokeLinecap": "round" })] });
                                })] }), _jsx(Tap, { "x": (X(0) + X(n)) / 2, "y": v, "w": n * d, "h": 2 * r + 8, "control": "time", "value": j + 1, "label": j ? zh ? '查看最少重合' : 'Show least overlap' : firstLabel })] });
            }), _jsx(Label, { "x": w / 2, "y": y, "width": w - 18, "size": 17, "strong": true, "id": "intersection", "text": i < 2 ? i ? firstLabel : zh ? '两组相反提议，同一列是同一台' : 'Two proposals · same column, same voter' : shared }), i >= 3 ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": y + (compact ? 31 : 27), "width": w - 12, "text": honestLabel, "id": "certain", "size": 18, "tone": col, "strong": true }), _jsx(Tap, { "x": w / 2, "y": y + (compact ? 25 : 21), "w": w - 36, "h": 30, "control": "time", "value": 3, "label": zh ? '扣除可能的双投者' : 'Exclude possible double votes' })] }) : _jsx(Label, { "x": w / 2, "y": y + 30, "width": w - 16, "size": 17, "tone": muted, "text": i === 2 ?
                    (zh ? '把可能双投的节点放进重合处' : 'Place potential double voters in the overlap') :
                    (zh ? '每组都需要 q 票' : 'Each group needs q votes') }), i === 4 ? _jsxs("g", { children: [_jsx(Guide, { "x": x, "y": y3 - 13, "u": X(n), "v": y3 - 13, "color": faint, "width": 8, "dash": false }), _jsx(Guide, { "x": x, "y": y3 - 13, "u": X(count), "v": y3 - 13, "color": live ? teal : warm, "width": 8, "dash": false }), _jsx(Guide, { "x": X(q), "u": X(q), "y": y3 - 24, "v": y3 - 3, "color": ink, "width": 2.4, "dash": false }), _jsx(Label, { "x": w / 2, "y": y3 + 18, "width": w - 8, "size": 17, "text": (zh ? '故障沉默\u3000剩 ' : 'Silent faults leave ') + count +
                            (live ? ' ≥ ' : ' < ') + q + (zh ? live ? '\u3000够票' : '\u3000缺票' : live ? '\u3000enough' : '\u3000short'), "id": "silent", "tone": live ? teal : warm, "strong": true })] }) : _jsx("g", { children: _jsx(Label, { "x": w / 2, "y": y3 + 9, "width": w - 16, "size": 17, "tone": i === 3 ? col : muted, "id": "meaning", "text": i === 3 ? (honest ? blocked : risk) : detail ? (zh ? '× 可能双投\u3000○ 拒绝第二票' : '× possible double vote\u3000○ refuses') : (zh ? '条长按票数比例绘制' : 'Length is proportional to votes') }) }), _jsx(Options, { "x": w * .14, "y": h - 61, "w": w * .72, "control": "extra", "items": ['3f', '3f + 1'], "selected": p.extra!, "at": i === 3 ? 'keep' : 'end' }), _jsx(Options, { "x": 0, "y": h - 18, "w": w, "control": "rule", "items": zh ? ['过半', 'n − f', '全票'] : ['Majority', 'n − f', 'All'], "selected": p.rule! })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */