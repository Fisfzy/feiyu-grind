// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/memory.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { atAddress,parityWord } from "../../../core/model/lecture/labs/memory.js";
import type { ComponentType } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap,line,navy,Pointer,tint } from "./c01-ink.js";
import { Internet } from "./c01-ip.js";
import { Eviction } from "./c01-pager.js";
import { Reno,Window } from "./c01-transport.js";
import { blue,Guide,MathLine,muted,paper,type SceneProps,seq,spot,teal,warm } from "./paper.js";
import { Label,mix,Options,ramp,Tap } from "./step-paper.js";
function Address({ p, t, zh, compact }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, a = atAddress(p, t);
    const checks = a.path.slice(1, -2), dense = compact && !zh && checks.length > 2;
    const x = w * .29, u = w * (dense ? .85 : .833), top = compact ? 66 : 51, bot = h - (compact ? 127 : 111), middle = (bot + top) / 2;
    const step = w * (dense ? .79 : .72) / checks.length;
    const X = (j: number) => checks.length === 1 ? x : (dense ? 0 : 10) + step * (j + .5);
    const box = Math.min(step - (dense ? 11 : 14), 146), bh = compact ? 62 : 55;
    const labels: Record<string, string[]> = {
        tlb: ['TLB', a.hit ? (zh ? '命中' : 'Hit') : (zh ? '未中' : 'Miss')],
        pte: [zh ? '页表' : 'PTE', (zh ? '在框 ' : 'Frame ') + a.pfn],
        fault: [zh ? '页表' : 'PTE', zh ? '未调入' : 'Absent'],
        pagein: [zh ? '调入' : 'Page in', (zh ? '框 ' : 'Frame ') + a.pfn],
        fill: [zh ? '填 TLB' : 'Fill TLB', String(a.pfn)],
    };
    function split(physical: boolean) {
        const q = physical ? a.pfn : a.vpn, valid = !physical || a.valid;
        const type = physical ? (zh ? '物理地址' : 'Physical') : (zh ? '虚拟地址' : 'Virtual');
        const word = (physical ? (zh ? '页框 ' : 'Frame ') : (zh ? '虚页 ' : 'Page ')) + (valid ? q : '—');
        const right = (zh ? '偏移 ' : 'Offset ') + a.offset;
        const y = physical ? bot : top, eq = y + (physical ? (compact ? 54 : 39) : compact ? -43 : -36);
        const value = physical ? a.pa : p.virtual!, math = value + '=' + q + '\\times ' + a.bytes + '+' + a.offset;
        const wideEquation = compact && math.length > 34;
        return _jsxs("g", { children: [_jsx(Label, { "x": w * (wideEquation ? .12 : .143), "y": eq + 6, "width": w * (wideEquation ? .22 : .26), "text": type + ' B', "size": 16, "tone": muted }), valid ? _jsx("g", { ...spot(physical ? 'address' : 'virtual', type + ' ' + value + ' B'), children: _jsx(MathLine, { "x": w * (wideEquation ? .61 : .625), "y": eq, "w": w * (wideEquation ? .76 : .73), "h": 30, "math": math, "size": wideEquation ? 14 : Math.min(17, w * .67 / (math.length * .53)) }) }) : _jsx(Label, { "x": w * .61, "y": eq + 6, "width": w * .65, "text": zh ? '等待页框号' : 'Waiting for a frame number', "size": 16, "tone": muted }), _jsx(Keycap, { "x": x, "y": y, "w": w * .43, "h": 36, "value": word, "size": 19, "id": physical ? 'PFN' : 'VPN', "kind": !valid ? 'ghost' : physical ? 'gold' : 'solid' }), _jsx(Keycap, { "x": u, "y": y, "w": w * (dense ? .29 : .31), "h": 36, "value": right, "size": 17, "tone": teal, "id": physical ? 'PFNr' : 'VPNr', "kind": valid ? 'tint' : 'ghost' }), _jsx(Tap, { "x": x, "y": y, "w": w * .43, "h": 39, "control": "time", "value": physical ? a.path.indexOf('address') : 0, "label": word })] });
    }
    const gap = (zh ? '每页 ' : 'Page size ') + a.bytes + ' B    ·    ' + (zh ? '缺页 ' : 'Faults ') + Number(a.fault) + (zh ? ' 次' : '');
    const px = X(checks.length - 1);
    return _jsxs("g", { children: [_jsx(Pointer, { "x": u, "y": top + 20, "u": u, "v": bot - 20, "dash": true, "tone": teal }), _jsx("rect", { "x": u - w * (dense ? .066 : .112), "y": middle - 14, "width": w * (dense ? .132 : .224), "height": 28, "fill": paper }), _jsx("g", { ...spot('same-offset', zh ? '偏移不变' : 'Offset unchanged'), children: _jsx(Label, { "x": u, "y": middle + 6, "width": w * (dense ? .13 : .205), "text": zh ? '不变' : dense ? 'Same' : 'Unchanged', "size": 16, "strong": true, "tone": teal }) }), _jsx(Pointer, { "x": x, "y": top + 19, "u": X(0), "v": middle - bh / 2 - 1, "cy": middle - bh / 2 - 2, "cx": X(0), "tone": a.i ? blue : line, "dash": !a.i, "head": 6 }), _jsx(Pointer, { "x": px, "y": middle + bh / 2, "u": x, "v": bot - 19, "cx": x, "cy": middle + bh / 2 + 6, "tone": a.valid ? blue : line, "dash": !a.valid, "head": 6 }), checks.map((key, j) => {
                const at = j + 1, seen = at <= a.i, active = at === a.i, here = X(j);
                const risk = key === 'fault' || (key === 'tlb' && a.miss);
                const [title, val] = labels[key]!, tone = !seen ? muted : risk ? warm : blue;
                const code = seen ? val! : '—';
                const longFrame = compact && seen && a.pfn >= 100 && (key === 'pte' || key === 'pagein');
                return _jsxs("g", { "key": key, children: [j > 0 && _jsx(Pointer, { "x": X(j - 1) + box / 2, "y": middle, "u": here - box / 2, "v": middle, "tone": seen ? blue : line, "head": 6 }), _jsxs("g", { ...spot(key, title + ' · ' + code), children: [_jsx("rect", { "x": here - box / 2, "y": middle - bh / 2, "width": box, "height": bh, "rx": 6, "fill": seen ? tint(tone, active ? 17 : 7) : paper, "stroke": seen ? tone : line, "strokeWidth": active ? 2.8 : 1.5, "strokeDasharray": seen ? undefined : '4 3' }), _jsx(Label, { "x": here, "y": middle - (longFrame ? 14 : 6), "width": box - 4, "text": title!, "size": longFrame ? 15 : 16, "tone": seen ? navy : muted }), longFrame && _jsx(Label, { "x": here, "y": middle + 5, "width": box - 4, "text": zh ? '页框' : 'Frame', "size": 15, "tone": tone }), _jsx(Label, { "x": here, "y": middle + (longFrame ? 24 : 17), "width": box - 3, "text": longFrame ? String(a.pfn) : code, "size": longFrame ? 15 : 17, "tone": tone, "strong": true })] }), _jsx(Tap, { "x": here, "y": middle, "w": box + 6, "h": bh, "control": "time", "value": at, "label": title! })] });
            }), split(false), split(true), _jsx(Label, { "x": w / 2, "y": h - (compact ? 44 : 41), "width": w - 30, "text": gap, "size": 16, "tone": a.fault ? warm : navy, "strong": true, "id": "faults" }), _jsx(Options, { "x": 6, "y": h - 13, "w": w - 12, "items": zh ? ['TLB 空', 'TLB 命中', '页未调入'] : ['Cold TLB', 'TLB hit', 'Absent page'], "control": "mode", "selected": p.mode! })] });
}
function Parity({ p, t, compact, zh }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, a = parityWord(p), dx = (w - 33) / 9;
    const X = (i: number) => 9 + dx * (i + .5) + (i === 8 ? 15 : 0);
    const top = compact ? 89 : 76, bot = compact ? 244 : 194, cy = (top + bot) / 2, dy = compact ? 38 : 34;
    const message = t < 3 ? (zh ? '从左到右，数一数 1 能否配成对' : 'Pair the ones from left to right') :
        a.detected ? (zh ? '有一个 1 落单，能报错，不能定位' : 'One left over · error detected, location unknown') :
            a.count ? (zh ? '1 都成对，位却变了，漏检' : 'All paired · changed bits went undetected') :
                (zh ? '没有翻转，校验通过' : 'No flipped bits · parity passes');
    const count = a.bits.reduce((s, v) => s + v, 0), parity = (count % 2 === 0);
    function pairs(bits: number[], y: number, sign: number) {
        const which = bits.flatMap((bit, i) => bit ? [i] : []);
        return which.map((pos, i) => {
            if (i % 2)
                return null;
            const left = X(pos), end = which[i + 1], topEdge = y + sign * (dy / 2 + 1);
            const tone = end === undefined ? warm : teal;
            return _jsx("g", { "key": i, ...spot((sign > 0 ? 'rx' : 'tx') + 'pair' + i, end === undefined ?
                    (zh ? '落单的 1' : 'Unpaired one') : (zh ? '两个 1 配成一对' : 'Paired ones')), children: end === undefined ? _jsx("circle", { "cx": left, "cy": topEdge + sign * 12, "r": 5, "stroke": tone, "fill": "none", "strokeWidth": 2.6 }) : _jsx("path", { "d": `M${left} ${topEdge}v${sign * 13}H${X(end)}v${-sign * 13}`, "stroke": tone, "fill": "none", "strokeWidth": 2.6 }) });
        });
    }
    const sentOnes = a.original.slice(0, t >= 1 ? 9 : 8).reduce((s, v) => s + v, 0);
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .207, "y": 24, "width": w * .394, "text": (zh ? '发送 ' : 'Send ') + p.byte, "size": 18, "strong": true, "tone": navy, "id": "sent" }), _jsx(Label, { "x": w * .615, "y": 24, "width": w * .39, "text": zh ? sentOnes + ' 个 1' : sentOnes + ' ones', "size": 17, "tone": teal }), _jsx(Label, { "x": X(8), "y": 24, "width": dx + 5, "text": zh ? '校验' : 'P', "size": 15, "tone": muted }), _jsx(Guide, { "x": X(8) - dx * .5 - 7, "y": 36, "u": X(8) - dx * .5 - 7, "v": bot + 37, "color": line }), t >= 1 && pairs(a.original, top, -1), t >= 3 && pairs(a.bits, bot, 1), seq(9).map(i => {
                const x = X(i), flip = !!a.flips[i], name = i === 8 ? (zh ? '校验位' : 'parity') : 'd' + (7 - i);
                const on = i < 8 || t >= 1, change = flip && t >= 2;
                const value = p.mask! ^ (1 << (8 - i));
                const r = Math.min(15, dx * .34), heading = (zh ? '翻转 ' : 'Flip ') + name;
                return _jsxs("g", { "key": i, children: [_jsx(Pointer, { "x": x, "y": top + dy / 2 + 3, "u": x, "v": bot - dy / 2 - 2, "tone": flip ? warm : line, "dash": !flip, "head": 6, "width": 2.1 }), _jsx(Keycap, { "x": x, "y": top, "w": dx - 5, "h": dy, "size": 19, "value": on ? a.original[i]! : '·', "id": 'row0bit' + i, "word": name + ' · ' + (on ? a.original[i] : '—'), "tone": i === 8 ? teal : blue, "kind": !on ? 'ghost' : a.original[i] ? 'solid' : 'plain' }), _jsx(Keycap, { "x": x, "y": bot, "w": dx - 5, "h": dy, "size": 19, "value": t >= 2 ? a.bits[i]! : '·', "id": 'row1bit' + i, "word": name + ' · ' + (t >= 2 ? a.bits[i] : '—'), "tone": i === 8 ? teal : blue, "kind": t < 2 ? 'ghost' : change ? 'gold' : a.bits[i] ? 'solid' : 'plain' }), t > 1 && t < 2 && _jsx("circle", { "cx": x, "cy": mix(top + dy / 2, bot - dy / 2, ramp(t - 1)), "r": 5, "fill": flip ? warm : blue }), _jsx("circle", { "cx": x, "cy": cy, "r": r, "fill": flip ? tint(warm, 12) : paper, "stroke": flip ? warm : line, "strokeWidth": 2 }), _jsx(Label, { "x": x, "y": cy + 6, "text": flip ? '×' : '·', "size": 20, "tone": flip ? warm : muted, "width": dx - 6, "strong": true }), _jsx(Tap, { "x": x, "y": cy, "w": dx, "h": 44, "control": "mask", "label": heading, "value": value })] });
            }), _jsx(Label, { "x": w * .185, "y": h - 58, "width": w * .33, "text": (zh ? '收到 ' : 'Got ') + (t >= 2 ? a.data : '—'), "size": 18, "tone": blue, "strong": true, "id": "byte" }), _jsx(Label, { "x": w * .502, "y": h - 58, "width": w * .27, "text": t >= 2 ? (zh ? count + ' 个 1' : count + ' ones') : '—', "tone": parity || t < 3 ? teal : warm, "size": 17, "id": "count" }), _jsx(Label, { "x": w * .815, "y": h - 58, "width": w * .34, "text": zh ? '翻转 ' + a.count + ' 位' : 'Flipped ' + a.count, "size": 16, "tone": a.count ? warm : muted, "id": "changes" }), _jsx(Label, { "x": w / 2, "y": h - 18, "width": w - 16, "size": 18, "strong": true, "text": message, "id": "warn", "tone": t < 3 ? navy : a.count ? warm : teal })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    addressmap: Address, eviction: Eviction, parity: Parity, iproute: Internet, tcpwindow: Window, congestion: Reno,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */