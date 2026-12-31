// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/c01-growing.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { arrayFilm, arraySteps } from "../../../core/model/lecture/labs/structures-linear.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { line, navy, Pointer, Swash,tint } from "./c01-ink.js";
import { blue, Drag, Guide, muted, paper, type SceneProps,seq, spot, teal, warm } from "./paper.js";
import { Label, mix, ramp } from "./step-paper.js";
export function Growing({ p, t, zh, compact, rulers, counterpart }: SceneProps) {
    const w = compact ? 400 : 640, h = compact ? 400 : 320;
    const { now: a, next, i, f, end } = arrayFilm.at(p, t);
    const other = counterpart ? arrayFilm.at(counterpart, t).now : undefined;
    const stop = i === end && a.size < p.n!;
    const old = a.prior || a.cap, n = a.moving || stop ? a.size + 1 : a.size;
    const oldSize = a.moving || stop ? a.size : Math.max(0, a.size - 1);
    const copied = a.moving ? a.writes : a.size;
    const changing = a.prior > 0, copying = a.moving && next.copied > a.copied;
    const plain = a.cap === old, limit = Math.max(8, a.cap, other?.cap ?? 0);
    const left = compact ? 82 : 102, len = w - left - 21, step = len / limit;
    const block = limit > 32;
    const top = compact ? 94 : 66, bottom = compact ? 203 : 151, bh = compact ? 40 : 35;
    const x = (j: number) => left + step * (j + .5);
    const nextAppend = !next.moving && next.size === a.size + 1;
    const action = zh ? ['翻倍', '多开 1 格', '固定长度'] : ['Double', 'Grow by 1', 'Fixed'];
    const reason = stop ? (zh ? '已满，追加失败' : 'Full · append failed') :
        !n ? (zh ? '先留出空位' : 'Reserve empty slots') :
            a.moving ? (a.writes ? (zh ? '旧项已搬完，新项还在等' : 'Copied · new item still waiting') :
                (zh ? '另开一排，先搬旧项' : 'Allocate, then copy')) :
                (changing ? (zh ? '搬 ' + oldSize + ' 项，再写入 1 项' : 'Copy ' + oldSize + ' and write 1') :
                    (zh ? '有空位，直接写入' : 'Room to append'));
    const delta = arraySteps(p).slice(0, i + 1).map(s => s.copied)
        .map((v, j, all) => v - (all[j - 1] ?? 0)).filter(Boolean);
    const parts = delta.length <= 5 ? delta.join(' + ') : delta.slice(0, 2).join(' + ') + ' + … + ' + delta.at(-1);
    const tally = (zh ? '累计搬动  ' : 'Copies  ') + (delta.length > 1 ? parts + ' = ' : '') + a.copied;
    const role = zh ? (n ? '第 ' + n + ' 项' : '空数组') : (n ? 'Item ' + n : 'Empty');
    const policy = action[p.growth!]!;
    const rail = rulers?.find(c => c.key === 'n'), lo = rail?.min ?? 1, hi = rail?.max ?? 32;
    const knob = (n: number) => 22 + (w - 44) * (n - lo) / Math.max(1, hi - lo);
    const strip = (before: boolean) => {
        const total = before ? old : a.cap, count = before ? oldSize : copied, y = before ? top : bottom;
        const label = zh ? (before ? '原来' : '现在') : (before ? 'Before' : 'Now');
        const added = !before && !a.moving && !stop && n > 0;
        const desc = label + ' ' + count + ' / ' + total;
        const tag = before ? 'previous' : 'capacity';
        return _jsxs("g", { ...spot(tag, desc), children: [_jsx(Label, { "x": left / 2, "y": y - 4, "width": left - 12, "text": label, "size": 16, "tone": muted }), _jsx(Label, { "x": left / 2, "y": y + 16, "width": left - 9, "text": count + '/' + total, "size": 17, "tone": before ? muted : navy, "strong": true }), block ? _jsxs("g", { children: [_jsx("rect", { "x": left, "y": y - bh / 2, "width": total * step, "height": bh, "fill": "none", "stroke": line, "strokeWidth": 2 }), _jsx("rect", { "x": left, "y": y - bh / 2, "width": step * (count + (!before && copying ? a.size * ramp(f) : 0)), "height": bh, "fill": before ? teal : blue, "opacity": before ? .43 : .76 }), added && _jsx("path", { "d": `M${left + step * count} ${y - bh / 2 - 6}v${bh + 12}`, "stroke": warm, "strokeWidth": 2 })] }) : seq(total).map(j => {
                    const used = j < count, hot = added && j === count - 1, xx = x(j);
                    const width = step - Math.min(4, step * .15);
                    const tone = before ? teal : hot ? warm : blue;
                    const pending = !before && j === a.size && a.moving;
                    return _jsxs("g", { "key": j, ...spot((before ? 'old' : 'slot') + j, (zh ? '第 ' + (j + 1) + ' 格' : 'Slot ' + (j + 1)) + (used ? ' ✓' : ' ∅')), children: [_jsx("rect", { "x": xx - width / 2, "y": y - bh / 2, "width": width, "height": bh, "rx": Math.min(width / 4, 5), "fill": used ? hot ? 'var(--lab-ochre)' : tint(tone, before ? 14 : 21) : paper, "stroke": pending ? warm : used ? tone : line, "strokeWidth": hot || pending ? 2.5 : 1.5, "strokeDasharray": pending ? '4 4' : undefined }), hot && _jsx("rect", { "x": xx - width / 2, "y": y - bh / 2, "width": width, "height": bh, "rx": 4, "fill": "var(--lab-amber)" }), used && (width >= 20 || j < 9 && width > 12) ? _jsx("text", { "x": xx, "y": y + 6, "fontSize": Math.min(18, width / (j >= 9 ? 1.5 : 1.1)), "fontWeight": 620, "textAnchor": "middle", "fill": hot ? '#10295e' : before ? teal : navy, "className": "dt2-lab-bare", children: j + 1 }) :
                                used && _jsx("circle", { "cx": xx, "cy": y, "r": Math.min(3, width / 3), "fill": tone }), pending && width > 19 && _jsx(Label, { "x": xx, "y": y + 6, "width": width - 3, "text": '+', "tone": warm, "strong": true })] });
                })] });
    };
    const noteY = bottom + bh / 2 + (compact ? 35 : 29);
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .16, "y": 24, "width": w * .29, "size": 18, "text": role, "tone": navy, "strong": true }), _jsx(Label, { "x": w * .46, "y": 24, "width": w * .29, "size": 17, "text": policy, "tone": muted }), _jsx(Label, { "x": w * .79, "y": 24, "width": w * .38, "size": 18, "text": (zh ? '本次写 ' : 'Writes ') + a.writes, "tone": blue, "strong": true, "id": "writes" }), strip(true), strip(false), changing && !block && seq(oldSize).map(j => {
                const u = top + bh / 2 + 5, v = bottom - bh / 2 - 5;
                const phase = ramp(Math.max(0, Math.min(1, f * 1.8 - .8 * j / Math.max(oldSize - 1, 1))));
                return _jsxs("g", { "key": j, children: [_jsx(Pointer, { "x": x(j), "y": u, "u": x(j), "v": v, "tone": a.writes ? teal : line, "width": 2, "head": Math.min(7, step * .39) }), copying && phase > 0 && phase < 1 && _jsx("circle", { "cx": x(j), "cy": mix(u, v, phase), "r": Math.min(5, step * .29), "fill": blue })] });
            }), !plain && block && _jsx(Pointer, { "x": left + len * .3, "y": top + bh / 2 + 5, "u": left + len * .3, "v": bottom - bh / 2 - 4, "tone": teal }), plain && !stop && n > 0 && _jsx(Pointer, { "x": x(n - 1), "y": top + bh / 2 + 4, "u": x(n - 1), "v": bottom - bh / 2 - 4, "tone": warm }), nextAppend && f > 0 && next.cap === a.cap && _jsx("circle", { "cx": x(a.size), "cy": mix(top + bh / 2 + 7, bottom, ramp(f)), "r": 5, "fill": warm }), stop && _jsx("path", { "d": `M${w - 16} ${bottom - 8}l12 16m0 -16l-12 16`, "stroke": warm, "strokeWidth": 3 }), _jsx(Label, { "x": w / 2, "y": noteY, "text": reason, "width": w - 26, "size": 18, "strong": true, "tone": stop ? warm : navy, "id": "append" }), _jsx(Swash, { "x": w / 2, "y": noteY + 26, "w": Math.min(w - 50, tally.length * 11 + 28) }), _jsx(Label, { "x": w / 2, "y": noteY + 30, "text": tally, "width": w - 30, "size": 19, "tone": navy, "strong": true, "id": "copied" }), _jsx(Label, { "x": w / 2, "y": h - 51, "width": w - 22, "text": (zh ? '要追加 ' : 'Requested ') + p.n + (zh ? ' 项' : ' items'), "size": 16, "tone": muted }), _jsx(Guide, { "x": 22, "y": h - 25, "u": w - 22, "v": h - 25, "color": line, "width": 3, "dash": false }), seq(32).map(j => _jsx("circle", { "key": j, "cx": 22 + (w - 44) * j / 31, "cy": h - 25, "r": 2, "fill": muted })), _jsx("circle", { "cx": knob(p.n!), "cy": h - 25, "r": 9, "fill": blue }), _jsx(Drag, { "cx": knob(p.n!), "cy": h - 25, "control": "n", "at": "end", "value": u => lo + (u - 22) * (hi - lo) / (w - 44) })] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */