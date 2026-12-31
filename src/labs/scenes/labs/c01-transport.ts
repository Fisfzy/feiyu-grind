// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-transport.tsx.
import { roundText,saw,tcpEvent } from "../../../core/model/lecture/labs/memory-net.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap,line,navy,Pointer,tint } from "./c01-ink.js";
import { blue,Drag,Guide,muted,paper,type SceneProps,seq,spot,teal,warm } from "./paper.js";
import { Label,mix,ramp,Tap } from "./step-paper.js";
export function Window({ p, t, zh, compact }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const { v, frames, ack, i, f, slots, last: end } = tcpEvent(p, t, zh), prev = frames[i - 1], next = frames[i + 1];
    const top = compact ? 104 : 86, bot = compact ? 231 : 186;
    const dx = (w - 30) / 8, X = (id: number) => 15 + dx * (id - .5), left = (id: number) => 15 + id * dx;
    const before = prev ? prev.base : v.base, old = 1 + before * p.bytes!, hole = v.drop && !v.stored.includes(p.loss!);
    const sent = (zh ? '已发 ' : 'Sent ') + v.next + ' / 8';
    const isAck = v.kind === 'duplicate' || v.kind === 'ack';
    const retried = v.kind === 'timeout' || v.kind === 'fast', lost = v.kind === 'lost';
    const fills = v.kind === 'ack' && v.retry === v.id, buffered = v.stored.filter(i => i > v.base);
    const id = v.id;
    const event: Record<string, [
        string,
        string
    ]> = {
        open: ['窗口刚打开', 'Open window'],
        send: ['发送第 ' + id + ' 段', 'Send segment ' + id],
        lost: ['第 ' + id + ' 段丢失', 'Segment ' + id + ' is lost'],
        ack: ['收到第 ' + id + ' 段', 'Segment ' + id + ' arrives'],
        duplicate: ['第 ' + id + ' 段乱序到达', 'Segment ' + id + ' out of order'],
        fast: ['快速重传第 ' + id + ' 段', 'Fast retransmit · seg. ' + id],
        timeout: ['超时重传第 ' + id + ' 段', 'Timeout · resend seg. ' + id],
    };
    const word = event[v.kind]![zh ? 0 : 1];
    const number = old === ack ? 'ACK ' + ack : 'ACK ' + old + ' → ' + ack;
    const note = () => {
        if (fills) {
            const count = v.base - v.id;
            return count ? (zh ? '补齐段 ' + v.id + '，又接上缓存的 ' + count + ' 段' :
                'Gap ' + v.id + ' filled · ' + count + ' buffered segments join') :
                (zh ? '补齐段 ' + v.id + '，没有其他缓存段' : 'Gap ' + v.id + ' filled · nothing buffered');
        }
        if (hole)
            return zh ? '缺段 ' + p.loss + '，已缓存 ' + buffered.length + ' 段' : 'Gap at ' + p.loss + ' · ' + buffered.length + ' buffered';
        return zh ? '已连续收到 ' + v.base + ' 段' : 'Contiguous segments   ' + v.base;
    };
    const desc = (zh ? '窗口上限 ' : 'Up to ') + p.window + (zh ? ' 段' : ' seg.') + '  ·  ' + p.bytes + ' B' + (zh ? '/段' : ' each');
    const retry = v.retry ? (zh ? '补发第 ' + v.retry + ' 段' : 'Resent seg. ' + v.retry) : (zh ? '可新发 ' + slots + ' 段' : 'New slots  ' + slots);
    const repeated = zh ? '连续重复 ACK ' + v.dup + ' 次' : 'Duplicate ACKs × ' + v.dup;
    const flight = (id: number, acknowledge: boolean, drop: boolean, f = 1) => {
        const y0 = acknowledge ? bot - 23 : top + 30, y1 = acknowledge ? top + 30 : drop ? (top + bot) / 2 : bot - 23;
        const ink = drop ? warm : acknowledge ? teal : blue;
        return _jsxs("g", { children: [_jsx(Pointer, { "x": X(id), "y": y0, "u": X(id), "v": y1, "tone": ink, "dash": acknowledge || drop, "head": 7 }), f < 1 && _jsx("circle", { "cx": X(id), "cy": mix(y0, y1, f), "r": 6, "fill": ink }), drop && _jsx("path", { "d": `M${X(id) - 6} ${y1 + 3}l12 12m0 -12l-12 12`, "stroke": warm, "strokeWidth": 3 })] });
    };
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .304, "y": 23, "width": w * .59, "text": word, "tone": lost || retried ? warm : navy, "strong": true, "size": 19, "id": "event" }), _jsx(Label, { "x": w * .8, "y": 23, "width": w * .365, "text": sent, "tone": blue, "size": 17, "id": "sent" }), _jsx(Label, { "x": w * .149, "y": top - 40, "width": w * .28, "text": zh ? '发送端' : 'Sender', "tone": blue, "size": 18, "strong": true, "id": "sender" }), _jsx(Label, { "x": w * .639, "y": top - 40, "width": w * .69, "text": desc, "tone": navy, "size": 17 }), end > v.base && _jsx("rect", { "x": left(v.base), "y": top - 25, "width": dx * (end - v.base), "height": 50, "rx": 7, "fill": tint(blue, 8), "strokeWidth": 2.3, "stroke": blue }), seq(8).map(j => {
                const id = j + 1, x = X(id), seen = id <= v.next, stored = v.stored.includes(id), known = id <= v.base, bad = hole && id === p.loss;
                const name = (zh ? '段 ' : 'Segment ') + id, joined = fills && id > before && known;
                const source = name + ' · ' + (known ? 'ACK' : seen ? (zh ? '已发' : 'Sent') : '—');
                const target = name + ' · ' + (known ? (zh ? '连续' : 'Contiguous') : stored ? (zh ? '已缓存' : 'Buffered') : (zh ? '未到' : 'Not received'));
                return _jsxs("g", { "key": j, children: [_jsx(Keycap, { "x": x, "y": top, "w": dx - 8, "h": 34, "value": id, "tone": known ? teal : blue, "kind": known ? 'tint' : seen ? 'solid' : 'ghost', "id": 'sent' + id, "word": source, "size": 18 }), p.loss === id && _jsx("path", { "d": `M${x} ${top - 19}l-6 -9h12z`, "fill": warm, "stroke": paper }), _jsx(Keycap, { "x": x, "y": bot, "w": dx - 7, "h": 36, "value": bad ? '×' : stored ? id : '·', "tone": bad ? warm : known ? teal : blue, "kind": bad ? 'solid' : joined && id === v.id ? 'gold' : known ? 'tint' : stored ? 'solid' : 'ghost', "id": 'recv' + id, "word": target, "size": 18 }), joined && id > v.id && _jsx(Guide, { "x": x - dx * .31, "y": bot - 24, "u": x + dx * .31, "v": bot - 24, "color": teal, "dash": false, "width": 4 }), _jsx(Tap, { "x": x, "y": top, "h": 50, "w": dx, "control": "loss", "value": p.loss === id ? 0 : id, "at": "start", "label": (zh ? '切换丢失段 ' : 'Toggle loss ') + id })] });
            }), f > 0 && next ? flight(next.id, ['ack', 'duplicate'].includes(next.kind), next.kind === 'lost', ramp(f)) :
                v.id > 0 && flight(v.id, isAck, lost), _jsx(Guide, { "x": left(0), "y": bot + 27, "u": left(8), "v": bot + 27, "color": line, "dash": false }), v.base > 0 && _jsx(Guide, { "x": left(0), "y": bot + 27, "u": left(v.base), "v": bot + 27, "color": teal, "dash": false, "width": 4 }), _jsx("path", { "d": `M${left(v.base)} ${bot + 19}l7 13h-14z`, "fill": teal }), _jsx(Label, { "x": w * .149, "y": bot + (compact ? 56 : 49), "width": w * .27, "text": zh ? '接收端' : 'Receiver', "strong": true, "size": 18, "tone": teal, "id": "receiver" }), _jsx(Label, { "x": w * .149, "y": bot + (compact ? 79 : 69), "width": w * .28, "text": zh ? '下一字节号' : 'Next byte', "size": 16, "tone": muted }), _jsx(Label, { "x": w * .639, "y": bot + (compact ? 66 : 60), "width": w * .69, "text": number, "tone": teal, "strong": true, "size": 22, "id": "ack" }), _jsx(Label, { "x": w / 2, "y": h - (compact ? 62 : 44), "width": w - 20, "text": note(), "strong": true, "size": 18, "tone": hole ? warm : navy, "id": "gap" }), _jsx(Label, { "x": w * .30, "y": h - 12, "width": w * .56, "text": repeated, "size": 16, "tone": muted, "id": "dup" }), _jsx(Label, { "x": w * .784, "y": h - 12, "width": w * .39, "text": retry, "strong": retried, "size": 16, "tone": v.retry ? warm : slots ? teal : muted, "id": v.retry ? 'retry' : 'slots' })] });
}
export function Reno({ p, t, zh, compact, counterpart }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, c = Math.min(25, Math.floor(t));
    const rows = saw(p), other = saw(counterpart ?? { ...p, timeout: 1 - p.timeout! }), v = rows[c]!;
    const before = rows[c - 1], prior = other[c - 1];
    const common = before && prior && before.cwnd === prior.cwnd && before.cwnd >= p.lossAt!;
    const ceiling = Math.max(p.lossAt!, p.threshold!, counterpart?.lossAt ?? 0, counterpart?.threshold ?? 0, ...rows.map(s => s.cwnd), ...other.map(s => s.cwnd));
    const l = 39, r = w - 21, top = compact ? 80 : 66, bottom = h - (compact ? 154 : 130);
    const X = (j: number) => l + (r - l) * j / 25, Y = (n: number) => bottom - (bottom - top) * n / ceiling;
    const narrow = compact && !zh;
    const rank = (zh ? '第 ' + c + ' 轮' : 'Round ' + c) + (narrow ? ' · ' : '   ·   ') + roundText(v.event, zh);
    const guide = (zh ? '虚线阈值 ' : 'Dashed threshold ') + v.threshold + ' MSS';
    const note = common ? (zh ? '上一轮两边都在 ' + before.cwnd + ' MSS 丢包' : 'Both lost at ' + before.cwnd + ' MSS last round') :
        (zh ? '横轴是轮次，菱形处丢包' : 'Rounds · diamonds mark losses');
    function curve(data: typeof rows, primary: boolean) {
        const tone = primary ? blue : teal, points = data.slice(0, c + 1);
        return _jsxs("g", { children: [_jsx("polyline", { "points": points.map(s => X(s.i) + ',' + Y(s.cwnd)).join(' '), "stroke": tone, "strokeWidth": primary ? 3 : 2.25, "strokeDasharray": primary ? undefined : '5 4', "fill": "none" }), points.map(u => {
                    if (!primary && u.cwnd === rows[u.i]!.cwnd)
                        return null;
                    const lost = u.event === 'timeout' || u.event === 'fast', x = X(u.i), y = Y(u.cwnd);
                    const name = roundText(u.event, zh) + ' · ' + u.cwnd + ' MSS';
                    return _jsx("g", { "key": u.i, ...spot((primary ? 'window' : 'other-window') + u.i, name), children: lost ? _jsx("path", { "d": `M${x} ${y - 5.7}l5.7 5.7-5.7 5.7-5.7-5.7z`, "stroke": warm, "fill": primary ? warm : paper, "strokeWidth": 1.5 }) :
                            primary ? _jsx("circle", { "cx": x, "cy": y, "r": 3, "fill": tone }) : _jsx("rect", { "x": x - 3, "y": y - 3, "width": 6, "height": 6, "fill": tone }) });
                }), primary && _jsx("circle", { "cx": X(c), "cy": Y(v.cwnd), "r": 9, "fill": "none", "stroke": navy, "strokeWidth": 1.9 })] });
    }
    function choice(mode: number, y: number) {
        const chosen = mode === p.timeout, tone = chosen ? blue : teal;
        const count = (chosen ? v : other[c]!).cwnd;
        const word = mode ? (zh ? '超时' : 'Timeout') : (zh ? '3 次重复 ACK' : '3 duplicate ACKs');
        const offset = w * (narrow ? .441 : .415), span = w * .791 - offset;
        return _jsxs("g", { children: [_jsx(Label, { "x": w * .205, "y": y + 6, "width": w * .38, "text": word, "tone": tone, "size": 17, "strong": chosen }), chosen && _jsx(Guide, { "x": w * .205 - 12, "y": y + 13, "u": w * .205 + 12, "v": y + 13, "color": tone, "width": 2.4, "dash": false }), _jsx("rect", { "x": offset, "y": y - 7, "width": span, "height": 14, "rx": 3, "fill": tint(tone, 10) }), _jsx("rect", { "x": offset, "y": y - 7, "width": span * count / ceiling, "height": 14, "rx": 3, "fill": tone }), chosen ? _jsx("circle", { "cx": offset - 6, "cy": y, "r": 4, "fill": tone }) : _jsx("rect", { "x": offset - 9, "y": y - 3, "width": 6, "height": 6, "fill": tone }), _jsx(Label, { "x": w * .897, "y": y + 6, "text": count + ' MSS', "width": w * .194, "tone": tone, "size": 17, "strong": chosen, "id": mode ? 'timeout' : 'fast' }), _jsx(Tap, { "x": w / 2, "y": y, "w": w - 13, "h": compact ? 41 : 35, "label": word, "control": "timeout", "value": mode, "at": "keep" })] });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": w * (narrow ? .333 : .31), "y": 21, "width": w * (narrow ? .65 : .596), "text": rank, "size": 17, "tone": navy, "strong": true, "id": "step" }), _jsx(Label, { "x": w * (narrow ? .832 : .80), "y": 21, "width": w * (narrow ? .319 : .375), "text": 'cwnd ' + v.cwnd + ' MSS', "size": 17, "tone": blue, "strong": true, "id": "cwnd" }), _jsx(Label, { "x": w * .31, "y": compact ? 53 : 46, "width": w * .59, "text": guide, "size": 16, "tone": muted, "id": "ssthresh" }), _jsx(Label, { "x": w * .81, "y": compact ? 53 : 46, "width": w * .35, "text": zh ? '单位 MSS' : 'Units · MSS', "size": 15, "tone": muted }), [0, Math.round(ceiling / 2), ceiling].map(n => _jsxs("g", { "key": n, children: [_jsx(Label, { "x": 18, "y": Y(n) + 5, "width": 31, "text": String(n), "size": 15, "tone": muted }), _jsx(Guide, { "x": l, "y": Y(n), "u": r, "v": Y(n), "color": line, "width": 1.2, "dash": false })] })), seq(6).map(j => _jsx(Label, { "key": j, "x": X(j * 5), "y": bottom + 22, "width": 39, "text": String(j * 5), "size": 15, "tone": muted })), _jsx("path", { "d": rows.slice(0, c + 1).map(u => u.i ? 'H' + X(u.i) + 'V' + Y(u.threshold) : 'M' + l + ' ' + Y(u.threshold)).join(' '), "stroke": muted, "strokeDasharray": "8 4", "strokeWidth": 1.8, "fill": "none" }), _jsx(Guide, { "x": X(c), "y": top, "u": X(c), "v": bottom, "color": line, "width": 1.5 }), !counterpart && curve(other, false), curve(rows, true), _jsx(Drag, { "cx": X(c), "cy": Y(v.cwnd), "control": "time", "value": x => Math.round((x - l) * 25 / (r - l)) }), _jsx(Label, { "x": w / 2, "y": bottom + (compact ? 53 : 46), "width": w - 14, "text": !counterpart ? note :
                    (zh ? '菱形处丢包' : 'Diamonds mark losses'), "size": 16, "tone": common && !counterpart ? warm : muted, "strong": !!common }), counterpart ? _jsx("g", { children: [0, 1].map(i => {
                    const active = p.timeout === i, name = i ? (zh ? '超时' : 'Timeout') : (zh ? '3 次重复 ACK' : '3 duplicate ACKs');
                    return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": w * (i + .5) / 2, "y": h - 32, "width": w * .46, "text": name, "size": 17, "tone": active ? blue : muted, "strong": active }), _jsx(Tap, { "control": "timeout", "x": w * (i + .5) / 2, "y": h - 37, "label": name, "w": w * .465, "h": 44, "value": i, "at": "keep" })] });
                }) }) : _jsx(_Fragment, { children: [choice(0, h - (compact ? 67 : 55)), choice(1, h - (compact ? 23 : 19))] })] });
}
