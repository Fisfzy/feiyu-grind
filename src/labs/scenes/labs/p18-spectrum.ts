// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/p18-spectrum.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {spectral,spectrum} from "../../../core/model/lecture/labs/thermo-transfer.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Dot,Hatch,Pick,Trace,Txt} from "./p18-ink.js";
import {blue,Drag,faint,Guide,muted,type SceneProps,seq,spot,teal,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
export function Planck({ p, t, zh, compact, counterpart, uid }: SceneProps) {
    const { w, h } = space(compact), a = spectrum(p, t);
    const ref = spectrum(counterpart ?? { temp: a.T >= .002 ? a.T / 2 : a.T * 2 }, t);
    const top = Math.max(a.top, ref.top), scale = counterpart ? Math.max(a.peak, ref.peak) : a.peak;
    // 保持相邻温度下的波长尺，按需换挡。纵轴不把两条谱线分别归一化。
    const unit = 10 ** Math.ceil(Math.log10(scale)), limit = 4 * (scale <= unit / 3 ? unit / 3 : unit);
    const width = compact ? w : 386, L = 26, R = width - 23, H = compact ? 167 : 213;
    const X = (nm: number) => L + (R - L) * nm / limit, Y = (value: number) => H - (H - 56) * value / top;
    const x = X(a.wavelength), y = Y(a.B), id = uid + '-ref';
    const temperature = clean(a.T, 5) + ' K', other = clean(ref.T, 5) + ' K';
    const wavelength = 'λ = ' + clean(a.wavelength, 5) + ' nm', value = 'Bλ = ' + clean(a.B, 5) + ' W/(m²·sr·µm)';
    const peak = t === 2, otherPeak = (zh ? '参考峰 ' : 'Ref peak ') + clean(ref.peak, 5) + ' nm';
    const labels = zh ? ['峰值波长', '峰高', '总辐出度'] : ['Peak λ', 'Peak Bλ', 'Exitance'];
    const sets = [[a.peak, ref.peak], [a.top, ref.top], [a.total, ref.total]] as const;
    const start = compact ? 14 : width + 16, size = w - start - 12, dy = compact ? 44 : 72, base = compact ? 251 : 58;
    return _jsxs("g", { "role": "group", "aria-label": [temperature, wavelength, value].join(' · '), children: [_jsx(Hatch, { "c": teal, "id": id }), [a, ref].map((m, i) => {
                const c = i ? teal : blue, u = width * (i ? .55 : .06);
                const label = (i ? zh ? '参考 ' : 'Ref ' : zh ? '当前 ' : 'Now ') + (i ? other : temperature);
                const points = seq(301).map(k => k * limit / 300).concat([m.peak, m.wavelength]).filter(k => k <= limit)
                    .sort((a, b) => a - b).map(v => X(v) + ',' + Y(v ? spectral(m.T, v).value : 0)).join(' ');
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": u, "y": 15, "u": u + 24, "v": 15, "color": c, "dash": !!i, "width": 3 }), _jsx(Txt, { "x": u + 30, "y": 21, "w": width * .355, "align": "start", "text": label, "c": c, "bold": true, "size": 17, "id": i ? 'reference' : 'T' }), _jsx(Guide, { "x": X(m.peak), "y": H, "u": X(m.peak), "v": Y(m.top), "color": c }), _jsx(Trace, { "points": points, "c": c, "dash": i ? '6 4' : undefined, "width": i ? 2.4 : 3.1, "id": i ? 'compare' : 'curve', "name": label + ' · ' + clean(m.peak, 5) + ' nm' }), _jsx(Dot, { "x": X(m.peak), "y": Y(m.top), "c": c, "r": 4.5 })] });
            }), _jsx("path", { "d": `M${L} 49V${H}H${R}`, "stroke": muted, "strokeWidth": 1.4, "fill": "none" }), _jsx(Txt, { "x": L, "y": 43, "w": width * .85, "align": "start", "text": "B\u03BB   W/(m\u00B2\u00B7sr\u00B7\u00B5m)", "c": muted, "size": 15 }), [0, .5, 1].map(f => _jsxs("g", { "key": f, children: [_jsx("path", { "d": `M${X(f * limit)} ${H}v5`, "stroke": muted, "strokeWidth": 1.5 }), _jsx(Txt, { "x": X(f * limit), "y": H + 22, "w": width * .29, "text": clean(f * limit, 4) + (f === 1 ? ' nm' : ''), "align": f === 1 ? 'end' : 'middle', "size": 15, "c": muted })] })), _jsx(Guide, { "x": x, "y": H, "u": x, "v": y, "color": warm, "width": 2.3, "dash": false }), _jsx(Dot, { "x": x, "y": y, "c": warm, "open": true, "r": 6.4, "id": "probe", "name": wavelength + ' · ' + value }), _jsx(Drag, { "cx": x, "cy": y, "control": "time", "value": u => 2 + Math.log2(Math.max(.25, limit * (u - L) / (R - L) / a.peak)), "label": zh ? '扫描波长' : 'Scan wavelength' }), _jsx(Txt, { "x": width * .22, "y": H + 50, "w": width * .415, "text": peak ? zh ? '探针在峰顶' : 'Probe at peak' : wavelength, "c": warm, "id": "lambda", "word": wavelength, "size": 16, "bold": true }), _jsx(Txt, { "x": width * .71, "y": H + 50, "w": width * .555, "text": peak ? otherPeak : value, "c": peak ? teal : blue, "id": "B", "word": peak ? otherPeak : value, "size": 16 }), !compact && _jsx(Txt, { "x": start + size / 2, "y": 21, "w": size, "text": zh ? '当前值 ÷ 参考值' : 'Current / reference', "bold": true }), sets.map(([v, s], i) => {
                const y0 = base + dy * i, max = Math.max(v, s);
                const amount = clean(v, 5) + (i === 0 ? ' nm' : i === 2 ? ' W/m²' : '');
                const ratio = '× ' + clean(v / s, 4), title = labels[i] + '  ' + amount;
                return _jsxs("g", { "key": i, ...spot(['peak', 'top', 'total'][i]!, title + ' · ' + ratio), children: [_jsx(Txt, { "x": start, "y": y0, "w": size * .74, "text": title, "c": blue, "size": 16, "align": "start", "bold": true }), _jsx(Txt, { "x": start + size, "y": y0, "w": size * .24, "text": ratio, "size": 17, "align": "end", "bold": true }), _jsx("rect", { "x": start, "y": y0 + 6, "width": size, "height": 15, "fill": faint, "fillOpacity": .36 }), _jsx("rect", { "x": start, "y": y0 + 6, "width": size * v / max, "height": 6, "fill": blue }), _jsx("rect", { "x": start, "y": y0 + 15, "width": size * s / max, "height": 6, "fill": `url(#${id})` })] });
            }), [.5, 2].map((v, i) => a.T * v >= .001 && a.T * v <= 1e12 && _jsx(Pick, { "key": v, "x": w * (.25 + .5 * i), "y": h - 13, "w": w * .44, "text": (zh ? ['温度减半', '温度翻倍'] : ['Half T', 'Double T'])[i]!, "active": true, "control": "temp", "value": a.T * v }))] });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */