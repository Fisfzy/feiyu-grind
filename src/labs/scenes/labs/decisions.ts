// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/decisions.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {cellFilm,gateFilm} from "../../../core/model/lecture/labs/decisions.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Game,Star} from "./c94-search.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,mix,Options,ramp,Tap,Tile} from "./step-paper.js";
function Cells({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), track = cellFilm.at(p, t), a = track.now, n = p.size!, count = p.writes!;
    const left = compact ? 79 : 115, d = (w - left - 12) / 8, X = (i: number) => left + (i + .5) * d, edge = X(n - .5);
    const top = compact ? 143 : 110, bottom = compact ? 233 : 180, handle = bottom + 34;
    const last = zh ? '最后下标 ' : 'Last index ', title = (zh ? '长度 ' : 'Size ') + n + '\u3000' + last + (n - 1) + '\u3000' + (zh ? '计划 ' : 'Planned ') + count;
    const current = a.i - 1, where = a.i ? (zh ? '第 ' + a.i + ' 次写 → 下标 ' : 'Write ' + a.i + ' → index ') + current +
        '\u3000' + current + (current < n ? ' < ' : ' ≥ ') + n : (zh ? '框外的圆点表示别处' : 'Dots outside stand for unrelated data');
    const message = (zh ? '有效 ' : 'Inside ') + a.inside + (zh ? '\u3000纸上越界 ' : '\u3000Outside ') + a.cross + '\u3000' +
        (a.stopped ? zh ? '落笔前已拦住' : 'Stopped before write' : zh ? '未拦截' : 'Not stopped');
    const pointer = mix(current, track.next.i - 1, ramp(track.f)), bounds = pointer >= n ? warm : blue;
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": 24, "width": w - 18, "text": title, "strong": true, "size": 18 }), _jsx(Label, { "x": w / 2, "y": compact ? 61 : 50, "width": w - 14, "text": where, "tone": a.i > n ? warm : blue, "size": 17, "id": "index" }), seq(8).map(i => _jsx(Tag, { "key": i, "x": X(i), "y": top - 31, "color": i < n ? blue : muted, "size": 17, "strong": current === i, children: i })), _jsx(Tag, { "x": left / 2, "y": top - 31, "color": muted, "size": 16, children: zh ? '下标' : 'Index' }), a.i > 0 && _jsx("rect", { "x": X(pointer) - d / 2 + 1, "y": top - 22, "width": d - 2, "height": pointer > n ? 44 : bottom - top + 44, "fill": bounds, "fillOpacity": .09, "rx": 5 }), [0, 1].map(j => {
                const row = cellFilm.at({ ...p, check: j }, t).now, y = j ? bottom : top, active = p.check === j;
                const name = j ? zh ? '先查' : 'Check' : zh ? '纸上写' : 'Trace';
                const detail = row.stopped ? zh ? '已拦住' : 'Stopped' : row.cross ? zh ? '越界' : 'Outside' : row.i ? zh ? '框内' : 'Inside' : zh ? '待写' : 'Ready';
                const tone = row.stopped ? teal : row.cross ? warm : muted;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": left / 2, "y": y - 3, "width": left - 8, "text": name, "size": 16, "tone": active ? blue : muted, "strong": active }), _jsx(Label, { "x": left / 2, "y": y + 17, "width": left - 8, "text": detail, "size": 16, "tone": tone, "strong": !!row.cross || row.stopped }), _jsx("rect", { "x": left - 2, "y": y - 23, "width": n * d + 2, "height": 46, "rx": 6, "fill": "none", "stroke": blue, "strokeWidth": active ? 2.6 : 1.5 }), seq(8).map(i => {
                            const out = i >= n, written = i < row.inside + row.cross, focus = i === row.i - 1;
                            const symbol = written ? out ? '×' : '✓' : out ? '●' : '·';
                            const word = name + ' ' + i + (out ? zh ? ' 框外' : ' outside' : zh ? ' 框内' : ' inside') + ' ' + symbol;
                            return _jsx(Tile, { "key": i, "x": X(i), "y": y, "w": d - 6, "h": 36, "value": symbol, "word": word, "id": (active ? 'slot' : 'compare') + i, "tone": out ? written ? warm : row.stopped && focus ? teal : muted : teal, "dash": out, "lit": focus, "size": 19 });
                        }), row.stopped && _jsx(Guide, { "x": edge + 4, "u": edge + 4, "y": y - 17, "v": y + 17, "color": teal, "width": 3.2, "dash": false })] });
            }), _jsx(Guide, { "x": edge, "y": top - 49, "u": edge, "v": handle, "color": warm, "dash": false, "width": 2.5 }), _jsx("path", { "d": 'M' + edge + ' ' + handle + 'l7 7-7 7-7-7Z', "fill": warm }), _jsx("path", { "d": 'M' + left + ' ' + (handle + 14) + 'v8h' + (d * count) + 'v-8', "stroke": ink, "strokeWidth": 1.6, "fill": "none" }), seq(8).map(i => _jsx(Tap, { "key": i, "x": X(i), "y": (top + bottom) / 2, "w": d, "h": bottom - top + 43, "control": "writes", "value": i + 1, "label": (zh ? '写到下标 ' : 'Write through index ') + i })), _jsx(Drag, { "cx": edge, "cy": handle + 7, "control": "size", "value": x => (x - left) / d, "fixed": true, "at": "end", "label": zh ? '拖动数组边界' : 'Drag array boundary' }), _jsx(Label, { "x": w / 2, "y": h - 53, "width": w - 16, "text": message, "tone": a.cross ? warm : teal, "strong": true, "size": 17, "id": "effect" }), _jsx(Options, { "x": 0, "y": h - 17, "w": w, "control": "check", "selected": p.check!, "items": zh ? ['纸上继续', '写前检查'] : ['Paper trace', 'Check first'] })] });
}
function Origin({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), k = p.origin!, a = gateFilm.at(p, t).now;
    const labels = zh ? ['协议', '主机', '端口', '路径'] : ['Scheme', 'Host', 'Port', 'Path'];
    const x = (j: number) => w * (j + .5) / 4, from = ['https', 'a.test', '443', '/m'];
    const to = [k === 1 ? 'http' : 'https', k === 2 ? 'b.test' : 'a.test', k === 1 ? '80' : k === 3 ? '8443' : '443', k === 0 ? '/n' : '/m'];
    const y = compact ? 152 : 118, dy = compact ? 78 : 63;
    return _jsxs("g", { children: [from.map((s, j) => {
                const u = x(j), same = to[j] === s, compared = a.i > 0 && j < 3, c = compared ? same ? teal : warm : muted;
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": u, "y": y - 31, "text": labels[j]!, "width": w * .23, "size": 16, "tone": j < 3 ? ink : muted }), _jsx(Tile, { "x": u, "y": y, "w": w * .23, "h": 33, "id": 'from' + j, "word": labels[j] + ' ' + s, "value": s, "size": 17, "tone": j === 3 ? muted : blue }), _jsx(Tag, { "x": u, "y": y + dy / 2 + 6, "color": c, "size": 17, "strong": true, children: j === 3 ? '·' : !a.i ? '?' : same ? '=' : '≠' }), _jsx(Tile, { "x": u, "y": y + dy, "w": w * .23, "h": 33, "id": 'to' + j, "word": labels[j] + ' ' + to[j], "value": to[j]!, "size": 17, "tone": c, "lit": compared && !same, "dash": j === 3 })] });
            }), _jsx("path", { "d": 'M10 ' + (y + dy + 23) + 'v6H' + (w * .75 - 10) + 'v-6', "stroke": a.i && !a.accepted ? warm : blue, "strokeWidth": 2, "fill": "none" }), _jsx(Label, { "x": w * .375, "y": y + dy + 51, "width": w * .71, "text": zh ? '这三项决定源' : 'These three define the origin', "tone": muted, "size": 16 }), _jsx(Label, { "x": w * .875, "y": y + dy + 51, "width": w * .238, "text": zh ? '不参与' : 'Ignored', "tone": muted, "size": 16 })] });
}
function Handling({ p, t, compact, zh }: SceneProps) {
    const { w, h } = space(compact), k = p.kind!, z = zh ? 0 : 1, a = gateFilm.at(p, t).now;
    const y = compact ? 117 : 90, v = compact ? 209 : 161, end = compact ? 286 : 221;
    const cookie = k === 2, source = cookie ? (zh ? '登录态 ✓\u3000防伪凭证 ×' : 'Cookie ✓\u3000CSRF token ×') :
        k === 1 ? (zh ? '留言' : 'Comment') : (zh ? '查询词' : 'Search term');
    const rules = zh ? [['标记解析器', '文本节点'], ['只查登录态', '再查凭证'], ['语句拼接', '参数槽']] :
        [['Markup parser', 'Text node'], ['Cookie only', 'Require token'], ['Concatenation', 'Value slot']];
    return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": y + 5, "width": w - 18, "text": source, "size": 18, "strong": true, "tone": blue, "id": "from" }), [0, 1].map(j => {
                const row = gateFilm.at({ ...p, safe: j }, t).now, active = p.safe === j, x = w * (j ? .75 : .25), rule = rules[k - 1]![j]!;
                const col = a.i ? j ? teal : warm : muted, tone = a.i === 2 ? col : muted, stop = cookie && j === 1;
                const token = k === 1 ? zh ? '留言' : 'Text' : zh ? '词' : 'Term', structure = zh ? '结构' : 'Syntax', s = w * .195;
                const effect = cookie ? stop ? zh ? '偏好不变' : 'Unchanged' : zh ? '偏好被改' : 'Changed' :
                    j ? zh ? '结构固定' : 'Fixed structure' : zh ? '结构可变' : 'Structure at risk';
                return _jsxs("g", { "key": j, ...spot('route' + j, rule + ' ' + row.result[z]), children: [_jsx(Guide, { "x": w / 2, "y": y + 16, "u": x, "v": y + 16, "color": a.i ? blue : faint, "dash": false, "width": 2 }), _jsx(Arrow, { "x1": x, "y1": y + 16, "x2": x, "y2": v - 31, "color": a.i ? blue : faint, "width": 2 }), cookie ? _jsxs("g", { children: [_jsx("rect", { "x": x - s, "y": v - 24, "width": 2 * s, "height": 43, "rx": 6, "fill": col, "fillOpacity": active ? .13 : .03, "stroke": col, "strokeWidth": active ? 2.5 : 1.3, "strokeDasharray": active ? undefined : '4 4' }), _jsx(Label, { "x": x, "y": v + 4, "width": 2 * s - 8, "text": rule, "tone": col, "size": 17, "strong": active }), stop ? _jsx(Guide, { "x": x - 26, "y": v + 27, "u": x + 26, "v": v + 27, "color": tone, "width": 4, "dash": false }) : _jsx(Arrow, { "x1": x, "y1": v + 21, "x2": x, "y2": end - 19, "color": tone, "width": 2 })] }) : _jsxs("g", { children: [_jsx(Label, { "x": x, "y": v - 11, "width": w * .46, "text": rule, "size": 17, "strong": active, "tone": col }), _jsx("rect", { "x": x - s, "y": v, "width": 2 * s, "height": 34, "rx": 4, "fill": j ? paper : col, "fillOpacity": j ? 1 : .09, "stroke": col, "strokeWidth": 1.7 }), _jsx(Label, { "x": x - s / 2, "y": v + 23, "width": s - 4, "text": structure, "size": 16, "tone": ink }), j === 1 && _jsx("rect", { "x": x + 4, "y": v + 3, "width": s - 8, "height": 28, "fill": blue, "fillOpacity": .12, "stroke": blue, "strokeDasharray": "4 3" }), _jsx(Label, { "x": x + s / 2, "y": v + 23, "width": s - 10, "text": token, "size": 16, "tone": j ? blue : ink, "strong": !!j })] }), _jsx(Label, { "x": x, "y": end + 6, "width": w * .477, "text": a.i === 2 ? effect : '…', "tone": tone, "size": 16, "strong": active })] });
            })] });
}
function Trust(props: SceneProps) {
    const { p, t, compact, zh } = props, { w, h } = space(compact), a = gateFilm.at(p, t).now, k = p.kind!, j = zh ? 0 : 1;
    const options = zh ? [['直接解析', '仅显示文字'], ['只看登录态', '查防伪凭证'], ['拼接语句', '绑定参数']] :
        [['Parse', 'Plain text'], ['Cookie only', 'Check token'], ['Concatenate', 'Bind']];
    const result = a.result[j];
    return _jsxs("g", { children: [_jsx(Options, { "x": 0, "y": 28, "w": w, "items": zh ? ['同源', 'XSS', 'CSRF', 'SQL 注入'] : ['Origin', 'XSS', 'CSRF', 'SQL'], "control": "kind", "selected": k }), _jsx(Label, { "x": w / 2, "y": compact ? 74 : 59, "width": w - 15, "text": a.action[j], "tone": muted, "size": 16, "id": "action" }), k ? _jsx(Handling, { ...props }) : _jsx(Origin, { ...props }), _jsx(Label, { "x": w / 2, "y": h - 53, "width": w - 22, "text": result, "tone": a.i < 2 ? muted : a.accepted ? teal : k === 0 ? ink : warm, "strong": true, "size": 18, "id": "result" }), k === 0 ? _jsx(Options, { "x": 0, "y": h - 17, "w": w, "items": zh ? ['路径', '协议', '主机', '端口'] : ['Path', 'Scheme', 'Host', 'Port'], "control": "origin", "selected": p.origin! }) : _jsx(Options, { "x": 0, "y": h - 17, "w": w, "items": options[k - 1]!, "control": "safe", "selected": p.safe! })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { guardcells: Cells, trustboundary: Trust, astar: Star, minimax: Game };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */