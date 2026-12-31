// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/drive-six.tsx.
import {wrap} from "../../../core/model/lecture/labs/drive-angles.js";
import {phaseNames} from "../../../core/model/lecture/labs/drive-phase.js";
import {pairsOn,phaseEMF,sixAt,sixTime} from "../../../core/model/lecture/labs/drive-six.js";
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {arc,band,polar,VerticalGuess} from "./drive-paper.js";
import {Dot,ochre,Pick,print,signed,Trace,Txt} from "./p18-ink.js";
import {Arrow,blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,spot,teal,useMark,waitingForMark,warm} from "./paper.js";
import {Tap} from "./step-paper.js";
type State = ReturnType<typeof sixAt>;
const pathName = ([high, low]: readonly [
    number,
    number
]) => phaseNames[high] + '→' + phaseNames[low];
function Contact({ x, y, on, c }: {
    x: number;
    y: number;
    on: boolean;
    c: string;
}) {
    const edge = on ? c : muted;
    return _jsxs("g", { "transform": `translate(${x} ${y})`, "stroke": edge, "strokeWidth": on ? 2.8 : 1.7, "fill": on ? edge : paper, children: [_jsx("path", { "d": on ? 'M0 0V20' : 'M0 0L-10 18', "strokeLinecap": "round" }), _jsx("circle", { "r": 2.5 }), _jsx("circle", { "cy": 20, "r": 2.5 })] });
}
// 每条相线越过下母线时留白跨线，不在交叉处接地。星点只连三只绕组。
function Bridge({ a, zh, probe }: {
    a: State;
    zh: boolean;
    probe: number;
}) {
    const x = (i: number) => 33 + 62 * i;
    return _jsx(_Fragment, { children: [_jsx(Txt, { "x": 8, "y": 18, "text": "+", "c": warm, "w": 17, "size": 19, "bold": true }), _jsx(Txt, { "x": 8, "y": 92, "text": "\u2212", "c": blue, "w": 17, "size": 19, "bold": true }), _jsx(Guide, { "x": 19, "y": 12, "u": 188, "v": 12, "color": print, "width": 2, "dash": false }), _jsx(Guide, { "x": 19, "y": 86, "u": 188, "v": 86, "color": print, "width": 2, "dash": false }), _jsx(Guide, { "x": 19, "y": 12, "u": x(a.high), "v": 12, "color": warm, "width": 3, "dash": false }), _jsx(Guide, { "x": 19, "y": 86, "u": x(a.low), "v": 86, "color": blue, "width": 3, "dash": false }), _jsx(Guide, { "x": x(0) + 20, "y": 147, "u": x(2) + 20, "v": 147, "dash": false, "width": 1.6 }), _jsx(Guide, { "x": x(a.high) + 20, "y": 147, "u": x(a.low) + 20, "v": 147, "color": teal, "width": 3, "dash": false }), _jsx(Txt, { "x": 22, "y": 152, "w": 24, "text": "Y", "c": muted, "size": 15 }), phaseNames.map((name, i) => {
                const high = i === a.high, low = i === a.low, open = i === a.open;
                const c = high ? warm : low ? blue : muted, u = x(i), v = u + 20, s = high ? '+' : low ? '−' : ' Z';
                const label = zh ? name + ' 相' + (high ? '供电' : low ? '回流' : '悬空') : name + (high ? ' source' : low ? ' return' : ' floating');
                return _jsxs("g", { "key": i, children: [_jsxs("g", { ...spot('leg-' + i, label, 'line'), children: [_jsx("path", { "d": `M${u} 12V21M${u} 41V49`, "fill": "none", "stroke": high ? warm : muted, "strokeWidth": high ? 3 : 1.7 }), _jsx("path", { "d": `M${u} 49V57M${u} 77V86`, "fill": "none", "stroke": low ? blue : muted, "strokeWidth": low ? 3 : 1.7 }), _jsx(Contact, { "x": u, "y": 21, "on": high, "c": warm }), _jsx(Contact, { "x": u, "y": 57, "on": low, "c": blue }), _jsx("path", { "d": `M${v} 79V94`, "stroke": paper, "strokeWidth": 10 }), _jsx("path", { "d": `M${u} 49H${v}V80q-8 6 0 12v16`, "stroke": c, "strokeWidth": open ? 1.6 : 2.7, "fill": "none" }), _jsx("path", { "d": `M${v} 108c-11 0 -11 9 0 9c-11 0 -11 9 0 9c-11 0 -11 9 0 9v12`, "stroke": c, "strokeWidth": open ? 1.8 : 2.7, "fill": "none" }), [[u, 12], [u, 49], [u, 86], [v, 147]].map(([cx, cy], j) => _jsx("circle", { "key": j, "cx": cx, "cy": cy, "r": 2.8, "fill": j === 0 ? high ? warm : print : j === 2 ? low ? blue : print : c })), !open && _jsx(Arrow, { "x1": v, "y1": high ? 55 : 76, "x2": v, "y2": high ? 76 : 55, "color": c, "width": 3 })] }), _jsx(Pick, { "x": v, "y": 172, "w": 55, "text": name + s, "active": probe === i, "control": "probe", "value": i, "c": c, "size": 18 })] });
            })] });
}
function CurrentPlane({ a, zh }: {
    a: State;
    zh: boolean;
}) {
    // 方向图以合成电流幅值为一，减小导通电流时仍能看清两个相量。
    const len = 52;
    const [x, y] = polar(len, a.field), [u, v] = polar(len / Math.sqrt(3), a.high * 120);
    const [rx, ry] = polar(61, a.rotor);
    return _jsxs("g", { ...spot('space-vector', zh ? '静止坐标系下的电流合成与转子电角轴' : 'Current sum and rotor axis in electrical coordinates'), children: [_jsx("circle", { "r": 62, "stroke": faint, "strokeWidth": 1.4, "fill": "none" }), pairsOn.map((_, i) => _jsx("path", { "key": i, "d": band(55, 61, i * 60 - 28, i * 60 + 28), "fill": print, "opacity": .08 })), phaseNames.map((s, i) => {
                const [x, y] = polar(65, 120 * i), [tx, ty] = polar(76, 120 * i);
                return _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": 0, "y": 0, "u": x, "v": y, "color": muted, "width": 1 }), _jsx("path", { "d": arc(60, i * 120 - 11, i * 120 + 11), "fill": "none", "stroke": i === a.open ? muted : i === a.high ? warm : blue, "strokeWidth": 3.3 }), _jsx(Txt, { "x": tx, "y": ty + 5, "w": 17, "text": s, "size": 16, "bold": true, "c": i === a.open ? muted : i === a.high ? warm : blue })] });
            }), _jsx("path", { "d": arc(37, a.rotor, a.field), "stroke": ochre, "strokeWidth": 1.8, "fill": "none" }), _jsx(Arrow, { "x1": 0, "y1": 0, "x2": rx, "y2": ry, "color": ochre, "width": 3.2 }), _jsx(Arrow, { "x1": 0, "y1": 0, "x2": u, "y2": v, "color": warm, "width": 2.5 }), _jsx(Arrow, { "x1": u, "y1": v, "x2": x, "y2": y, "color": blue, "width": 2.5 }), _jsx(Arrow, { "x1": 0, "y1": 0, "x2": x, "y2": y, "color": teal, "width": 3.6 }), _jsx(Dot, { "x": 0, "y": 0, "r": 3, "c": ink })] });
}
export function SixStep({ p, t, zh, compact }: SceneProps) {
    const waiting = waitingForMark(useMark()), a = sixAt(p, waiting ? 0 : t), probe = p.probe!;
    const left = compact ? 42 : 301, w = compact ? 332 : 315, h = compact ? 40 : 48, base = compact ? 307 : 214;
    const X = (u: number) => left + w * u / 360, Y = (v: number) => base - v * h / 6;
    const x0 = compact ? 165 : 456, x1 = compact ? 372 : 610, bar = compact ? 244 : 126;
    const lag = x0 + (x1 - x0) * (p.lag! + 30) / 60;
    const read = `e${phaseNames[probe]} ${waiting ? '?' : signed(a.volts, 5)} V   ·   i${phaseNames[probe]} ${signed(a.amps, 4)} A`;
    const title = zh ? `电 ${fmt(a.u, 1)}°  ·  机 ${fmt(a.travel, 1)}°` : `Elec ${fmt(a.u, 1)}°  ·  Mech ${fmt(a.travel, 1)}°`;
    const status = zh ? `步 ${a.sector + 1} · ${phaseNames[a.open]} 相悬空` : `Step ${a.sector + 1} · ${phaseNames[a.open]} floats`;
    const knots = [0, 360, ...[0, 120, 180, 300].map(q => wrap(q + 120 * probe - p.lag!))].sort((l, r) => l - r);
    return _jsx(_Fragment, { children: [_jsx("g", { "transform": compact ? 'translate(7 9)' : 'translate(4 12) scale(1.28)', children: _jsx(Bridge, { "a": a, "zh": zh, "probe": probe }) }), _jsx("g", { "transform": compact ? 'translate(297 80)' : 'translate(350 79)', children: _jsx(CurrentPlane, { "a": a, "zh": zh }) }), _jsx(Txt, { "x": compact ? 303 : 531, "y": compact ? 171 : 29, "w": 180, "text": status, "c": ink, "bold": true, "size": 17, "id": "open" }), _jsx(Txt, { "x": compact ? 303 : 531, "y": compact ? 193 : 55, "w": 170, "text": (zh ? '超前 ' : 'Lead ') + fmt(a.lead, 2) + '°  ·  ' + fmt(a.power, 2) + ' W', "c": teal, "bold": true, "size": 17, "id": "lead" }), _jsx(Txt, { "x": compact ? 11 : 135, "y": compact ? 219 : 271, "w": compact ? 182 : 245, "text": read, "c": teal, "size": 17, "bold": true, "align": compact ? 'start' : 'middle', "id": "emf" }), _jsx(Txt, { "x": compact ? 389 : 135, "y": compact ? 219 : 299, "w": compact ? 185 : 250, "text": title, "c": ink, "size": 16, "align": compact ? 'end' : 'middle', "id": "turn" }), _jsx(Txt, { "x": compact ? 78 : 531, "y": compact ? 249 : 95, "w": compact ? 142 : 164, "text": (zh ? '换相滞后  ' : 'Lag  ') + signed(p.lag!, 5) + '°', "size": 16, "c": ochre, "bold": true, "id": "lag" }), _jsx(Guide, { "x": x0, "y": bar, "u": x1, "v": bar, "color": faint, "dash": false, "width": 4 }), _jsx(Guide, { "x": (x0 + x1) / 2, "y": bar - 6, "u": (x0 + x1) / 2, "v": bar + 6, "color": ochre, "dash": false, "width": 1.5 }), _jsx(Dot, { "x": lag, "y": bar, "c": ochre, "r": 7 }), _jsx(Drag, { "cx": lag, "cy": bar, "control": "lag", "r": 18, "value": px => (px - x0) * 60 / (x1 - x0) - 30 }), [-6, 0, 6].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": left, "y": Y(v), "u": X(360), "v": Y(v), "color": v ? faint : muted, "dash": !!v }), _jsx(Txt, { "x": left - 7, "y": Y(v) + 5, "w": 30, "text": String(v), "align": "end", "size": 15, "c": muted })] })), pairsOn.map((pair, i) => {
                const x = X(i * 60), label = pathName(pair), hit = i === a.sector, z = 3 - pair[0] - pair[1];
                return _jsxs("g", { "key": i, children: [probe === z && _jsx("rect", { "x": x, "y": base - h, "width": w / 6, "height": 2 * h, "fill": warm, "opacity": .14 }), _jsx(Guide, { "x": x, "y": base - h, "u": x, "v": base + h + 5, "color": faint, "dash": false, "width": 1.2 }), _jsx(Txt, { "x": x + w / 12, "y": base + h + 32, "w": w / 6 - 4, "text": label, "size": 16, "bold": hit, "c": hit ? blue : ink }), hit && _jsx("path", { "d": `M${x + 6} ${base + h + 39}h${w / 6 - 12}`, "stroke": blue, "strokeWidth": 2.5 }), _jsx(Tap, { "x": x + w / 12, "y": base + h + 27, "w": w / 6 - 1, "h": 34, "label": label, "control": "time", "value": sixTime(60 * i + 30), "at": "keep" })] });
            }), !waiting && _jsx(_Fragment, { children: [_jsx(Trace, { "points": knots.map(u => [X(u), Y(phaseEMF(u, probe, p.lag!))].join(',')).join(' '), "c": teal, "width": 2.7, "id": "back-emf", "name": zh ? '所测相对星点的反电势' : 'Back EMF relative to motor neutral' }), _jsx(Guide, { "x": X(a.u), "u": X(a.u), "y": base - h, "v": base + h, "color": blue }), _jsx(Dot, { "x": X(a.u), "y": Y(a.volts), "r": 6, "c": blue }), _jsx(Drag, { "cx": X(a.u), "cy": Y(a.volts), "control": "time", "r": 19, "label": zh ? '沿电角行程拖时间' : 'Scrub electrical travel', "value": px => {
                            const deg = (px - left) * 360 / w, stop = Math.round(deg / 30) * 30;
                            return sixTime(Math.abs(deg - stop) < 4 ? stop : deg);
                        } })] }), _jsx(VerticalGuess, { "x": X(15), "y": base - h, "h": 2 * h, "zero": base, "unit": -h / 6, "value": phaseEMF(15, probe, p.lag!) })] });
}
