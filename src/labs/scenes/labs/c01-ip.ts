// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-ip.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { inspectIP } from "../../../core/model/lecture/labs/memory-net.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { line,navy,tint } from "./c01-ink.js";
import { blue,Drag,Guide,MathLine,muted,paper,type SceneProps,spot,teal,warm } from "./paper.js";
import { Label,Tap } from "./step-paper.js";
export function Internet({ p, t, compact, zh, counterpart }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, a = inspectIP(p, t), size = p.payload!, pos = p.probe!;
    const width = w - 42, max = Math.max(size, counterpart?.payload ?? 0), X = (n: number) => 21 + n * width / max;
    const address = '192.0.2.' + p.dest, chosen = a.chosen;
    const segment = compact ? 34 : 31, route = a.hop === 0;
    const rx = (b: number) => w * .35 + (w * .65 - 17) * b / 256;
    const ry = (i: number) => route ? (compact ? 66 + i * 46 : 56 + i * 36) : (compact ? 53 + i * 26 : 44 + i * 21);
    const current = a.dropped ? a.drop : a.hop, first = compact ? 169 : 142, last = compact ? 255 : 218;
    const byte = X(pos < size ? pos : size), part = a.part;
    const lookup = (hop: number) => inspectIP(p, hop === 0 ? 1 : hop + 1);
    const parent = lookup(current - 1).part;
    const bound = (b: {
        start: number;
        size: number;
    }) => '[' + b.start + ', ' + (b.start + b.size) + ')';
    const hopLabel = (i: number) => !i ? (zh ? '原数据' : 'Original') : (zh ? '第 ' + i + ' 跳' : 'Hop ' + i) + ' · MTU ' + (i === 1 ? p.mtu : p.next);
    const underline = zh ? '片偏移 ' : 'Offset ';
    const caption = t >= 1 ? (zh ? '下一跳 ' : 'Via ') + chosen.via + '  /' + chosen.bits : (zh ? '查前缀' : 'Find prefix');
    const detail = !part ? (zh ? '字节 ' + pos + ' 超出原数据' : 'Byte ' + pos + ' outside the payload') :
        (zh ? '字节 ' : 'Byte ') + pos + '   ·   ' + bound(part) + '   ·   ' + part.size + ' B';
    function fragments(hop: number, y: number) {
        const f = lookup(hop), selected = f.part, txt = hopLabel(hop) + '   ·   ' + f.parts.length + (zh ? ' 片' : ' parts');
        const prefix = hop === current ? '' : 'parent-';
        return _jsxs("g", { children: [_jsx(Label, { "x": w * .323, "y": y - segment / 2 - 11, "width": w * .62, "text": txt, "size": 16, "tone": navy, "strong": true, "id": prefix + 'n' }), _jsx(Label, { "x": w * .821, "y": y - segment / 2 - 11, "width": w * .33, "size": 16, "tone": selected ? blue : muted, "text": underline + (selected ? selected.start / 8 : '—'), "id": prefix + 'offset' }), f.dropped ? _jsxs("g", { children: [_jsx("rect", { "x": X(0), "y": y - segment / 2, "width": X(size) - X(0), "height": segment, "rx": 4, "fill": tint(warm, 10), "stroke": warm, "strokeDasharray": "5 4" }), _jsx(Label, { "x": w / 2, "y": y + 6, "width": w - 36, "size": 17, "text": zh ? 'DF = 1，超过 MTU，丢弃' : 'DF = 1 · too large · dropped', "tone": warm, "strong": true, "id": "drop" })] }) : f.parts.map((b, i) => {
                    const x = X(b.start), dx = X(b.start + b.size) - x, on = b === selected;
                    const label = bound(b) + ' · ' + b.size + ' B · MF ' + Number(b.more);
                    const color = on ? blue : i % 2 ? teal : navy;
                    const text = String(b.size);
                    return _jsxs("g", { "key": i, ...spot(prefix + 'part' + i, label), children: [_jsx("rect", { "x": x, "y": y - segment / 2, "width": dx, "height": segment, "rx": Math.min(3, dx / 8), "stroke": on ? blue : line, "strokeWidth": Math.min(dx / 3, on ? 2.6 : 1.3), "fill": tint(color, on ? 19 : i % 2 ? 12 : 5) }), dx >= text.length * 10 + 6 && _jsx(Label, { "x": x + dx / 2, "y": y + 5, "width": dx - 3, "text": text, "size": 16, "tone": on ? blue : navy, "strong": on })] });
                }), !f.dropped && _jsxs("g", { children: [_jsx("path", { "d": `M${byte} ${y + segment / 2}l-7 10h14z`, "fill": warm, "stroke": paper }), _jsx(Guide, { "x": byte, "y": y - segment / 2, "u": byte, "v": y - segment / 2 + 5, "color": warm, "dash": false, "width": 2.6 }), _jsx(Guide, { "x": byte, "y": y + segment / 2, "u": byte, "v": y + segment / 2 - 5, "color": warm, "dash": false, "width": 2.6 }), _jsx(Drag, { "cx": byte, "cy": y + segment / 2 + 5, "r": 21, "control": "probe", "fixed": true, "value": x => Math.min(size - 1, Math.max(0, Math.floor((x - 21) * max / width))) })] })] });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .308, "y": 20, "width": w * .594, "size": 17, "text": address + '  ·  ' + size + ' B', "tone": navy, "strong": true, "id": "dest" }), _jsx(Label, { "x": w * .803, "y": 20, "width": w * .366, "size": 17, "text": caption, "tone": blue, "strong": true, "id": "via" }), a.routes.map((r, i) => {
                const y = ry(i), x = rx(r.net), hit = a.match.includes(r), active = t >= 1 && chosen === r;
                const tone = active ? blue : hit ? teal : muted, height = route ? 19 : 11, name = '.' + r.net + '/' + r.bits + ' → ' + r.via;
                return _jsxs("g", { "key": i, ...spot('route' + i, name), children: [_jsx(Label, { "x": w * .169, "y": y + 5, "width": w * .31, "text": name, "tone": tone, "strong": active, "size": 16 }), _jsx(Guide, { "x": rx(0), "y": y, "u": rx(256), "v": y, "color": line }), _jsx("rect", { "x": x, "y": y - height / 2, "width": rx(256) - x, "height": height, "rx": 3, "stroke": tone, "strokeWidth": active ? 2.4 : 1.4, "fill": active ? blue : tint(tone, 14), "strokeDasharray": hit ? undefined : '4 4' }), hit && _jsx("circle", { "cx": rx(p.dest! + .5), "cy": y, "r": 4, "fill": active ? paper : tone, "stroke": tone }), _jsx(Tap, { "x": w / 2, "y": y, "w": w - 8, "h": route ? 36 : compact ? 26 : 21, "control": "dest", "value": r.net + 7, "label": '192.0.2.' + (r.net + 7) + ' · /' + r.bits })] });
            }), _jsx(Guide, { "x": rx(p.dest! + .5), "y": ry(0) - 11, "u": rx(p.dest! + .5), "v": ry(2) + 11, "color": warm, "width": 2 }), current > 0 && parent && part && _jsx("path", { "d": `M${X(parent.start)} ${first + segment / 2}H${X(parent.start + parent.size)}
      L${X(part.start + part.size)} ${last - segment / 2}H${X(part.start)}Z`, "fill": blue, "opacity": .082 }), current > 0 && fragments(current - 1, first), fragments(current, last), a.dropped ? _jsx(Label, { "x": w / 2, "y": h - 29, "width": w - 14, "text": zh ? '停在第 ' + current + ' 跳，没有可转发的片' : 'Stopped on hop ' + current + ' · no fragments forwarded', "tone": warm, "size": 17, "strong": true, "id": "blocked" }) : _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h - (compact ? 71 : 49), "width": w - 12, "text": detail, "size": 17, "tone": part ? navy : warm, "strong": true, "id": "size" }), part && _jsxs("g", { children: [_jsx(MathLine, { "x": w * .365, "y": h - (compact ? 34 : 20), "w": w * .59, "h": 31, "math": part.start + '\\div 8=' + part.start / 8, "size": 17 }), _jsx(Label, { "x": w * .82, "y": h - (compact ? 28 : 14), "width": w * .31, "size": 17, "text": 'MF = ' + Number(part.more), "id": "mf", "tone": teal, "strong": true })] })] })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */