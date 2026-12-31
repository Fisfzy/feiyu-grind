// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/messaging.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {buckets,deliveries,deliveryFilm,shuffleFilm} from "../../../core/model/lecture/labs/messaging.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Blocks,Digest,Keys} from "./c94-checks.js";
import {amber,Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
// Each column is one attempt. The three events in it stay independently seekable.
function Delivery({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), history = deliveries(p), { now: a, i } = deliveryFilm.at(p, t);
    const tries = p.lost! + 1, columns = Math.max(tries, (counterpart?.lost ?? 0) + 1);
    const cap = Math.max(tries * p.amount!, ((counterpart?.lost ?? 0) + 1) * (counterpart?.amount ?? 0));
    const l = compact ? 76 : 111, d = (w - l - 10) / columns, X = (j: number) => l + (j + .5) * d;
    const base = compact ? 285 : 209, high = compact ? 176 : 141, Y = (v: number) => base - v * (base - high) / cap;
    const levels = compact ? [60, 100, 140] : [47, 80, 112];
    const labels = zh ? ['编号', '加分', '确认'] : ['ID', 'Credit', 'ACK'];
    const register = p.once ? (a.entries ? zh ? '#17 和积分已一起提交' : '#17 and points committed together' :
        zh ? '已处理的编号为空' : 'No ID recorded yet') : (zh ? '不记编号，收到一次就加一次' : 'No ID stored · apply every delivery');
    const status = (zh ? '消息 #17\u3000+' : 'Event #17\u3000+') + p.amount;
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .28, "y": 21, "width": w * .54, "text": status, "id": "event", "tone": blue, "strong": true, "size": 18 }), _jsx(Label, { "x": w * .77, "y": 21, "width": w * .44, "text": a.phase[zh ? 0 : 1], "id": "phase", "tone": a.ack ? teal : ink, "size": 17, "strong": true }), levels.map((v, k) => _jsx(Label, { "key": v, "x": l / 2, "y": v + 6, "width": l - 6, "size": 16, "tone": muted, "text": labels[k]! })), [cap, 0].map(n => _jsxs("g", { "key": n, children: [_jsx(Label, { "x": l / 2, "y": Y(n) + 5, "width": l - 7, "text": String(n), "size": 16, "tone": muted }), _jsx(Guide, { "x": l, "u": w - 10, "y": Y(n), "v": Y(n), "color": faint, "dash": n !== 0 })] })), _jsx(Label, { "x": l / 2, "y": (base + high) / 2 + 5, "width": l - 5, "size": 16, "text": zh ? '积分' : 'Points', "tone": teal }), seq(tries).map(j => {
                const from = 3 * j, x = X(j), written = i >= from + 2, complete = i >= from + 3;
                const prior = history[from]!, saved = history[from + 2]!, last = history[from + 3]!;
                const added = saved.applied > prior.applied, tone = added && prior.applied ? warm : teal;
                const delta = added ? (d < 62 && p.amount! >= 100 ? '+' : '+' + p.amount) : '0';
                const short = d < 45;
                const words = [short ? '17' : '#17', short && added && p.amount! < 100 ? String(p.amount) : delta, last.ack ? '✓' : '×'], colors = [blue, tone, last.ack ? teal : warm];
                const current = i > from && i <= from + 3;
                return _jsxs("g", { "key": j, children: [current && _jsx("rect", { "x": x - d * .46, "y": levels[0]! - 15, "width": d * .92, "height": base - levels[0]! + 24, "fill": blue, "fillOpacity": .065, "rx": 6 }), levels.map((v, k) => {
                            const pos = from + k + 1, on = i >= pos, phase = history[pos]!.phase[zh ? 0 : 1];
                            const label = (zh ? '投递 ' : 'Delivery ') + (j + 1) + ' · ' + phase;
                            return _jsxs("g", { "key": k, children: [k === 0 && _jsx("rect", { "x": x - Math.min(30, d * .405), "y": v - 14, "width": Math.min(60, d * .81), "height": 28, "stroke": on ? blue : faint, "fill": paper, "strokeDasharray": j ? '4 3' : undefined, "rx": 5 }), _jsx(Label, { "x": x, "y": v + 6, "width": d - 3, "text": on ? words[k]! : '·', "size": k === 2 ? 21 : 17, "strong": on, "id": ['attempt', 'credit', 'ack'][k] + String(j), "tone": on ? colors[k]! : muted }), _jsx(Tap, { "x": x, "y": v, "w": d, "h": compact ? 37 : 31, "control": "time", "value": pos, "label": label })] });
                        }), written && _jsxs("g", { ...spot('level' + j, (zh ? '写后积分 ' : 'Points after handling ') + saved.balance), children: [_jsx("path", { "d": 'M' + (x - d / 2) + ' ' + Y(prior.balance) + 'H' + x + 'V' + Y(saved.balance) + (complete ? 'h' + d / 2 : ''), "fill": "none", "stroke": tone, "strokeWidth": 3.1 }), _jsx("circle", { "cx": x, "cy": Y(saved.balance), "r": 5.5, "fill": added ? tone : paper, "stroke": tone, "strokeWidth": 2.3 })] })] });
            }), _jsx(Label, { "x": w * .17, "y": h - 82, "width": w * .33, "size": 17, "text": (zh ? '投递 ' : 'Deliveries ') + a.delivered, "id": "times", "tone": blue, "strong": true }), _jsx(Label, { "x": w * .486, "y": h - 82, "width": w * .29, "size": 17, "text": (zh ? '加分次数 ' : 'Credits ') + a.applied, "id": "applied", "strong": true }), _jsx(Label, { "x": w * .82, "y": h - 82, "width": w * .35, "size": 18, "text": (zh ? '积分 ' : 'Points ') + a.balance, "id": "balance", "tone": a.applied > 1 ? warm : teal, "strong": true }), _jsx(Label, { "x": w / 2, "y": h - 52, "width": w - 14, "size": 17, "text": register, "tone": muted, "id": "ids" }), _jsx(Options, { "x": 0, "y": h - 17, "w": w, "control": "once", "selected": p.once!, "items": zh ? ['每次都加', '按编号去重'] : ['Every delivery', 'Deduplicate'] })] });
}
// Partitions sit left to right as in the lesson. Their elapsed time shares
// the same origin and unit, including the serial work above the peak.
function Shuffle({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), { i } = shuffleFilm.at(p, t), a = buckets(p, Math.min(i, 4));
    const peak = Math.max(...a.loads), tail = i === 6 ? a.tail : 0, elapsed = i < 5 ? 0 : peak + tail;
    const span = (q: typeof p) => Math.max(buckets(q).full, buckets({ ...q, workers: 2, split: 0 }).full);
    const ceiling = Math.max(1, span(p), counterpart ? span(counterpart) : 0);
    const top = compact ? 86 : 75, base = compact ? 277 : 204, unit = (base - top) / ceiling;
    const left = ceiling > 9999 ? 60 : 34, end = w - (compact ? 82 : 106), step = (end - left) / a.loads.length;
    const X = (j: number) => left + (j + .5) * step, Y = (n: number) => base - unit * n;
    const wide = Math.min(step * .76, compact ? 81 : 112), clock = (end + w) / 2, track = compact ? 36 : 50;
    const colors = [blue, teal, amber, warm], keys = 'ABCD', route = a.cells[i - 1];
    const stops = route?.flatMap((v, j) => v ? [X(j)] : []) ?? [], source = w * (i - .5) / 4;
    const cost = i < 5 ? (zh ? '分发中\u3000最大负载 ' : 'Routing · max load ') + peak + (zh ? '\u3000耗时 0' : '\u3000Time 0') :
        i === 5 && a.tail ? (zh ? '首轮耗时 ' : 'First round ') + peak + (zh ? '\u3000还要合并' : '\u3000merge pending') :
            tail ? (zh ? '最慢 ' : 'Peak ') + peak + (zh ? ' + 合并 ' : ' + merge ') + tail + ' = ' + a.full :
                (zh ? '耗时取最慢一区的负载 ' : 'Time follows the busiest partition · ') + peak;
    return _jsxs("g", { children: [a.keys.map((n, j) => {
                const x = w * (j + .5) / 4, on = i === j + 1, k = keys[j]!, tone = colors[j]!, word = k + ' × ' + n;
                return _jsxs("g", { "key": j, children: [_jsx("rect", { "x": x - w * .112, "y": 5, "width": w * .224, "height": 30, "rx": 6, "fill": tone, "fillOpacity": on ? .34 : .1, "stroke": tone, "strokeWidth": on ? 2.2 : 1.3, "strokeDasharray": i <= j ? '4 3' : undefined }), _jsx(Label, { "x": x, "y": 26, "width": w * .216, "text": word, "id": 'key' + j, "size": 17, "strong": on }), _jsx(Tap, { "x": x, "y": 20, "h": 39, "w": w / 4, "label": (zh ? '分发 ' : 'Route ') + k, "control": "time", "value": j + 1 })] });
            }), stops.length > 0 ? _jsxs("g", { children: [_jsx("path", { "d": 'M' + source + ' 36V54M' + Math.min(...stops, source) + ' 54H' + Math.max(...stops, source), "stroke": colors[i - 1], "fill": "none", "strokeWidth": 2 }), route?.map((v, j) => v > 0 ? _jsx(Arrow, { "key": j, "x1": X(j), "x2": X(j), "y1": 53, "y2": Y(a.loads[j]!) - 4, "color": colors[i - 1]!, "width": 2 }) : null)] }) : _jsx(Label, { "x": w / 2, "y": 60, "width": w - 14, "text": zh ? '每条记录占 1 个工作单位' : 'One unit of work per record', "size": 16, "tone": muted }), [0, ceiling].map(v => _jsxs("g", { "key": v, children: [_jsx(Label, { "x": left / 2, "y": Y(v) + 5, "width": left - 5, "text": String(v), "tone": muted, "size": 16 }), _jsx(Guide, { "x": left, "u": clock + track / 2, "y": Y(v), "v": Y(v), "color": v ? faint : muted, "dash": v > 0 })] })), peak > 0 && _jsx(Guide, { "x": left, "u": clock + track / 2, "y": Y(peak), "v": Y(peak), "color": blue, "width": 1.6 }), a.loads.map((v, j) => {
                const x = X(j), hot = v === peak && v > 0, label = a.cells.map((row, k) => keys[k] + ' ' + row[j]).join(' + ');
                return _jsxs("g", { "key": j, ...spot('worker' + j, 'R' + j + ' = ' + label + ' = ' + v), children: [a.cells.map((row, k) => {
                            const n = row[j]!, before = a.cells.slice(0, k).reduce((sum, z) => sum + z[j]!, 0);
                            if (!n)
                                return null;
                            const y = Y(before + n), d = unit * n, on = i === k + 1;
                            return _jsxs("g", { "key": k, children: [_jsx("rect", { "x": x - wide / 2, "y": y, "width": wide, "height": d, "fill": paper }), _jsx("rect", { "x": x - wide / 2, "y": y, "width": wide, "height": d, "fill": colors[k]!, "fillOpacity": on ? .55 : .26, "stroke": on ? ink : colors[k]!, "strokeWidth": on ? 1.8 : 1 }), unit >= 7 && seq(n - 1).map(m => _jsx(Guide, { "key": m, "x": x - wide / 2, "u": x + wide / 2, "y": y + (m + 1) * unit, "v": y + (m + 1) * unit, "color": paper, "width": 1.7, "dash": false })), d >= 16 && _jsx(Label, { "x": x, "y": y + d / 2 + 5, "width": wide - 3, "size": 16, "text": keys[k]! + (wide > 43 ? ' ' + n : ''), "strong": on })] });
                        }), _jsx(Label, { "x": x, "y": base + 19, "width": step - 3, "text": String(v), "tone": hot ? blue : ink, "size": 17, "strong": hot }), _jsxs(Tag, { "x": x, "y": base + 39, "color": hot ? blue : muted, "strong": hot, "size": 16, children: ["R", j] }), _jsx(Tap, { "x": x, "y": (top + base + 40) / 2, "w": step, "h": base - top + 43, "label": (zh ? '分区求和 R' : 'Reduce R') + j, "control": "time", "value": 5 })] });
            }), _jsx("rect", { "x": clock - track / 2, "y": top, "width": track, "height": base - top, "stroke": muted, "fill": "none", "strokeDasharray": "4 3" }), i >= 5 && _jsx("rect", { "x": clock - track / 2, "y": Y(peak), "width": track, "height": unit * peak, "fill": blue, "fillOpacity": .84 }), tail > 0 && _jsxs("g", { ...spot('merge', (zh ? '合并 ' : 'Merge ') + tail), children: [_jsx("rect", { "x": clock - track / 2, "y": Y(elapsed), "width": track, "height": unit * tail, "fill": warm, "fillOpacity": .88 }), unit >= 7 && seq(tail - 1).map(m => _jsx(Guide, { "key": m, "x": clock - track / 2, "u": clock + track / 2, "y": Y(peak + m + 1), "v": Y(peak + m + 1), "color": paper, "dash": false }))] }), _jsx(Label, { "x": clock, "y": base + 19, "width": w - end - 4, "text": String(elapsed), "size": 17, "strong": true, "tone": tail ? warm : blue }), _jsx(Tag, { "x": clock, "y": base + 39, "color": muted, "size": 16, children: zh ? '耗时' : 'Time' }), _jsx(Tap, { "x": clock, "y": (top + base + 40) / 2, "w": w - end - 1, "h": base - top + 43, "control": "time", "value": 6, "label": zh ? '查看总耗时' : 'Show total time' }), _jsx(Label, { "x": w / 2, "y": h - 54, "width": w - 14, "text": cost, "strong": true, "tone": tail ? warm : blue, "id": "cost", "size": 18 }), _jsx(Options, { "x": 0, "y": h - 17, "w": w, "items": zh ? ['A 不拆', 'A 拆开再合'] : ['Keep A', 'Split and merge A'], "control": "split", "selected": p.split! })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    redelivery: Delivery, shuffle: Shuffle, blockmode: Blocks, keymath: Keys, digest: Digest,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */