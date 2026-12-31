// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/flowcontrol.tsx.
import { allowance, limitName } from "../../../core/model/lecture/labs/flowcontrol.js";
import { clamp,fmt } from "../../../core/model/lecture/labs/lab-kit.js";
import { digits, niceTop } from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { blue, Drag, faint, Guide, ink, muted, paper, PlaceOnAxis, type SceneProps,seq, spot, Tag, teal, useMark, waitingForMark, warm } from "./paper.js";
import { Label } from "./step-paper.js";
/** 三行共用从 0 开始的一把尺，余量从已发未确认的右端量起。 */
function Windows(v: SceneProps) {
    const { p, t, zh, compact, counterpart } = v;
    const s = allowance(p), mark = useMark(), waiting = waitingForMark(mark), w = compact ? 400 : 640, h = compact ? 400 : 320;
    const left = compact ? 31 : 45, width = w - left * 2, Y = compact ? 52 : 44, dy = compact ? 80 : 64;
    const max = (a: typeof p) => Math.max(1, a.flight!, a.rwnd!, a.cwnd!);
    const ruler = v.rulers?.filter(r => ['cwnd', 'rwnd', 'flight'].includes(r.key)).map(r => r.max) ?? [];
    const domain = niceTop(Math.max(max(p), counterpart ? max(counterpart) : 0, ...ruler));
    const x = (q: number) => left + q / domain * width, cap = x(s.cap), start = x(p.flight!);
    const segments = Math.min(24, Math.ceil(domain / s.step));
    const bars = domain / s.step <= 24;
    const fullWidth = width * s.full * s.step / domain, unit = ' ' + s.unit;
    const blocks = zh ? ' 段' : ' segments';
    const label = (zh ? '还能发 ' : 'Can send ') + s.full + blocks;
    const name = limitName(p, zh);
    const explanation = !p.rwnd ? (zh ? '接收窗口关了，不能据此判断拥塞。' : 'A closed receive window does not prove congestion.') :
        p.flight! > s.cap ? (zh ? '在途数据已超过上限，先等确认。' : 'Already over the limit. Wait for an ACK.') :
            s.remainder ? (zh ? `余 ${s.remainder} B，不够再发 1 个整段。` : `${s.remainder} B left, short of one full segment.`) :
                (zh ? '总上限 ' : 'Cap ') + s.cap + unit + '  −  ' + (zh ? '在途 ' : 'in flight ') + p.flight + unit;
    const lanes = [['rwnd', zh ? '接收窗口' : 'Receive', blue], ['cwnd', zh ? '拥塞窗口' : 'Congestion', teal], ['flight', zh ? '在途' : 'In flight', ink]] as const;
    const axis = mark?.axis, gy = h - 59;
    return _jsxs("g", { "data-engineering": "flightcap", children: [lanes.map(([key, title, color], i) => {
                const y = Y + i * dy, end = x(p[key]!), number = fmt(p[key]!) + unit;
                const active = !waiting && i < 2 && s.cap === p[key] && t >= 1;
                const text = title + (i === 2 ? '' : '  ' + key);
                return _jsxs("g", { "key": key, ...spot('lane-' + key, text + ' · ' + number), children: [_jsx(Tag, { "x": left, "y": y - 20, "anchor": "start", "color": color, "size": 17, "strong": active, children: text }), _jsx(Tag, { "x": w - left, "y": y - 20, "anchor": "end", "color": color, "size": 18, "strong": true, children: number }), _jsx("rect", { "x": left, "y": y - 10, "width": width, "height": 20, "rx": 3, "fill": faint, "opacity": ".43" }), _jsx("rect", { "x": left, "y": y - 10, "width": end - left, "height": 20, "rx": 3, "fill": color, "fillOpacity": active || i === 2 ? .9 : .47 }), !waiting && i === 2 && t >= 2 && _jsx(_Fragment, { children: [_jsx("rect", { "x": start, "y": y - 10, "width": fullWidth * clamp(t - 2), "height": 20, "fill": warm }), s.remainder > 0 && _jsx("rect", { "x": start + fullWidth, "y": y - 9, "width": s.remainder * width / domain, "height": 18, "fill": "none", "stroke": warm, "strokeWidth": 1.8, "strokeDasharray": "2 3" })] }), bars && seq(segments - 1).map(j => _jsx("path", { "key": j, "d": `M${x((j + 1) * s.step)} ${y - 10}v20`, "stroke": paper, "strokeWidth": 2 })), !bars && seq(3).map(j => _jsx("path", { "key": j, "d": `M${left + (j + 1) * width / 4} ${y - 10}v20`, "stroke": paper, "strokeOpacity": ".4", "strokeWidth": 1.5 })), i === 2 ? _jsx("path", { "d": `M${end} ${y - 14}v28`, "stroke": color, "strokeWidth": 3 }) : _jsx("circle", { "cx": end, "cy": y, "r": 8, "stroke": color, "fill": paper, "strokeWidth": 3 }), _jsx(Drag, { "control": key, "cx": end, "cy": y, "value": u => (u - left) * domain / width, "fixed": true, "at": "end", "label": text })] });
            }), !waiting && t >= 1 && _jsxs("g", { ...spot('bound', name + ' · ' + fmt(s.cap) + unit), children: [seq(3).map(i => _jsx("path", { "key": i, "d": `M${cap} ${Y + dy * i - 15}v30`, "stroke": warm, "strokeWidth": 2, "strokeDasharray": "3 4" })), _jsx("path", { "d": `M${cap - 6} ${Y + 2 * dy + 25}l6-8 6 8Z`, "fill": warm })] }), _jsx(Label, { "x": w / 2, "y": Y + 2 * dy + 42, "width": w - 22, "tone": muted, "size": 16, "text": waiting || t < 1 ? (bars ? (zh ? '每格 1 段' : 'One cell per segment') :
                    (zh ? '每段 ' : 'Segment ') + s.step + unit) : name + (zh ? '  ·  上限 ' : '  ·  cap ') + digits(s.cap, 6) + unit, "id": "binding" }), axis && _jsxs("g", { children: [_jsx(Guide, { "x": left, "u": w - left, "y": gy, "v": gy, "color": faint, "width": 6, "dash": false }), seq(Math.min(12, axis.max) + 1).map(i => _jsx(Guide, { "key": i, "x": left + width * i / Math.min(12, axis.max), "u": left + width * i / Math.min(12, axis.max), "y": gy - 6, "v": gy + 6, "color": muted, "dash": false })), _jsx(Tag, { "x": left, "y": gy + 25, "size": 15, "color": muted, children: "0" }), _jsx(Tag, { "x": w - left, "y": gy + 25, "size": 15, "anchor": "end", "color": muted, children: axis.max + blocks }), mark?.value !== undefined && _jsx("circle", { "cx": left + width * mark.value / axis.max, "cy": gy, "r": 10.5, "fill": "none", "stroke": warm, "strokeWidth": 3, "strokeDasharray": "4 4" }), !waiting && t >= 3 && _jsx("circle", { "cx": left + width * s.full / axis.max, "cy": gy, "r": 6.5, "fill": blue }), _jsx(PlaceOnAxis, { "x": left - 16, "y": gy - 20, "width": width + 32, "height": 45, "unit": width / axis.max, "zero": left })] }), _jsx(Label, { "x": w / 2, "y": axis ? h - 9 : h - 44, "width": w - 15, "strong": true, "text": waiting ? (zh ? '你会再发几个整段？' : 'How many more full segments?') :
                    t < 2 ? (zh ? '先看哪一条更短。' : 'Find the shorter limit.') : t < 3 ? (zh ? '在途量已经占了一部分。' : 'In-flight data uses up space.') : label, "size": 19, "tone": waiting ? ink : warm, "id": "remaining" }), !mark && _jsx(Label, { "x": w / 2, "y": h - 12, "width": w - 10, "text": explanation, "size": 16, "tone": muted, "id": "cap-rule" })] });
}
export const views = { flightcap: Windows };
