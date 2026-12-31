// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/engineering.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {checkVoucher,components,impactEdges,pieces,ripple,verdict} from "../../../core/model/lecture/labs/engineering.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Encoding,Fitts} from "./engineering-design.js";
import {Adapt} from "./engineering-training.js";
import {Arrow,blue,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,useMark,waitingForMark,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Scale,Tap} from "./step-paper.js";
function Modules({ p, t, zh, compact }: SceneProps) {
    const mark = useMark(), hide = waitingForMark(mark), { w, h } = space(compact), a = ripple(p, hide ? 0 : t);
    const size = Math.min(.198 * w, 114), box = compact ? 60 : 53, middle = compact ? 194 : 158;
    const X = (i: number) => w * (.118 + .254 * [0, 1, 2, 2, 3, 3][i]!);
    const Y = (i: number) => middle + (i < 2 ? 0 : i % 2 ? 1 : -1) * (compact ? 61 : 40);
    const stops = (i: number) => a.now[i] && !!(p.local || i === 1 && p.wrap && p.start === 0);
    const terms = seq(4).map(j => a.hops.filter((hop, i) => a.now[i] && hop === j).length).filter(n => n > 0);
    const sum = terms.length > 1 ? terms.join(' + ') + ' = ' + a.count : String(a.count);
    const closed = !!p.wrap && p.start === 0 && a.now[1];
    const reason = p.local ? (zh ? '输出字段不变' : 'Same output field') : closed ?
        (zh ? '读入仍输出 price' : 'Reader still sends price') : (zh ? '沿箭头核对字段' : 'Trace the renamed field');
    return _jsxs("g", { children: [_jsx(Options, { "x": 7, "y": 22, "w": w - 14, "items": zh ? ['原字段透传', '读入时转换'] : ['Pass fields through', 'Translate on read'], "selected": p.wrap!, "control": "wrap" }), _jsx(Options, { "x": 7, "y": 63, "w": w - 14, "items": zh ? ['改输出字段', '只改内部'] : ['Change output', 'Internal only'], "selected": p.local!, "control": "local" }), impactEdges.map(([i, j]) => {
                const uy = Y(i), x = X(i) + size / 2, y = Y(j), end = X(j) - size / 2 - 1;
                const active = a.now[j] && j !== p.start, blocked = !hide && stops(i), c = active ? blue : faint;
                return _jsxs("g", { "key": j, children: [uy !== y && _jsx(Guide, { "x": X(i), "y": uy, "u": X(i), "v": y, "color": c, "dash": !active, "width": active ? 2.6 : 1.7 }), _jsx(Arrow, { "x1": uy !== y ? X(i) : x, "x2": end, "y1": y, "y2": y, "color": c, "width": active ? 2.5 : 1.7, "dashed": !active }), blocked && _jsx("path", { "d": 'M' + (end - 13) + ' ' + (y - 9) + 'v18m-4 0v-18', "stroke": teal, "strokeWidth": 2.6 })] });
            }), (zh ? pieces : components).map((name, i) => {
                const x = X(i), y = Y(i), origin = i === p.start, seen = a.now[i], stable = stops(i);
                const tone = origin ? warm : stable ? teal : seen ? blue : faint, field = seen && !stable ? zh ? '新名' : 'new name' : 'price';
                const word = name + (origin ? (zh ? ' 改动源' : ' origin') : seen ? (zh ? ' 需要核对' : ' inspect') : '') + ' · ' + field;
                return _jsxs("g", { "key": i, ...spot('part' + i, word), children: [_jsx("rect", { "x": x - size / 2, "y": y - box / 2, "width": size, "height": box, "rx": 6, "fill": paper }), _jsx("rect", { "x": x - size / 2, "y": y - box / 2, "width": size, "height": box, "rx": 6, "fill": tone, "fillOpacity": seen ? .09 : 0, "stroke": tone, "strokeWidth": seen ? 2.3 : 1.4 }), _jsx(Label, { "x": x, "y": y - 4, "width": size - 6, "text": name, "tone": seen ? tone : ink, "strong": !!seen, "size": 17 }), _jsx(Tag, { "x": x, "y": y + 18, "color": stable ? teal : seen ? blue : muted, "size": 16, "strong": !!seen, children: field }), origin && _jsx("path", { "d": 'M' + (x - 6) + ' ' + (y - box / 2 - 8) + 'h12l-6 6z', "fill": warm }), _jsx(Tap, { "x": x, "y": y, "w": size + 5, "h": box + 3, "label": name, "control": "start", "value": i })] });
            }), !hide && _jsx(Label, { "x": w / 2, "y": h - 74, "width": w - 14, "text": (zh ? '需核对\u3000' : 'Inspect\u3000') + sum, "size": 18, "strong": true, "tone": blue, "id": "count" }), mark ? _jsx(Scale, { "w": w, "y": h - 35, "n": 6, "answer": !hide && t >= 6 ? a.count : -1 }) : _jsx(Label, { "x": w / 2, "y": h - 24, "width": w - 12, "text": reason, "tone": closed || p.local ? teal : muted, "size": 17 })] });
}
// Use an already visited path through the joint check when available. Other
// visited nodes still seek their earliest layer, never an invented next step.
function Reachability({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), a = checkVoucher(p, t);
    const path = a.bad ?? a.nodes.find(n => n.op.length === a.current.op.length && n.path.includes(4)) ?? a.current;
    const X = (k: number) => w * (.078 + k % 3 * .179), Y = (k: number) => (compact ? 296 : 224) - Math.floor(k / 3) * (compact ? 86 : 55);
    const caption = zh ? ['未查', '查过', '领到'] : ['New', 'Checked', 'Claimed'];
    const size = compact ? 22 : 20, rows = compact ? 45 : 32, first = compact ? 147 : 133;
    const label = (id: number) => id % 3 + ',' + Math.floor(id / 3);
    const blocked = a.proved && !!p.recheck;
    const note = a.bad ? (zh ? 'B 凭先前的检查，领走已用的券' : 'B claims using a stale check') :
        blocked ? (zh ? '来晚的人复查时已无券可领' : 'Rechecking blocks a second claim') :
            !p.all && a.complete ? (zh ? 'A 领完，B 再查已无券' : 'A claims before B checks') :
                path.path.includes(4) ? (zh ? '到 (1, 1) 时，两人都查到有券' : 'Both checks passed at (1, 1)') :
                    (zh ? '虚线圈表示还未到达' : 'Dashed circles have not been reached');
    return _jsxs("g", { children: [_jsx(Options, { "x": 4, "y": 22, "w": w - 8, "items": zh ? ['只跑 A 优先', '查全部顺序'] : ['A first only', 'All schedules'], "selected": p.all!, "control": "all" }), _jsx(Options, { "x": 4, "y": 63, "w": w - 8, "items": zh ? ['信之前的检查', '复查和领取合一步'] : ['Trust check', 'Recheck atomically'], "selected": p.recheck!, "control": "recheck" }), a.edges.map(({ from: i, to: j }) => {
                const k = path.path.indexOf(i), lit = k >= 0 && path.path[k + 1] === j;
                const dx = j - i === 1 ? size : 0, dy = dx ? 0 : size;
                return _jsx(Arrow, { "key": i + '-' + j, "x1": X(i) + dx, "x2": X(j) - dx, "y1": Y(i) - dy, "y2": Y(j) + dy, "color": lit ? a.bad ? warm : blue : muted, "dashed": !lit, "width": lit ? 3.4 : 1.7 });
            }), blocked && [5, 7].map(k => {
                const x = (X(8) + X(k)) / 2, y = (Y(8) + Y(k)) / 2;
                return _jsx("path", { "key": k, "d": 'M' + (x - 5) + ' ' + (y - 5) + 'l10 10m-10 0l10 -10', "fill": "none", "stroke": teal, "strokeWidth": 3 });
            }), seq(9).map(i => {
                const node = a.nodes.find(n => n.id === i), x = X(i), y = Y(i), word = 'A ' + caption[i % 3] + '\u3000B ' + caption[Math.floor(i / 3)];
                const on = path.path.includes(i), color = i === 8 ? (blocked ? teal : warm) : on ? a.bad ? warm : blue : node ? ink : faint;
                return _jsxs("g", { "key": i, ...spot('state' + i, word), children: [_jsx("circle", { "cx": x, "cy": y, "r": size, "strokeWidth": on || i === 8 ? 2.6 : 1.5, "stroke": color, "fill": paper, "strokeDasharray": !node ? '4 4' : undefined }), on && _jsx("circle", { "cx": x, "cy": y, "r": size - 3, "fill": color, "fillOpacity": .14 }), _jsx(Tag, { "x": x, "y": y + 6, "size": 17, "color": node ? color : muted, "strong": on, children: label(i) }), node && _jsx(Tap, { "x": x, "y": y, "w": 48, "h": 48, "control": "time", "value": 2 * node.op.length, "label": word })] });
            }), _jsx(Label, { "x": w * .682, "y": compact ? 108 : 105, "width": w * .317, "text": zh ? '实线路径' : 'Solid path', "size": 16, "tone": a.bad ? warm : blue, "strong": true }), _jsx(Label, { "x": w * .92, "y": compact ? 108 : 105, "width": w * .149, "size": 16, "text": zh ? '已领' : 'Claims', "tone": muted }), seq(4).map(j => {
                const y = first + j * rows, id = path.path[j + 1], op = path.op[j], taken = id === undefined ? 0 : Number(id % 3 === 2) + Number(id >= 6);
                const act = op ? op + (op[1] === '?' ? zh ? ' 查' : ' check' : zh ? ' 领' : ' claim') : '';
                const alarm = taken > 1;
                return _jsxs("g", { "key": j, children: [_jsx(Tag, { "x": w * .558, "y": y + 6, "size": 16, "color": op ? blue : faint, children: j + 1 }), op && id !== undefined ? _jsxs("g", { ...spot('move' + j, op + ' · ' + label(id)), children: [_jsx(Label, { "x": w * .718, "y": y + 6, "width": w * .245, "text": act, "tone": alarm ? warm : ink, "strong": alarm, "size": 17 }), _jsxs(Tag, { "x": w * .92, "y": y + 6, "size": 17, "color": alarm ? warm : taken ? teal : muted, "strong": !!taken, children: [taken, "/ 1"] }), _jsx(Tap, { "x": w * .76, "y": y, "w": w * .466, "h": rows - 2, "control": "time", "value": 2 * (j + 1), "label": act })] }) : _jsx(Guide, { "x": w * .615, "u": w * .975, "y": y, "v": y, "color": faint })] });
            }), _jsx(Label, { "x": w * .247, "y": h - 49, "width": w * .478, "text": (zh ? '到达 ' : 'Reached ') + a.nodes.length + ' / 9', "id": "visited", "tone": ink, "size": 17 }), _jsx(Label, { "x": w * .756, "y": h - 49, "width": w * .471, "text": verdict(a, zh), "id": "verdict", "size": 17, "tone": a.bad ? warm : a.proved ? teal : ink, "strong": true }), _jsx(Label, { "x": w / 2, "y": h - 14, "width": w - 14, "text": note, "tone": muted, "size": 16 })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    adapt: Adapt, fitts: Fitts, encoding: Encoding, modules: Modules, reachability: Reachability,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */