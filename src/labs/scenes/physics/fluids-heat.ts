// @ts-nocheck
// Native port of dsh-grind src/client/lecture/physics/fluids-heat.tsx.
import { digits, niceTop } from "../../../core/model/lecture/physics/controls.js";
import { gasAt, heatAt, phaseAt } from "../../../core/model/lecture/physics/fluids.js";
import type { SceneProps } from "../../../core/model/lecture/physics/types.js";
import { spot } from "../../native/shims.js";
import type { ReactNode } from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import { Drag } from "./drag.js";
import { blue, Glass, gold, ink, Liquid, Marker, muted, paper, range, teal, tint, warm } from "./fluids-glass.js";
import { Arrow } from "./marks.js";
function Thermometer({ x, base, scale, temp, start, side }: {
    x: number;
    base: number;
    scale: number;
    temp: number;
    start: number;
    side: number;
}): ReactNode {
    const y = (v: number) => base - v * scale;
    const last = y(100);
    return _jsxs("g", { "transform": `translate(${x} 0)`, children: [_jsx("path", { "d": `M-8 ${base - 2}V${last - 4}a8 8 0 1 1 16 0V${base - 2}a15 15 0 1 1-16 0Z`, "fill": tint(blue, 10), "stroke": "var(--lab-print)", "strokeWidth": 2 }), _jsx("path", { "d": `M0 ${base + 10}V${last - 4}`, "stroke": tint(muted, 18), "strokeWidth": 9 }), range(21).map(i => _jsx("path", { "key": i, "d": `M${side * 8} ${y(i * 5)}h${side * (i % 5 === 0 ? 12 : 6)}`, "stroke": muted, "strokeWidth": 1.65 })), _jsx("path", { "d": `M0 ${base + 10}V${y(temp)}`, "stroke": warm, "strokeWidth": 7.6 }), _jsx("circle", { "cy": base + 10, "r": 11, "fill": warm }), _jsx("path", { "d": `M-7 ${base + 8}q0-3 4-4M-2 ${base - 2}V${y(temp) + 4}`, "stroke": paper, "opacity": ".65", "strokeWidth": 2, "fill": "none" }), Math.abs(start - temp) > 2 && _jsx("path", { "d": `M-16 ${y(start)}h32`, "stroke": muted, "strokeWidth": 1.8, "strokeDasharray": "4 4" }), _jsx("path", { "d": `M-13 ${y(temp)}h26`, "stroke": warm, "strokeWidth": 2.5 })] });
}
export function Heat({ p, t, zh, compact = false, uid }: SceneProps): ReactNode {
    const s = heatAt(p, t);
    const w = compact ? 400 : 640, top = compact ? 121 : 94, bottom = compact ? 338 : 268;
    // 水量悬殊时给温度计留地方，质量按克标明。
    const l = 28, r = w - l, mid = l + 8 + (r - l - 16) * Math.max(.35, Math.min(.65, s.mass / (s.mass + 200)));
    const base = bottom - 37, scale = (base - top + 9) / 100;
    const spread = s.hot === s.cold ? 0 : s.difference / (s.hot - s.cold);
    const sides = [
        { a: l, b: mid - 8, x: l + 33, temp: s.left, start: s.hot, mass: s.mass, wash: warm },
        { a: mid + 8, b: r, x: r - 33, temp: s.right, start: s.cold, mass: 200, wash: blue },
    ];
    const power = Math.min(mid - l - 57, r - mid - 57, 32 + Math.sqrt(spread) * (compact ? 18 : 58));
    // 仪器只读到百分位，板上的差值取这两次读数之差。热量与动画仍用未舍入的物理量。
    const gap = (Number(s.left.toFixed(2)) - Number(s.right.toFixed(2))).toFixed(2);
    const equilibrium = Number(gap) === 0;
    return _jsxs("g", { children: [_jsxs("g", { "data-detail": "", ...spot('lab-gap', `ΔT ≈ ${gap} °C`), "transform": `translate(${w / 2} 31)`, "textAnchor": "middle", children: [_jsx(Marker, { "x": 0, "y": 0, "w": 145 }), _jsxs("text", { "className": "dt2-lab-bare", "fontSize": 22, "fontWeight": 630, children: ["\u0394T \u2248 ", gap, "\u00B0C"] })] }), _jsxs(Glass, { "l": l, "r": r, "top": top - 21, "bottom": bottom, children: [sides.map(({ a, b, wash }, i) => _jsx(Liquid, { "key": i, "l": a, "r": b, "id": uid + '-heat' + i, "level": top, "floor": bottom, "color": tint(wash, 100 * spread, teal) })), _jsxs("g", { ...spot('lab-conductor', zh ? '导热隔板' : 'Conducting wall', 'weak'), "transform": `translate(${mid} ${top - 20})`, children: [_jsx("rect", { "x": -8, "width": 16, "height": bottom - top + 20, "stroke": ink, "strokeWidth": 1.8, "fill": tint(gold, 35) }), _jsx("path", { "d": `M-4 4v${bottom - top + 12}`, "stroke": paper, "strokeWidth": 3.3, "opacity": ".76" }), range(Math.floor((bottom - top + 16) / 8)).map(i => _jsx("path", { "key": i, "d": `M1 ${8 * i + 8}l6-6`, "stroke": gold, "opacity": ".65" }))] }), !equilibrium && _jsxs("g", { ...spot('lab-transfer', `${zh ? '已从左向右传热' : 'Heat transferred to the right'} ${s.heat.toFixed(2)} kJ`), "transform": `translate(${mid} ${bottom - 38})`, children: [_jsxs("g", { "opacity": .5 + .5 * Math.sqrt(spread), children: [_jsx(Arrow, { "x1": -power, "x2": power, "y1": 0, "y2": 0, "color": warm, "width": 4.5 }), _jsx("path", { "d": `M${-power + (2 * power - 14) * (4 * (1 - spread) % 1)} -8l7 8-7 8`, "stroke": warm, "strokeWidth": 3.5, "fill": "none" })] }), _jsx("text", { "y": -17, "textAnchor": "middle", "fontWeight": 600, children: zh ? '传热' : 'Heat' })] })] }), sides.map(({ a, b, x, temp, start, mass }, i) => {
                const center = (a + b) / 2 + (compact ? 0 : i ? -29 : 29);
                const side = i ? (zh ? '右侧水温' : 'Right water temperature') : (zh ? '左侧水温' : 'Left water temperature');
                const bulb = spot('lab-thermometer-' + i, `${side} · ${mass} g · ${start} °C → ${temp.toFixed(2)} °C`);
                // 拖的是初温刻线。传热时红色液柱会移动，蓝标仍留在设定的起点。
                const dir = i ? -1 : 1;
                const control = i ? 'cold' : 'hot';
                const name = i ? (zh ? '冷水初温' : 'Cold starting temperature') : (zh ? '热水初温' : 'Hot starting temperature');
                const initial = spot('lab-start-' + control, `${name} ${start} °C`);
                const y = base - start * scale;
                return _jsxs("g", { "key": i, children: [_jsx("g", { ...bulb, children: _jsx(Thermometer, { "x": x, "base": base, "scale": scale, "temp": temp, "start": start, "side": dir }) }), _jsxs("text", { "data-detail": "", ...initial, "x": x + dir * 4, "y": 31, "fontSize": compact ? 16 : 18, "fill": blue, "textAnchor": "middle", children: [zh ? '初温' : 'Start', start, "\u00B0C"] }), _jsx("path", { ...initial, "transform": `translate(${x} ${y}) scale(${dir} 1)`, "d": "M-9 0L-28-11V11Z", "fill": blue, "stroke": paper, "strokeWidth": 2 }), _jsx(Drag, { "cx": x - dir * 13, "cy": y, "r": 30, "control": control, "label": name, "at": "release", "value": (_, py) => (base - py) / scale }), _jsxs("text", { "data-detail": "", ...bulb, "x": center, "y": compact ? top - 48 : top + 62, "textAnchor": "middle", "fontSize": compact ? 21 : 24, "fontWeight": 630, children: [temp.toFixed(2), "\u00B0C"] }), _jsxs("text", { "data-detail": "", ...bulb, "x": center, "y": compact ? bottom + 45 : top + 31, "textAnchor": "middle", "fill": muted, children: [mass, "g"] })] });
            }), !compact && _jsx("text", { "x": mid, "y": 314, "fontSize": 17, "fill": muted, "textAnchor": "middle", children: zh ? '导热隔板' : 'Conducting wall' })] });
}
export function Gas({ p, t, rulers, compact = false, zh }: SceneProps): ReactNode {
    const s = gasAt(p);
    const left = 66, right = compact ? 214 : 252, axis = (left + right) / 2;
    const rail = rulers?.find(c => c.key === 'volume');
    const high = rail?.max ?? 1.6 * s.volume;
    const low = Math.min(s.volume, Math.max(high / 5, rail?.min ?? .4 * s.volume));
    const ceiling = 3 * niceTop(s.nRT / low / 3);
    const base = compact ? 170 : 264, step = (compact ? 112 : 192) / high, top = base - step * s.volume;
    const phase = t * s.rate / 9;
    const reflect = (n: number) => 1 - Math.abs((n % 1) * 2 - 1);
    const x = (v: number) => (compact ? 91 : 374) + (compact ? 269 : 223) * (v - low) / (high - low);
    const y = (kPa: number) => (compact ? 344 : 257) - (compact ? 112 : 172) * kPa / ceiling;
    const curve = range(101).map(i => {
        const v = low + (high - low) * i / 100;
        return `${i === 0 ? 'M' : 'L'}${x(v)} ${y(s.nRT / v)}`;
    }).join(' ');
    const barrel = right - left;
    const gasState = `V = ${s.volume} L, T = ${s.temperature} K, p = ${s.absolute.toFixed(2)} kPa`;
    const piston = spot('lab-piston', `${zh ? '活塞' : 'Piston'} · ${gasState}`);
    return _jsxs("g", { children: [_jsxs(Glass, { "l": left, "r": right, "top": base - high * step - 22, "bottom": base, children: [_jsx("rect", { "x": left, "y": top, "width": barrel, "height": base - top, "fill": blue, "opacity": ".075" }), range(28).map(i => {
                        // 示意粒子限在活塞下，保持往返周期与温度联动。
                        const cx = left + 8 + (barrel - 16) * reflect(phase * (2 + i % 4) + (i + 1) * .618);
                        const cycles = Math.round((380 + 50 * (i % 5)) / (base - top - 16));
                        const cy = top + 8 + (base - top - 16) * reflect(phase * cycles + ((i * 73 + 31) % 113) * .414);
                        return _jsxs("g", { "key": i, children: [_jsx("circle", { "cx": cx, "cy": cy, "r": compact ? 3.8 : 5, "fill": blue, "stroke": tint(blue, 66, ink), "strokeWidth": 1.2 }), _jsx("circle", { "cx": cx - 1.2, "cy": cy - 1.2, "r": 1.4, "fill": paper, "opacity": ".75" })] });
                    })] }), _jsxs("g", { ...piston, "transform": `translate(${axis} ${top - 62})`, "stroke": ink, "strokeWidth": 2, children: [_jsx("rect", { "x": -9, "y": 23, "width": 18, "height": 22, "fill": tint(muted, 29) }), _jsx("path", { "d": "M-4 26V41", "stroke": paper, "strokeWidth": 3 }), _jsx("path", { "d": "M-32 15q-6 0-6 6t7 6h62q7 0 7-6t-6-6Z", "fill": tint(gold, 60) }), _jsx("path", { "d": "M-29 19h43m5 0h5", "stroke": paper, "opacity": ".8" })] }), _jsxs("g", { ...piston, "transform": `translate(${left + 1} ${top})`, children: [_jsx("rect", { "y": -20, "width": barrel - 2, "height": 20, "rx": 4, "fill": tint(muted, 37), "stroke": ink, "strokeWidth": 2.4 }), _jsx("path", { "d": `M1-5H${barrel - 3}`, "stroke": ink, "strokeWidth": 3.5 }), _jsx("path", { "d": `M4-15H${barrel - 7}`, "stroke": paper, "strokeWidth": 3 }), _jsx("path", { "d": `M${barrel - 61}-18l-13 10h12l13-10Zm16 0-13 10h5l13-10Z`, "fill": paper, "opacity": ".67" }), _jsx("path", { "d": `M${barrel / 2 - 7}-15l6-4 6 4m-12 3 6 4 6-4`, "fill": "none", "stroke": ink, "strokeWidth": 2 })] }), range(9).map(i => _jsxs("g", { "key": i, "transform": `translate(58 ${base - step * high * i / 8})`, children: [_jsx("path", { "d": i % 2 ? 'M0 0h-6' : 'M0 0h-10', "stroke": muted, "strokeWidth": 1.5 }), i % 4 === 0 && _jsx("text", { "x": -15, "y": 6, "fontSize": 16, "textAnchor": "end", "fill": muted, children: digits(i * high / 8) })] })), _jsx("path", { "d": `M57 ${top}l-9-5v10Z`, "fill": warm }), _jsx("text", { "x": 20, "y": base - high * step - 19, "textAnchor": "middle", "fill": muted, children: "L" }), _jsxs("g", { "transform": compact ? 'translate(310 88)' : 'translate(150 309)', "textAnchor": "middle", children: [_jsx("text", { "data-detail": "", "y": compact ? -18 : 0, "fill": muted, children: compact ? `${s.moles} mol` : `${s.moles} mol · ${s.temperature} K · ${s.volume} L` }), compact && _jsx(_Fragment, { children: [_jsxs("text", { "data-detail": "", "y": 10, "fontWeight": 600, children: [s.temperature, "K"] }), _jsxs("text", { "data-detail": "", "y": 39, "fontWeight": 600, "fill": blue, children: [s.volume, "L"] })] })] }), _jsx("text", { "x": compact ? 70 : 341, "y": compact ? 208 : 45, "textAnchor": "middle", children: "p / kPa" }), _jsxs("g", { "transform": `translate(${compact ? 280 : 508} ${compact ? 208 : 45})`, "textAnchor": "middle", children: [_jsx(Marker, { "x": 0, "y": 0, "w": zh ? 165 : 198 }), _jsxs("text", { "className": "dt2-lab-bare", "fontWeight": 600, children: [zh ? '等温线' : 'Isotherm', _jsxs("tspan", { "data-detail": "", children: ["\u00B7 ", digits(s.absolute, 4), "kPa"] })] })] }), _jsx("path", { "d": `M${x(low) - 12} ${y(ceiling)}V${y(0)}H${x(high) + 12}`, "stroke": ink, "strokeWidth": 2, "fill": "none" }), [0, ceiling / 3, 2 * ceiling / 3, ceiling].map(v => _jsxs("g", { "key": v, children: [_jsx("text", { "x": x(low) - 21, "y": y(v) + 6, "textAnchor": "end", "fontSize": 17, children: digits(v) }), _jsx("path", { "d": `M${x(low) - 12} ${y(v)}H${x(high) + 8}`, "stroke": muted, "opacity": ".32", "strokeDasharray": "4 6" })] })), [low, (low + high) / 2, high].map(v => _jsxs("g", { "key": v, children: [_jsx("path", { "d": `M${x(v)} ${y(0)}v5`, "stroke": ink, "strokeWidth": 1.5 }), _jsx("text", { "x": x(v), "y": y(0) + 24, "textAnchor": "middle", "fontSize": 17, children: digits(v) })] })), _jsx("text", { "x": x((low + high) / 2), "y": y(0) + 46, "textAnchor": "middle", children: "V / L" }), _jsx("path", { ...spot('lab-isotherm', `${zh ? '等温线' : 'Isotherm'} · ${s.temperature} K`, 'line'), "d": curve, "stroke": blue, "strokeWidth": 3.4, "fill": "none" }), _jsx("path", { "d": `M${x(low) - 12} ${y(s.absolute)}H${x(s.volume)}V${y(0)}`, "stroke": warm, "strokeWidth": 2, "strokeDasharray": "5 5", "fill": "none" }), _jsx("circle", { ...spot('lab-pv', gasState), "cx": x(s.volume), "cy": y(s.absolute), "r": 7, "fill": warm, "stroke": paper, "strokeWidth": 2 }), _jsx(Drag, { "cx": axis, "cy": top - 23, "r": 34, "control": "volume", "value": (_, py) => (base - py - 23) / step })] });
}
function Ice({ l, w, y, h }: {
    l: number;
    w: number;
    y: number;
    h: number;
}): ReactNode {
    if (h <= 0)
        return null;
    return _jsxs("g", { "transform": `translate(${l} ${y}) scale(${w / 150} ${h / 100})`, children: [_jsx("path", { "d": "M0 1L38 0L42 3L92 0L97 3L148 0L150 100H0Z", "fill": tint(blue, 16), "stroke": blue, "strokeWidth": 1.8 }), _jsx("path", { "d": "M0 1L27 45 68 50 45 88 49 100H0ZM92 0L97 3 90 31 118 22 147 44 150 100 124 96 89 49 63 27Z", "fill": blue, "opacity": ".28" }), _jsx("path", { "d": "M37 0L48 29 65 49 41 58 38 100M65 49L88 46 103 72 123 77 145 97M92 0L81 23 88 46", "fill": "none", "stroke": blue, "strokeWidth": 1.6 }), _jsx("path", { "d": "M6 29L26 4M8 52L30 18M56 96L79 65M101 47L125 7M109 55L121 37", "stroke": paper, "strokeWidth": 5, "opacity": ".89" })] });
}
function Burner({ l, w, base, on }: {
    l: number;
    w: number;
    base: number;
    on: boolean;
}): ReactNode {
    const color = on ? warm : muted;
    return _jsxs("g", { "transform": `translate(${l - 6} ${base + 10})`, children: [_jsx("ellipse", { "cx": w / 2 + 7, "cy": 28, "rx": w / 2 + 21, "ry": 5, "fill": ink, "opacity": ".09" }), _jsx("path", { "d": `M4 0H${w + 8}l6 7V24Q${w} 27-2 24V7Z`, "stroke": ink, "strokeWidth": 2.2, "fill": tint(muted, 25) }), _jsx("rect", { "x": 1, "width": w + 10, "height": 7, "fill": color, "stroke": ink, "strokeWidth": 1.8, "rx": 3 }), _jsx("circle", { "cx": w - 6, "cy": 16, "r": 6.3, "fill": paper, "stroke": ink, "strokeWidth": 1.8 }), _jsx("path", { "d": `M${w - 6} 16l${on ? 3 : -4} -4`, "stroke": ink, "strokeWidth": 2.3 }), _jsx("circle", { "cx": w - 25, "cy": 16, "r": 3.6, "fill": color }), range(7).map(i => _jsx("path", { "key": i, "d": `M${8 + i * 8} 19l2-7`, "stroke": muted, "strokeWidth": 2 }))] });
}
export function Phase({ p, t, zh, compact = false, uid }: SceneProps): ReactNode {
    const s = phaseAt(p, t);
    const stage = {
        ice: zh ? '冰升温' : 'Heating ice',
        melting: zh ? '熔化' : 'Melting',
        water: zh ? '水升温' : 'Heating water',
        boiling: zh ? '沸腾' : 'Boiling',
        vapour: zh ? '刚好汽化完' : 'Last drop gone',
    }[s.stage] ?? '';
    const reading = `${stage} · ${s.elapsed.toFixed(2)} s · ${s.temperature.toFixed(2)} °C`;
    const mark = spot('lab-phase-point', reading);
    const sample = spot('lab-phase-sample', `${reading} · ${zh ? '冰' : 'Ice'} ${s.ice.toFixed(1)} g · ${zh ? '水' : 'Water'} ${s.liquid.toFixed(1)} g · ${zh ? '已汽化' : 'Vapour'} ${s.vapour.toFixed(1)} g`);
    const steam = s.stage === 'boiling' || s.stage === 'vapour';
    const l = 44, r = compact ? 161 : 187, floor = compact ? 148 : 228;
    const capacity = niceTop(p.mass ?? 200);
    const factor = (compact ? 91 : 137) / capacity;
    const waterHeight = factor * s.liquid, iceHeight = factor * s.ice / .917;
    const level = floor - waterHeight;
    const chart = compact ? 60 : 267, span = compact ? 312 : 343;
    const x = (seconds: number) => chart + span * seconds / s.end;
    const y = (temp: number) => (compact ? 313 : 201) - (compact ? .82 : 1.43) * temp;
    const baseline = y(-20) + 11;
    const clock = (seconds: number) => digits(seconds, 4);
    const stops = [
        { at: 0, temp: -20 }, { at: s.melt, temp: 0 }, { at: s.thawed, temp: 0 },
        { at: s.boil, temp: 100 }, { at: s.end, temp: 100 },
    ];
    const point = (at: number, temp: number) => `${x(at)},${y(temp)}`;
    const start = stops.filter(({ at }) => at < s.elapsed).map(({ at, temp }) => point(at, temp));
    const current = point(s.elapsed, s.temperature);
    return _jsxs("g", { children: [_jsx("g", { ...sample, children: _jsxs(Glass, { "l": l, "r": r, "top": compact ? 32 : 59, "bottom": floor, "spout": true, children: [_jsx(Liquid, { "id": uid + '-bath', "l": l, "r": r, "level": level, "floor": floor }), _jsx(Ice, { "l": l, "w": r - l, "y": level - iceHeight, "h": iceHeight }), range(9).map(i => _jsx("path", { "key": i, "d": `M${r - 3} ${floor - (i + 1) * capacity * factor / 10}h${i % 2 ? -20 : -11}`, "stroke": muted, "strokeWidth": 1.6 })), s.stage === 'boiling' && waterHeight > 12 && range(9).map(i => _jsx("circle", { "key": i, "cx": l + 16 + (i * 43 % (r - l - 31)), "cy": floor - 6 - (waterHeight - 12) * ((s.elapsed / 42 + i * .29) % 1), "r": 2 + i % 4, "stroke": teal, "strokeWidth": 1.7, "fill": paper, "opacity": ".9" }))] }) }), _jsx("g", { ...spot('lab-heater', `${zh ? '总吸热量' : 'Heat input'} ${s.heat.toFixed(2)} kJ`), children: _jsx(Burner, { "l": l, "w": r - l, "base": floor, "on": s.stage !== 'vapour' }) }), steam && range(3).map(i => {
                const bottom = level - 6 - 9 * ((s.elapsed / 20 + i * .37) % 1);
                const height = Math.min(71, bottom - (compact ? 7 : 43));
                return _jsx("path", { "key": i, "d": `M${l + 30 + i * 30} ${bottom}c-22 ${-height * .46} 18 ${-height * .59} 1 ${-height}`, "stroke": muted, "strokeWidth": 3, "fill": "none", "strokeLinecap": "round", "opacity": ".63" });
            }), _jsxs("g", { "transform": compact ? 'translate(287 68)' : 'translate(116 31)', "textAnchor": "middle", children: [_jsx(Marker, { "x": 0, "y": 0, "w": zh ? stage.length * 22 + 10 : stage.length * 11 + 10 }), _jsx("text", { ...mark, "className": "dt2-lab-bare", "fontSize": 21, "fontWeight": 640, children: stage }), compact && _jsxs("text", { "data-detail": "", "y": 31, "fontSize": 21, "fill": blue, children: [s.temperature.toFixed(1), "\u00B0C"] }), _jsxs("text", { "data-detail": "", ...sample, "y": compact ? 64 : 271, "fill": muted, children: [steam ? (zh ? '已汽化 ' : 'Vapour ') + s.vapour.toFixed(1)
                                : s.stage === 'water' ? (zh ? '水 ' : 'Water ') + s.liquid.toFixed(1) : (zh ? '冰 ' : 'Ice ') + s.ice.toFixed(1), "g"] })] }), _jsx("text", { "x": chart - 33, "y": y(100) - 28, "fontSize": 17, children: zh ? '温度 / °C' : 'Temperature / °C' }), _jsx("path", { "d": `M${chart} ${y(100) - 12}V${baseline}H${x(s.end) + 9}`, "fill": "none", "stroke": ink, "strokeWidth": 1.9 }), [-20, 0, 100].map(temp => _jsxs("g", { "key": temp, children: [_jsx("text", { "textAnchor": "end", "x": chart - 11, "y": y(temp) + (compact && temp === -20 ? 9 : 5), "fontSize": 16, children: temp }), _jsx("path", { "d": `M${chart - 5} ${y(temp)}H${x(s.end)}`, "stroke": muted, "strokeDasharray": "4 5", "opacity": ".36" })] })), [0, s.boil, s.end].map(at => _jsxs("g", { "key": at, children: [_jsx("path", { "d": `M${x(at)} ${baseline}v6`, "stroke": ink, "strokeWidth": 1.6 }), _jsx("text", { "textAnchor": at === s.end ? 'end' : 'middle', "x": x(at), "y": baseline + 24, "fontSize": 17, children: clock(at) })] })), _jsx("text", { "x": chart + span * .61, "y": baseline + 45, "textAnchor": "middle", children: zh ? '时间 / s' : 'Time / s' }), _jsx("text", { ...spot('lab-phase-boil', `${zh ? '沸腾' : 'Boiling'} 100 °C · ${clock(s.boil)}–${clock(s.end)} s`), "x": chart + span * .68, "y": y(100) - 13, "textAnchor": "middle", "fill": teal, "fontWeight": 600, children: zh ? '沸腾' : 'Boiling' }), _jsx("path", { "d": `M${x(s.thawed) - 14} ${y(0) - 7}V${y(75) + 9}h6`, "stroke": teal, "strokeWidth": 1.7, "fill": "none" }), _jsx("text", { ...spot('lab-phase-melt', `${zh ? '熔化' : 'Melting'} 0 °C · ${clock(s.melt)}–${clock(s.thawed)} s`), "x": chart + 31, "y": y(75), "fontSize": compact ? 15 : 17, "textAnchor": "middle", "fill": teal, "fontWeight": 600, children: zh ? '熔化' : 'Melting' }), _jsx("polyline", { "points": stops.map(({ at, temp }) => point(at, temp)).join(' '), "stroke": muted, "strokeDasharray": "6 5", "strokeWidth": 2.3, "fill": "none" }), start.length > 0 && _jsx("polyline", { "points": [...start, current].join(' '), "stroke": blue, "strokeWidth": 3.4, "fill": "none" }), _jsx("path", { "d": `M${current}V${baseline}`, "stroke": warm, "strokeWidth": 1.7, "strokeDasharray": "4 5" }), _jsx("circle", { ...mark, "cx": x(s.elapsed), "cy": y(s.temperature), "r": 6.5, "stroke": paper, "strokeWidth": 2, "fill": warm }), _jsx(Drag, { "cx": x(s.elapsed), "cy": y(s.temperature), "control": "time", "value": px => (px - chart) / span * s.end })] });
}
