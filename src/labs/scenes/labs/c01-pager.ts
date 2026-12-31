// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-pager.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { pager } from "../../../core/model/lecture/labs/memory.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Keycap,line,navy,Pointer } from "./c01-ink.js";
import { blue,Guide,muted,type SceneProps,seq,spot,teal,warm } from "./paper.js";
import { Label,mix,Options,ramp,Tap } from "./step-paper.js";
export function Eviction({ p, t, zh, compact, counterpart }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320, frames = p.frames!, policy = p.policy ? 'LRU' : 'FIFO';
    const alt = frames === 4 || frames === 7 ? frames - 1 : frames + 1;
    const c = Math.min(12, Math.floor(t)), f = ramp(Math.min(1, t - c));
    const main = pager(p, c), second = counterpart ? pager(p, Math.max(0, c - 1)) : pager({ ...p, frames: alt }, c);
    const refs = main.seq, next = refs[c], page = refs[c - 1];
    const double = !!compact && refs.some(v => v >= 100), cols = double ? 6 : 12;
    const lead = compact ? 56 : 78, dx = (w - lead - 6) / cols;
    const top = compact ? 56 : 50, dy = compact ? 83 : 72;
    const X = (i: number) => lead + dx * (.5 + i % cols), Y = (i: number) => top + Math.floor(i / cols) * dy;
    const caption = policy + '   ·   ' + (c ? (zh ? '第 ' + c + ' 次读 ' + page : 'Read ' + c + ' · page ' + page) : (zh ? '页框全空' : 'Empty frames'));
    const guide = zh ? '● 命中    × 缺页' : '● Hit   × Fault';
    const sizes = counterpart ? [frames] : [frames, alt];
    const gap = compact ? 23 : 18;
    const base = double ? 214 : compact ? 146 : 132;
    const pitch = double ? 64 : compact ? 89 : 73;
    const rows = counterpart ? [main] : [main, second], same = main.queue.includes(next!) === second.queue.includes(next!);
    const left = compact ? 81 : 113;
    const len = Math.min(compact ? 72 : 96, (w - left - 6) / Math.max(...sizes));
    const extra = (frames > alt ? main.faults - second.faults : second.faults - main.faults);
    const verdict = () => {
        if (!counterpart && c === 12) {
            const small = Math.min(alt, frames), big = small + 1;
            if (!extra)
                return zh ? '页框增加 1 个，缺页次数一样' : 'One extra frame · same fault count';
            return zh ? big + ' 框比 ' + small + ' 框' + (extra > 0 ? '多' : '少') + '缺页 ' + Math.abs(extra) + ' 次' :
                big + ' vs ' + small + ' frames · ' + Math.abs(extra) + (extra > 0 ? ' more faults' : ' fewer faults');
        }
        if (!counterpart && !same && next !== undefined) {
            const keep = main.queue.includes(next) ? frames : alt, lose = keep === frames ? alt : frames;
            return zh ? '下一页 ' + next + ' 还在 ' + keep + ' 框队列，' + lose + ' 框队列里没有' :
                'Next page ' + next + ' · held with ' + keep + ' frames, absent with ' + lose;
        }
        return p.policy ? (zh ? '左端先换出，命中移到最右' : 'Evict left · hits move to the right') :
            (zh ? '左端先换出，命中不改变顺序' : 'Evict left · hits keep their position');
    };
    function queue(q: typeof main, n: number, y: number, j: number) {
        const original = j === 0, color = original ? blue : teal, prefix = original ? '' : 'other-';
        const before = !!counterpart && !original, framesLabel = n + (zh ? ' 框' : ' frames');
        const title = before ? (zh ? '上一步' : 'Previous') : framesLabel;
        const detail = before ? title + ' · ' + framesLabel : title;
        const status = q.now?.out !== undefined ? (zh ? '换出 ' : 'Out ') + q.now.out :
            q.now?.hit ? (zh ? '本次命中' : 'Hit') : (zh ? '无换出' : 'No eviction');
        const hits = q.history.length - q.faults;
        const stats = (zh ? '命中 ' : 'Hits ') + hits + '   ·   ' + (zh ? '缺页 ' : 'Faults ') + q.faults;
        const center = (w + left - 6) / 2, rowY = y + (compact && !double ? 41 : 32);
        const slot = (i: number) => center + (i - (n - 1) / 2) * len;
        const cap = len - 6, word = q.queue.join(' → ') || '—', height = compact ? 34 : 30;
        const advance = next === undefined || before ? -1 : q.queue.indexOf(next);
        const intent = advance < 0 && (n === q.queue.length || c === 0) ? 0 : advance < 0 ? q.queue.length : advance;
        return _jsxs("g", { children: [_jsx("g", { ...spot(prefix + 'frames', detail), children: _jsx(Label, { "x": left / 2, "y": y, "width": left - 5, "text": title, "tone": color, "size": 17, "strong": true }) }), _jsx(Label, { "x": w * .465, "y": y, "width": w * .455, "text": stats, "tone": navy, "size": 17, "strong": true, "id": prefix + 'stats' }), _jsx(Label, { "x": w * .834, "y": y, "width": w * .31, "text": status, "size": 16, "tone": q.now?.out !== undefined ? warm : muted, "id": prefix + 'out' }), _jsxs("g", { ...spot(prefix + 'resident', detail + ' · ' + word), children: [q.now?.out !== undefined ? _jsxs("g", { children: [_jsx(Keycap, { "x": left * .41, "y": rowY, "w": left * .61, "h": height - 3, "value": q.now.out, "kind": "tint", "tone": warm, "size": 16 }), _jsx(Pointer, { "x": slot(0) - cap / 2 - 1, "y": rowY, "u": left * .74, "v": rowY, "tone": warm, "head": 5, "width": 2 })] }) : _jsx(Label, { "x": left * .46, "y": rowY + 5, "width": left - 8, "text": zh ? '队首' : 'Front', "tone": muted, "size": 15 }), seq(n).map(i => {
                            const v = q.queue[i], recent = v !== undefined && v === refs[q.history.length - 1];
                            const keep = !before && next !== undefined && v === next;
                            return _jsxs("g", { "key": i, children: [_jsx(Keycap, { "x": slot(i), "y": rowY, "w": cap, "h": height, "value": v ?? '·', "id": prefix + 'queued' + i, "kind": v === undefined ? 'ghost' : keep ? 'gold' : recent ? 'solid' : 'tint', "tone": color, "size": 17 }), keep && _jsx("path", { "d": `M${slot(i)} ${rowY - height / 2}l-5 -6h10z`, "fill": navy })] });
                        }), !before && next !== undefined && f > 0 && _jsx("circle", { "cx": mix(center, slot(intent), f), "cy": rowY - height / 2 - 6, "r": 3.6, "fill": color })] }), !original && !before && _jsx(Tap, { "x": left / 2, "y": y - 5, "w": left, "h": 33, "control": "frames", "value": n, "at": "keep", "label": title })] });
    }
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .30, "y": 21, "width": w * .57, "text": caption, "tone": navy, "size": 17, "strong": true, "id": "access" }), _jsx(Label, { "x": w * .795, "y": 21, "width": w * .39, "text": guide, "tone": muted, "size": 16 }), seq(double ? 2 : 1).map(k => _jsxs("g", { "key": k, children: [_jsx(Label, { "x": lead / 2, "y": top + k * dy + 5, "width": lead - 6, "text": zh ? '页号' : 'Page', "tone": muted, "size": 15 }), sizes.map((n, j) => _jsx(Label, { "key": j, "x": lead / 2, "y": top + k * dy + 31 + gap * j, "width": lead - 6, "text": n + (zh ? ' 框' : ' fr.'), "tone": j ? teal : blue, "size": 15, "strong": true }))] })), refs.map((v, i) => {
                const x = X(i), y = Y(i), at = i + 1 === c;
                const label = (i + 1) + ' · ' + v;
                return _jsxs("g", { "key": i, children: [_jsx(Keycap, { "x": x, "y": y, "w": dx - 3, "h": compact ? 29 : 27, "value": v, "size": 17, "word": label, "id": 'ref' + i, "kind": at ? 'solid' : i === c ? 'gold' : i < c ? 'tint' : 'plain' }), rows.map((q, j) => {
                            const s = q.history[i];
                            return s && _jsx(Label, { "key": j, "x": x, "y": y + 31 + gap * j, "width": dx - 4, "text": s.hit ? '●' : '×', "size": 16, "tone": s.hit ? teal : warm, "strong": true, "id": (j ? 'other-' : '') + 'result' + i });
                        }), _jsx(Tap, { "x": x, "y": y, "w": dx, "h": 36, "value": i + 1, "control": "time", "label": label })] });
            }), !double && _jsx(Guide, { "x": 12, "y": base - 23, "u": w - 12, "v": base - 23, "color": line }), queue(main, frames, base, 0), queue(second, counterpart ? frames : alt, base + pitch, 1), _jsx(Label, { "x": w / 2, "y": h - (compact ? 57 : 52), "width": w - 12, "text": verdict(), "size": 17, "strong": true, "tone": !counterpart && c === 12 && extra > 0 ? warm : navy, "id": "conclusion" }), _jsx(Options, { "x": 10, "y": h - 17, "w": w - 20, "items": ['FIFO', 'LRU'], "control": "policy", "selected": p.policy! })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */