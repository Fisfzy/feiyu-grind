// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/topology-edges.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {edgeID,flows,lanes,party} from "../../../core/model/lecture/labs/topology-edges.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Arrow,blue,faint,Guide,ink,muted,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Label,Options,Tap,Tile} from "./step-paper.js";
const name = (i: number) => String.fromCharCode(65 + i);
export function Party({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = party(p), r = compact ? 85 : 76, cx = w * .325, cy = h * .453;
    const X = (i: number) => cx + r * Math.sin(2 * Math.PI * i / a.n), Y = (i: number) => cy - r * Math.cos(2 * Math.PI * i / a.n);
    const main = a.major.slice(0, 3), summary = t < 4 ? (zh ? '找同色三角形' : 'Find a triangle') : (zh ? '同色三角形 ' : 'Triangles ') + a.triangles.length;
    const side = w * .796, W = w * .38;
    const witness = t === 4 ? a.witness : main;
    const proofX = (i: number) => side + (i === 0 ? 0 : i === 1 ? -1 : 1) * W * .27;
    const proofY = (i: number) => h * (i ? .632 : .497);
    return _jsxs("g", { children: [_jsx(Options, { "control": "six", "x": w * .125, "y": 26, "w": w * .75, "selected": p.six!, "items": zh ? ['5 人', '6 人'] : ['Five', 'Six'] }), a.edges.map(({ a: u, b: v, red, index }) => {
                const on = t < 1 || t >= 4 ? a.witness.includes(u) && a.witness.includes(v) && t === 4 :
                    t < 2 ? u === a.v || v === a.v : [...main, a.v].includes(u) && [...main, a.v].includes(v);
                const word = name(u) + name(v) + (red ? zh ? ' 实线' : ' solid' : zh ? ' 虚线' : ' dashed');
                return _jsx("g", { "opacity": on ? 1 : t < 1 ? .84 : .29, "key": index, ...spot('edge' + index, word), children: _jsx(Guide, { "x": X(u), "y": Y(u), "u": X(v), "v": Y(v), "width": on ? 4 : 2, "color": red ? warm : blue, "dash": !red }) });
            }), seq(a.n).map(i => {
                const x = X(i), y = Y(i);
                return _jsxs("g", { "key": i, children: [_jsx(Tile, { "x": x, "y": y, "round": true, "w": 35, "h": 35, "value": name(i), "lit": i === a.v, "tone": i === a.v ? teal : ink, "id": 'node' + i, "word": name(i) }), _jsx(Tap, { "x": x, "y": y, "w": 49, "label": name(i), "control": "pivot", "value": i === 5 ? 0 : i + 1, "at": "keep" })] });
            }), _jsx(Label, { "x": side, "y": h * .207, "width": W, "text": name(a.v) + (zh ? ' 的邻居' : ' neighbors'), "size": 17 }), [a.friends, a.others].map((v, i) => {
                const y = h * (.284 + .074 * i), x = side - W * .4;
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": x, "y": y - 5, "u": x + 26, "v": y - 5, "color": i ? blue : warm, "dash": !!i, "width": 3 }), _jsx(Label, { "x": side + 18, "y": y, "width": W - 46, "text": v.length ? v.map(name).join(' ') : '∅', "size": 18, "tone": i ? blue : warm })] });
            }), t >= 2 && witness.length === 3 && _jsxs("g", { children: [witness.map((v, i) => {
                        const j = (i + 1) % 3, red = a.red(v, witness[j]!);
                        return _jsx(Guide, { "key": i, "x": proofX(i), "y": proofY(i), "u": proofX(j), "v": proofY(j), "color": red ? warm : blue, "dash": !red, "width": 3 });
                    }), witness.map((v, i) => _jsx(Tile, { "key": v, "x": proofX(i), "y": proofY(i), "w": 26, "h": 26, "round": true, "value": name(v), "tone": v === a.v ? teal : ink, "lit": v === a.v, "id": 'proof' + v, "word": name(v) }))] }), _jsx(Label, { "x": side, "y": h * .423, "width": W, "text": (zh ? '同类对 ' : 'Pairs ') + a.friends.length * (a.friends.length - 1) / 2 + ' + ' + a.others.length * (a.others.length - 1) / 2 + ' = ' + a.same, "size": 16, "tone": muted }), _jsx(Label, { "x": side, "y": h * .753, "width": W, "text": summary, "size": 18, "strong": true, "id": "tri" }), a.around.map((i, j) => {
                const x = (j + .5) * w / a.around.length, y = h - 36, c = a.red(a.v, i) ? warm : blue, k = edgeID(a.v, i);
                const text = name(a.v) + name(i);
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": x - 19, "y": y - 11, "u": x + 19, "v": y - 11, "color": c, "dash": !a.red(a.v, i), "width": 3 }), _jsx(Tag, { "x": x, "y": y + 14, "size": 18, "color": c, children: text }), _jsx(Tap, { "x": x, "y": y, "w": w / a.around.length, "h": 54, "control": "pattern", "value": p.pattern! ^ (1 << k), "label": (zh ? '换色 ' : 'Switch ') + text })] });
            })] });
}
export function Flow({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), a = flows(p, t), end = t === 5, route = a.last?.path ?? [];
    const ys = [h * .463, 76, h - 99, h * .463], xs = [38, w * .5, w * .5, w - 38], names = ['S', 'A', 'B', 'T'];
    const previous = flows(p, Math.max(0, a.stage - 1));
    const capacity = Math.max(1, ...a.cap, ...(counterpart ? flows(counterpart, t).cap : []));
    const cutX = (i: number) => w * (a.cut.S[i] ? .833 : .167), middle = h * .463;
    const desc = end ? (zh ? '最小割 ' : 'Min cut ') + clean(a.cut.size) : (a.last ? (route.includes(-5) ? 'S → B → A → T' : route.map(j => names[lanes[j - 1]![0]]).join(' → ') + ' → T') + '   +' + clean(a.last.add) : zh ? '流量 / 容量' : 'Flow / capacity');
    return _jsxs("g", { children: [_jsx(Options, { "x": 18, "y": 24, "w": w - 36, "items": zh ? ['先直走', '先过中间'] : ['Direct first', 'Cross first'], "selected": p.cross!, "control": "cross" }), end && _jsx("path", { "d": `M${cutX(1)} 51V${middle - 49}L${cutX(2)} ${middle + 49}V${h - 71}`, "stroke": warm, "strokeWidth": 2.2, "strokeDasharray": "5 5", "fill": "none", ...spot('cut', zh ? '分开源点与汇点' : 'Cut separating S and T') }), lanes.map(([u, v], i) => {
                const rev = !end && route.includes(-i - 1), on = end ? a.cut.edges[i] : route.includes(i + 1) || rev;
                const dx = xs[v]! - xs[u]!, dy = ys[v]! - ys[u]!, d = Math.hypot(dx, dy), sign = rev ? -1 : 1;
                const from = rev ? v : u, to = rev ? u : v, x1 = xs[from]! + sign * dx * 21 / d, y1 = ys[from]! + sign * dy * 21 / d;
                const x2 = xs[to]! - sign * dx * 21 / d, y2 = ys[to]! - sign * dy * 21 / d;
                const x = (x1 + x2) / 2 + (i === 4 ? 53 : 0), y = (y1 + y2) / 2 + (i === 4 ? 0 : dy * (i > 1 ? -1 : 1) > 0 ? 47 : -48);
                const color = on ? end ? warm : !a.last?.add ? muted : rev ? warm : blue : muted, key = ['sa', 'sb', 'at', 'bt', 'ab'][i]!;
                const word = (i === 4 ? 'AB ' : '') + clean(a.values[i]!) + ' / ' + clean(a.cap[i]!);
                return _jsxs("g", { "key": i, children: [_jsx(Arrow, { "x1": x1, "y1": y1, "x2": x2, "y2": y2, "dashed": rev, "color": color, "width": on ? 3.6 : 1.85 }), _jsx(Label, { "x": x, "y": y + 5, "width": 84, "text": word, "tone": color, "size": 17, "strong": !!on }), a.cap[i]! > 0 && _jsx(Guide, { "x": x - 35, "y": y + 13, "u": x - 35 + 70 * a.cap[i]! / capacity, "v": y + 13, "color": faint, "width": 5, "dash": false }), a.values[i]! > 0 && _jsx(Guide, { "x": x - 35, "y": y + 13, "u": x - 35 + 70 * a.values[i]! / capacity, "v": y + 13, "color": teal, "width": 5, "dash": false }), rev && previous.values[i] !== a.values[i] && _jsx(Guide, { "x": x - 35 + 70 * a.values[i]! / capacity, "y": y + 13, "u": x - 35 + 70 * previous.values[i]! / capacity, "v": y + 13, "color": warm, "width": 4 }), _jsx("g", { ...spot(key, names[u] + ' → ' + names[v] + '  ' + word), children: _jsx(Tap, { "x": x, "y": y, "w": 85, "h": 42, "control": key, "value": Math.min(1e9, a.cap[i]! + 1), "label": key.toUpperCase() + ' +1', "at": "keep" }) })] });
            }), names.map((v, i) => _jsx(Tile, { "x": xs[i]!, "y": ys[i]!, "value": v, "id": 'node' + i, "key": i, "round": true, "w": 40, "h": 40, "tone": end ? a.cut.S[i] ? teal : warm : i === 0 || i === 3 ? blue : ink, "lit": end && a.cut.S[i]!, "word": v })), !end && route.includes(-5) && _jsx(Label, { "x": w * .33, "y": middle + 6, "size": 17, "width": w * .29, "text": (zh ? '撤回 ' : 'Undo ') + clean(previous.values[4]! - a.values[4]!), "tone": warm }), _jsx(Guide, { "x": 20, "y": h - 64, "u": w - 20, "v": h - 64, "dash": false, "color": faint }), _jsx(Label, { "x": w * .31, "y": h - 39, "width": w * .59, "text": desc, "size": 18, "tone": end ? warm : muted }), _jsx(Label, { "x": w * .79, "y": h - 39, "width": w * .39, "text": (zh ? '总流量 ' : 'Flow ') + clean(a.total), "size": 19, "tone": teal, "strong": true, "id": "total" }), !end && _jsx(Label, { "x": w / 2, "y": h - 11, "width": w - 14, "tone": muted, "size": 15, "text": zh ? '绿条为流量，灰底为容量' : 'Green = flow · gray track = capacity' }), end && _jsx(Label, { "x": w / 2, "y": h - 11, "width": w - 18, "text": (zh ? '四种割  ' : 'Cuts  ') + a.cuts.map(c => clean(c.size)).join('   ·   '), "tone": muted, "size": 16 })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */