// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/signals.tsx.
import { clamp,fmt } from "../../../core/model/lecture/labs/lab-kit.js";
import { aliasAt, aliasMatch, filterAt, samplePoint, tone } from "../../../core/model/lecture/labs/signals.js";
import { digits, niceTop } from "../../../core/model/lecture/physics/controls.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { blue, Drag, faint, Guide, ink, muted, paper, PlaceOnAxis, poly, type SceneProps,seq, spot, Tag, teal, useMark, waitingForMark, warm } from "./paper.js";
import { Label, Tap } from "./step-paper.js";
function Sampler(v: SceneProps) {
    const { p, t, compact, zh, trying } = v;
    const mark = useMark(), waiting = waitingForMark(mark), moving = mark?.phase === 'run';
    const w = compact ? 400 : 640, h = compact ? 400 : 320, left = compact ? 42 : 59, right = w - 28, dx = (right - left) / 8;
    const n = waiting ? 1 : samplePoint(t), x = (i: number) => left + i * dx, midA = compact ? 121 : 101, midB = compact ? 267 : 215;
    const amp = compact ? 48 : 35, unit = amp / p.peak!, time = 1000 * n / p.rate!;
    const values = aliasAt(p, n);
    const rate = v.rulers?.find(r => r.key === 'rate');
    const lo = rate?.min ?? p.rate! / 2, hi = rate?.max ?? p.rate! * 2;
    const start = w * .5, stop = w - 24, slider = start + (p.rate! - lo) / (hi - lo || 1) * (stop - start);
    const same = aliasMatch(p);
    const description = p.wave === 1 ? (zh ? '第 0 点已分开，起始相位要算在内。' : 'Different at n = 0. The starting phase matters.') :
        same ? (zh ? '每次采样的值都相同。' : 'Every sample matches.') :
            zh ? '同一根竖线上的两个点不总是等高。' : 'The paired samples are not always equal.';
    const frequency = (zh ? '采样率 ' : 'Sample rate ') + fmt(p.rate!) + ' Hz';
    return _jsxs("g", { "data-engineering": "aliaspair", children: [_jsx(Label, { "x": w * .25, "y": 23, "width": w * .47, "text": frequency, "id": "sample-rate", "size": 19, "strong": true }), trying ? _jsx(_Fragment, { children: [_jsx(Guide, { "x": start, "u": stop, "y": 17, "v": 17, "color": faint, "dash": false, "width": 4 }), seq(9).map(i => _jsx("path", { "key": i, "d": `M${start + (stop - start) * i / 8} 13v8`, "stroke": muted })), _jsx("circle", { "cx": slider, "cy": 17, "r": 10, "fill": paper, "stroke": blue, "strokeWidth": 3 }), _jsx(Drag, { "control": "rate", "cx": slider, "cy": 17, "value": u => lo + (hi - lo) * (u - start) / (stop - start), "fixed": true })] }) : _jsx(Label, { "x": w * .735, "y": 23, "width": w * .48, "text": 'Δt = ' + digits(1000 / p.rate!, 5) + ' ms', "tone": muted, "size": 17 }), [0, 1].map(i => {
                const first = i === 0, freq = first ? p.fa! : p.fb!, sine = first ? !!p.wave : p.wave === 2;
                const letter = first ? 'A' : 'B', color = first ? blue : teal, mid = first ? midA : midB;
                const cycles = 8 * freq / p.rate!, dense = cycles > 30;
                const show = !(waiting && !first);
                const caption = letter + '   ' + (sine ? 'sin' : 'cos') + '   ' + fmt(freq) + ' Hz';
                const reading = show && !moving ? fmt(values[i]!, 6) + ' V' : '? V';
                const labelY = mid - amp - 10;
                return _jsxs("g", { "key": i, ...spot('wave-' + i, caption + ' · n = ' + n + ' · ' + reading), children: [_jsx(Tag, { "x": left - 24, "y": labelY, "anchor": "start", "color": color, "size": 18, "strong": true, children: caption }), _jsx(Tag, { "x": right + 10, "y": labelY, "anchor": "end", "color": color, "size": 18, "strong": true, children: reading }), _jsx(Guide, { "x": left, "u": right, "y": mid, "v": mid, "dash": false, "color": muted }), [-1, 1].map(sign => _jsx(Guide, { "key": sign, "x": left, "u": right, "y": mid + sign * amp, "v": mid + sign * amp, "color": faint })), seq(9).map(j => _jsx(Guide, { "key": j, "x": x(j), "u": x(j), "y": mid - amp, "v": mid + amp + 2, "width": n === j ? 2 : 1, "dash": n !== j, "color": n === j ? ink : faint })), show && _jsx(_Fragment, { children: [dense ? _jsx(Label, { "x": (left + right) / 2, "y": mid - 13, "width": w - 68, "text": zh ? '波形太密，只画采样值。' : 'Dense wave · samples only', "size": 15, "tone": muted }) : _jsx("polyline", { "points": poly(Math.max(180, Math.ceil(cycles * 32)), z => [left + (right - left) * z, mid - amp * tone(z * cycles, sine)]), "fill": "none", "stroke": color, "strokeOpacity": ".74", "strokeWidth": 2.2 }), seq(n + 1).map(j => {
                                    const value = aliasAt(p, j)[i]!, Y = mid - unit * value;
                                    return _jsxs("g", { "key": j, ...spot('sample-' + i + '-' + j, letter + ' · n = ' + j + ' · ' + fmt(value, 6) + ' V'), children: [_jsx(Guide, { "x": x(j), "u": x(j), "y": mid, "v": Y, "color": color, "dash": false, "width": 2 }), _jsx("circle", { "cx": x(j), "cy": Y, "r": n === j ? 7.5 : 4.9, "fill": color, "stroke": paper, "strokeWidth": 1.8 })] });
                                })] }), !show && _jsx(_Fragment, { children: [_jsx(Tag, { "x": left - 7, "y": mid - amp + 5, "color": muted, "size": 15, "anchor": "end", children: '+' + fmt(p.peak!) }), _jsx(Tag, { "x": left - 7, "y": mid + amp + 5, "color": muted, "size": 15, "anchor": "end", children: '−' + fmt(p.peak!) }), _jsx(Tag, { "x": x(5), "y": mid - 10, "size": 17, "color": muted, children: zh ? '第 1 点在多高？' : 'B at n = 1?' })] }), first && _jsx(Drag, { "control": "time", "cx": x(n), "cy": mid - unit * values[0], "r": 28, "value": u => Math.round((u - left) / dx), "label": zh ? '移动到另一对样点' : 'Select a pair of samples' })] });
            }), mark?.value !== undefined && _jsx("circle", { "cx": x(1), "cy": midB - unit * mark.value, "r": 10, "fill": "none", "stroke": warm, "strokeDasharray": "4 4", "strokeWidth": 3, ...spot('estimate-b', (zh ? '你标的 B ' : 'Your B ') + fmt(mark.value) + ' V') }), _jsx(PlaceOnAxis, { "x": left - 6, "y": midB - amp - 7, "width": right - left + 12, "height": amp * 2 + 14, "unit": -unit, "zero": midB, "vertical": true }), _jsx(Label, { "x": w / 2, "y": h - 37, "width": w - 20, "size": 18, "text": `n = ${n}    ·    t = ${fmt(time, 5)} ms`, "strong": true }), _jsx(Label, { "x": w / 2, "y": h - 9, "width": w - 22, "size": 17, "tone": muted, "text": waiting || moving || n === 0 ?
                    (zh ? '每一格都隔 1 个采样周期。' : 'One sample interval per column.') : description, "id": "sample-pair" })] });
}
function Filter(v: SceneProps) {
    const { zh, compact, p, t, trying } = v, w = compact ? 400 : 640, h = compact ? 400 : 320;
    const a = filterAt(p), left = compact ? 35 : 52, right = w - 25, base = compact ? 155 : 121, top = compact ? 61 : 45, amp = base - top;
    const rail = v.rulers?.find(q => q.key === 'cut');
    const edge = Math.max(rail?.max ?? 0, p.cut!, p.fa!, p.fb!);
    const max = niceTop(edge * 1.01);
    const X = (f: number) => left + f * (right - left) / max, Y = (q: number) => base - amp * q / Math.max(p.a!, p.b!);
    const handle = X(p.cut!), read = (value: number | null) => value === null ? '?' : fmt(value);
    const cut = (zh ? '截止 ' : 'Cutoff ') + fmt(p.cut!) + ' Hz';
    const w1 = w * .25, w2 = w * .75;
    const T = clamp(t / 5), z = compact ? 278 : 219, mag = (compact ? 43 : 33) / (p.a! + p.b!);
    const unknown = a.a === null || a.b === null;
    if (p.fa === p.fb)
        return _jsxs("g", { children: [_jsx(Label, { "x": w / 2, "y": h / 2 - 16, "width": w - 16, "text": zh ? '两项同频又同相，先把振幅相加。' : 'Same phase and frequency. Add the peaks first.', "strong": true }), _jsx(Label, { "x": w / 2, "y": h / 2 + 25, "width": w - 20, "text": fmt(p.a!) + ' V + ' + fmt(p.b!) + ' V = ' + fmt(p.a! + p.b!) + ' V' })] });
    const close = Math.abs(X(p.fa!) - X(p.fb!)) < 30;
    const label = unknown ? (zh ? '截止点缺少增益，完整输出还不能画。' : 'Gain at cutoff is missing. Full output is unknown.') :
        a.atEdge ? (zh ? '截止点按题目给的增益计算。' : 'The specified gain applies at cutoff.') :
            a.ga === a.gb ? (a.ga ? (zh ? '两条都通过，输出和输入重合。' : 'Both pass. The waves coincide.') : (zh ? '两条都被挡住，输出为 0。' : 'Both blocked. Output is zero.')) :
                (zh ? '低频通过，高频这项变为 0。' : 'The lower tone passes. The higher one vanishes.');
    return _jsxs("g", { "data-engineering": "tonefilter", children: [_jsx("rect", { "x": left, "y": top - 3, "width": handle - left, "height": amp + 3, "fill": teal, "fillOpacity": ".09" }), _jsx(Guide, { "x": left, "u": right, "y": base, "v": base, "color": muted, "dash": false }), _jsx(Tag, { "x": left - 8, "y": base + 5, "anchor": "end", "color": muted, "size": 15, children: "0" }), _jsx(Tag, { "x": left - 8, "y": top + 4, "anchor": "end", "color": muted, "size": 17, children: "V" }), [p.fa!, p.fb!].map((freq, i) => {
                const letter = i ? 'B' : 'A', input = i ? p.b! : p.a!, output = i ? a.b : a.a, gain = i ? a.gb : a.ga;
                const x = X(freq), xText = i ? w2 : w1;
                const head = letter + '  ' + fmt(freq) + ' Hz   ·   ' + fmt(input) + ' → ' + read(output) + ' V';
                return _jsxs("g", { "key": i, ...spot('tone-' + i, head + ' · H = ' + read(gain)), children: [_jsx("path", { "d": `M${x} ${base}V${Y(input)}`, "stroke": muted, "strokeWidth": 5, "strokeDasharray": "3 5" }), _jsx("circle", { "cx": x, "cy": Y(input), "r": 6.5, "stroke": muted, "strokeWidth": 2, "fill": paper }), output !== null && _jsx(_Fragment, { children: [_jsx("path", { "d": `M${x} ${base}V${Y(output)}`, "stroke": blue, "strokeWidth": 5 }), _jsx("circle", { "cx": x, "cy": Y(output), "r": 5.6, "fill": blue })] }), _jsx(Tag, { "x": x, "y": base + 22 + (close && i ? 17 : 0), "color": ink, "size": 17, "strong": true, children: letter }), _jsx(Label, { "x": xText, "y": base + (compact ? 59 : 50), "text": head, "width": w / 2 - 12, "tone": output === null ? warm : blue, "size": compact ? 16.5 : 18, "strong": true })] });
            }), _jsxs("g", { ...spot('cutoff', cut), children: [_jsx("path", { "d": `M${handle} ${top - 10}V${base + 6}`, "stroke": warm, "strokeWidth": 2.5, "strokeDasharray": a.atEdge ? '3 5' : undefined }), _jsx("path", { "d": `M${handle - 8} ${top - 12}h16l-8 10Z`, "fill": warm }), _jsx(Label, { "x": clamp(handle, 83, w - 83), "y": top - 20, "width": 165, "text": cut, "size": 18, "tone": warm, "strong": true }), _jsx(Drag, { "control": "cut", "cx": handle, "cy": top - 10, "r": 31, "fixed": true, "value": x => (x - left) * max / (right - left) })] }), _jsx(Guide, { "x": left, "u": right, "y": z, "v": z, "dash": false, "color": faint }), ([a.input, a.output] as const).map((fn, i) => {
                if (i === 1 && unknown)
                    return null;
                const color = i ? blue : muted;
                return _jsxs("g", { "key": i, ...spot('wave-' + i, (i ? (zh ? '输出 ' : 'Output ') : (zh ? '输入 ' : 'Input ')) + fmt(fn(T * a.seconds)!, 5) + ' V'), children: [_jsx("polyline", { "points": poly(420, f => [left + (right - left) * f, z - mag * fn(f * a.seconds)!]), "stroke": color, "strokeWidth": i ? 3 : 2, "strokeDasharray": i ? undefined : '5 5', "fill": "none" }), _jsx("circle", { "cx": left + (right - left) * T, "cy": z - mag * fn(T * a.seconds)!, "r": i ? 5 : 6, "fill": i ? color : paper, "stroke": color, "strokeWidth": 2 })] });
            }), _jsx(Guide, { "x": left + (right - left) * T, "u": left + (right - left) * T, "y": z - 34, "v": z + 34, "color": ink }), _jsx(Drag, { "control": "time", "cx": left + (right - left) * T, "cy": z, "value": x => 5 * (x - left) / (right - left), "label": zh ? '移动时间线' : 'Move time cursor' }), _jsx(Tag, { "x": left - 5, "y": h - 38, "anchor": "start", "size": 16, "color": muted, children: zh ? '虚线 输入' : 'Dashed · in' }), _jsx(Tag, { "x": w / 2, "y": h - 38, "size": 16, "color": blue, children: unknown ? (zh ? '输出待定' : 'Output ?') : (zh ? '实线 输出' : 'Solid · out') }), _jsx(Tag, { "x": right + 5, "y": h - 38, "anchor": "end", "size": 16, "color": muted, children: '0–' + digits(1000 * a.seconds, 4) + ' ms' }), trying && a.atEdge ? _jsx("g", { children: [null, 0, .5, 1].map((g, i) => {
                    const x = w * (i + .5) / 4, on = g === null ? !p.known : p.known && g === p.edge;
                    const text = g === null ? (zh ? '未给出' : 'Unknown') : 'H = ' + g;
                    return _jsxs("g", { "key": i, children: [_jsx(Tag, { "x": x, "y": h - 8, "color": on ? warm : muted, "strong": !!on, "size": 17, children: text }), _jsx(Tap, { "x": x, "y": h - 15, "w": w / 4 - 5, "h": 29, "control": "known", "value": g === null ? 0 : 1, ...(g !== null ? { second: { key: 'edge', value: g } } : {}), "label": text, "at": "keep" })] });
                }) }) : _jsx(Label, { "x": w / 2, "y": h - 9, "width": w - 24, "size": 17, "strong": unknown, "tone": unknown ? warm : ink, "text": label, "id": "filter-rule" })] });
}
export const views = { aliaspair: Sampler, tonefilter: Filter };
