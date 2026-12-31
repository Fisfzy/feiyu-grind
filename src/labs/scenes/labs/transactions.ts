// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/transactions.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {delivered,httpFilm,httpPlan,tlsFilm} from "../../../core/model/lecture/labs/transactions-network.js";
import type {ComponentType} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Keycap,line,navy,Pointer,tint} from "./c01-ink.js";
import {Wal} from "./c01-recovery.js";
import {Normal,Plan} from "./c01-tables.js";
import {blue,faint,Guide,ink,muted,Pin,type SceneProps,spot,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
function Handshake({ p, t, zh, compact }: SceneProps) {
    const { w, h } = space(compact), { now: a } = tlsFilm.at(p, t), message = a.message[zh ? 0 : 1];
    const right = message.endsWith('→'), left = message.startsWith('←');
    const side = (j: number) => w * (.24 + j * .52), path = h * .386, proof = a.i === 3;
    const failure = !p.name && !p.chain ? zh ? '名称和证书链都未通过' : 'Name and chain failed' :
        !p.name ? zh ? '站点名不符' : 'Name mismatch' : zh ? '证书链不受信' : 'Untrusted chain';
    const status = a.stop ? failure : a.verified ? zh ? '身份已核验' : 'Identity verified' : zh ? '身份待核验' : 'Identity pending';
    const keyY = h * .51;
    return _jsxs("g", { children: [[blue, teal].map((tone, j) => {
                const x = side(j), sign = j ? zh ? '证书私钥' : 'Private signing key' : zh ? '信任锚' : 'Trust anchors';
                const keys = (zh ? '握手密钥' : 'Handshake keys') + (a.traffic ? ' ✓' : ' —');
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": x, "y": 23, "width": w * .426, "text": j ? zh ? '服务端' : 'Server' : zh ? '浏览器' : 'Browser', "tone": tone, "strong": true }), _jsx(Keycap, { "x": x, "y": h * .181, "w": w * .432, "h": 35, "value": sign, "id": 'sign' + j, "tone": tone, "kind": j ? 'gold' : 'tint', "size": 17 }), _jsx(Keycap, { "x": x, "y": keyY, "w": w * .43, "h": 34, "value": keys, "id": 'k0' + j, "tone": tone, "kind": a.traffic ? 'solid' : 'ghost', "size": 17 }), _jsx(Guide, { "x": x, "y": keyY + 18, "u": x, "v": h * .672, "color": a.traffic ? tone : line, "dash": !a.traffic, "width": 2.3 })] });
            }), _jsx(Label, { "x": w / 2, "y": path - 10, "width": w - 28, "text": message.replace(/[←→]/g, '').trim(), "size": 18, "tone": proof ? navy : ink, "id": "message", "strong": true }), left || right ? _jsxs("g", { ...spot('direction', message), children: [_jsx(Pointer, { "x": side(+left), "y": path + 2, "u": side(+right), "v": path + 2, "tone": left ? teal : blue, "width": 3.3 }), _jsx("circle", { "cx": side(+left), "cy": path + 2, "r": 4.4, "fill": left ? teal : blue })] }) : _jsx(Guide, { "x": side(0), "y": path, "u": side(1), "v": path, "color": line }), _jsx(Guide, { "x": side(0), "y": h * .672, "u": side(1), "v": h * .672, "color": a.stop ? warm : line, "width": 2, "dash": !a.verified }), _jsx(Keycap, { "x": w / 2, "y": h * .672, "w": w * .618, "h": 33, "value": status, "id": "status", "tone": a.stop ? warm : a.verified ? teal : navy, "kind": a.stop || a.verified ? 'tint' : 'plain', "size": 18 }), _jsx(Label, { "x": side(0), "y": h * .829, "width": w * .4, "text": a.app ? zh ? '可发请求' : 'Can send' : a.stop ? zh ? '不发请求' : 'No request' : zh ? '请求等待' : 'Request waits', "tone": a.stop ? warm : a.app ? blue : muted, "strong": true, "id": "k10", "size": 17 }), a.app ? _jsx(Pointer, { "x": w * .415, "y": h * .812, "u": w * .585, "v": h * .812, "tone": teal, "width": 3.2 }) : _jsxs("g", { children: [_jsx(Guide, { "x": w * .415, "y": h * .812, "u": w * .585, "v": h * .812, "color": line }), a.stop && _jsx("path", { "d": `M${w * .5 - 6} ${h * .812 - 6}l12 12m0 -12l-12 12`, "stroke": warm, "strokeWidth": 3.4 })] }), _jsx(Label, { "x": side(1), "y": h * .829, "width": w * .4, "text": a.app ? zh ? '应用可用' : 'App ready' : zh ? '应用未就绪' : 'App not ready', "tone": a.app ? teal : muted, "strong": a.app, "id": "k11", "size": 17 }), [p.name, p.chain].map((on, j) => {
                const label = (j ? zh ? '证书链受信' : 'Trusted chain' : zh ? '站点名匹配' : 'Name match') + (on ? ' ✓' : ' ×');
                return _jsxs("g", { "key": j, children: [_jsx(Label, { "x": side(j), "y": h - 18, "width": w * .465, "text": label, "tone": on ? blue : warm, "size": 17 }), _jsx(Tap, { "x": side(j), "y": h - 22, "control": j ? 'chain' : 'name', "value": on ? 0 : 1, "label": label, "w": w * .47 })] });
            })] });
}
function Http({ p, t, zh, compact, counterpart }: SceneProps) {
    const { w, h } = space(compact), { now: a, i } = httpFilm.at(p, t), v = delivered(p, i);
    const q = httpPlan(p), local = !q.objects, other = httpPlan({ ...p, h2: 1 - p.h2! });
    const max = Math.max(q.end, counterpart ? httpPlan(counterpart).end : 0, 1e-9);
    const l = compact ? 84 : 125, r = w - (compact ? 126 : 166), X = (ms: number) => l + (r - l) * ms / max;
    const ms = (n: number) => clean(n, 6) + ' ms', small = zh ? '小文件' : 'Small', large = zh ? '大文件' : 'Large';
    const tone = q.fresh ? teal : q.unchanged ? navy : blue;
    const compare = q.fresh ? '<' : p.age === p.maxage ? '=' : '>';
    const age = (zh ? '年龄 ' : 'Age ') + p.age + ' s ' + compare + ' ' + (zh ? '有效期 ' : 'max ') + p.maxage + ' s';
    const sum = (zh ? '小文件用时 ' : 'Small takes ') + clean(q.start, 5) + ' + ' + clean(q.first, 5) + ' + ' + ms(p.small!);
    const note = p.cached ? age : i && sum.length <= (zh ? 22 : 28) ? sum : zh ? '浏览器没有副本' : 'No local copy';
    const lane = (interleave: boolean, y: number) => {
        const active = !!p.h2 === interleave, data = active ? q : other;
        const bands = [[0, data.start, muted], [data.start, data.start + data.first, blue],
            [data.start + data.first, data.small, teal], [data.small, data.end, blue]] as const;
        const ready = i > 0 && a.time >= data.small;
        const full = small + ' ' + ms(data.small), at = compact && full.length > (zh ? 10 : 13) ? ms(data.small) : full;
        const name = interleave ? zh ? '交错' : 'Mixed' : zh ? '按序' : 'Ordered';
        return _jsxs("g", { "key": +interleave, children: [_jsx(Label, { "x": l / 2, "y": y + 5, "width": l - 5, "text": name, "size": 17, "strong": active, "tone": active ? navy : muted }), bands.map(([start, end, color], j) => _jsxs("g", { "key": j, children: [_jsx("rect", { "x": X(start), "y": y - 11, "width": Math.max(0, X(end) - X(start)), "height": 22, "fill": tint(color, 22) }), _jsx("rect", { "x": X(start), "y": y - 11, "width": Math.max(0, X(Math.min(end, a.time)) - X(start)), "height": 22, "fill": color })] })), _jsx("path", { "d": `M${X(data.small)} ${y - 11}v22l-4 7h8l-4 -7`, "fill": teal, "stroke": teal, "strokeWidth": 1.5 }), _jsx(Keycap, { "x": (r + w) / 2 + 3, "y": y, "w": w - r - 13, "h": 30, "size": 17, "id": active ? 'small' : 'smallOther', "kind": ready ? active ? 'gold' : 'tint' : 'ghost', "tone": teal, "value": at, "word": name + ' · ' + small + ' ' + ms(data.small) }), _jsx(Tap, { "x": w / 2, "y": y, "w": w - 8, "h": 39, "control": "h2", "value": +interleave, "label": name, "at": "keep" })] });
    };
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .299, "y": 24, "width": w * .582, "text": a.title[zh ? 0 : 1], "size": 19, "tone": tone, "strong": true, "id": "phase" }), _jsx(Label, { "x": w * .801, "y": 24, "width": w * .378, "text": ms(a.time), "tone": ink, "strong": true, "id": "elapsed" }), local ? _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h * .177, "width": w - 12, "text": q.fresh ? zh ? '无需网络请求' : 'No request needed' :
                            p.edge ? zh ? '向 CDN 验证' : 'Validate at CDN' : zh ? '向源站验证' : 'Validate at origin', "tone": tone, "strong": true, "id": "route" }), _jsx(Label, { "x": l / 2, "y": h * .303, "width": l - 5, "text": q.fresh ? zh ? '本地' : 'Local' : 'RTT', "tone": tone, "size": 17 }), _jsx(Guide, { "x": l, "y": h * .29, "u": r, "v": h * .29, "color": faint }), !q.fresh && _jsx("rect", { "x": l, "y": h * .29 - 10, "width": X(q.end) - l, "height": 20, "fill": i ? muted : faint }), _jsx(Pin, { "x": X(a.time), "y": h * .29, "color": tone, "word": ms(a.time), "id": "time", "outline": true }), _jsx(Keycap, { "x": (r + w) / 2 + 3, "y": h * .29, "w": w - r - 15, "h": 31, "value": q.fresh ? '0 RTT' : '1 RTT', "word": ms(q.end), "size": 18, "kind": i ? 'gold' : 'ghost', "id": "small" }), _jsx(Label, { "x": w / 2, "y": h * .444, "width": w - 10, "text": i ? zh ? '两份都用本地正文' : 'Use both local bodies' : zh ? '检查本地副本' : 'Check local copies', "tone": teal, "id": "reuse", "size": 18, "strong": true })] }) : _jsxs("g", { children: [[(zh ? '往返 ' : 'RTT ') + ms(q.start), large + ' ' + ms(p.large!), small + ' ' + ms(p.small!)].map((label, j) => _jsx(Label, { "x": w * (j + .5) / 3, "key": j, "y": h * .17, "width": w * .323, "size": 16, "text": label, "tone": [muted, blue, teal][j]!, "strong": true })), counterpart ? lane(!!p.h2, h * .345) : [lane(true, h * .271), lane(false, h * .412)], _jsx(Guide, { "x": X(a.time), "y": h * .218, "u": X(a.time), "v": h * .465, "color": ink, "width": 1.6, "dash": false }), _jsx(Pin, { "x": X(a.time), "y": h * .218, "color": ink, "word": ms(a.time), "id": "time", "r": 4, "outline": true })] }), [v.large, v.small].map((part, j) => {
                const y = h * (.557 + .118 * j), label = j ? small : large, c = j ? teal : blue;
                const text = part < 1 ? clean(part * 100, 4) + '%' : local ? zh ? '本地可用' : 'Local' : j ? '100%' : ms(q.large);
                return _jsxs("g", { "key": j, ...spot('body' + j, label + ' · ' + text), children: [_jsx(Label, { "x": l / 2, "y": y + 6, "width": l - 4, "text": label, "tone": c, "size": 17 }), _jsx("rect", { "x": l, "y": y - 7, "width": r - l, "height": 14, "fill": tint(c, 13) }), _jsx("rect", { "x": l, "y": y - 7, "width": (r - l) * part, "height": 14, "fill": c }), _jsx(Label, { "x": (r + w) / 2, "y": y + 6, "width": w - r - 6, "text": text, "tone": c, "strong": true, "size": 17 })] });
            }), compact && p.cached === 1 && age.length > 24 ? _jsxs("g", { ...spot('age', age), children: [_jsx(Label, { "x": w * .31, "y": h * .783, "width": w * .601, "text": (zh ? '年龄 ' : 'Age ') + p.age + ' s ' + compare, "size": 16 }), _jsx(Label, { "x": w * .31, "y": h * .835, "width": w * .601, "text": (zh ? '有效期 ' : 'max ') + p.maxage + ' s', "size": 16 })] }) : _jsx(Label, { "x": w * .31, "y": h * .816, "width": w * .601, "text": note, "tone": p.cached && !q.fresh ? warm : muted, "id": "age", "size": 17 }), _jsx(Label, { "x": w * .812, "y": h * .816, "width": w * .362, "text": zh ? '需传正文 ' + q.objects + ' 份' : 'Bodies ' + q.objects, "tone": navy, "strong": true, "id": "net", "size": 17 }), ['h2', 'edge', 'cached'].map((key, j) => {
                const label = (zh ? ['交错', 'CDN', '有副本'] : ['Interleave', 'CDN', 'Local copy'])[j]! + (p[key] ? ' ✓' : ' ×'), x = w * (j + .5) / 3;
                return _jsxs("g", { "key": key, children: [_jsx(Label, { "x": x, "y": h - 19, "width": w * .315, "text": label, "tone": p[key] ? blue : muted, "size": 17 }), _jsx(Tap, { "x": x, "y": h - 22, "w": w * .32, "control": key, "value": p[key] ? 0 : 1, "label": label })] });
            })] });
}
export const views: Record<string, ComponentType<SceneProps>> = { handshake: Handshake, httpcache: Http, normalform: Normal, joincost: Plan, writelog: Wal };

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */