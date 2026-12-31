// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/drive-section.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {arc,band,polar,Shaft,shift} from "./drive-paper.js";
import {Dot,Hatch,ochre,print,Txt} from "./p18-ink.js";
/** 共用的轴端剖面。外壳、定子槽固定；北极序号随转子走，字标始终正读。 */
import {blue,ink,paper,seq,spot,teal,warm} from "./paper.js";
export function Housing({ uid, slots, zh }: {
    uid: string;
    slots: number;
    zh: boolean;
}) {
    const cut = uid + '-core', pitch = 360 / slots;
    return _jsxs("g", { ...spot('stator', zh ? '固定机座、叠片和槽中绕组' : 'Fixed frame, laminations and slot windings'), children: [_jsx(Hatch, { "id": cut, "c": print, "step": 4.5, "tilt": 38 }), seq(4).map(i => _jsxs("g", { "transform": `rotate(${45 + i * 90})`, "key": i, children: [_jsx("path", { "d": "M95 -14L105 -10Q112 0 105 10L95 14", "fill": paper, "stroke": print, "strokeWidth": 1.6 }), _jsx("circle", { "cx": 102, "r": 3.2, "stroke": print, "strokeWidth": 1.2, "fill": print, "fillOpacity": .22 })] })), _jsx("circle", { "r": 99, "fill": paper, "stroke": print, "strokeWidth": 2.2 }), _jsx("circle", { "r": 96, "stroke": print, "strokeWidth": 1, "fill": `url(#${cut})`, "fillOpacity": .42 }), _jsx("circle", { "r": 92, "stroke": print, "strokeWidth": 1, "fill": print, "fillOpacity": .08 }), seq(slots).map(i => _jsxs("g", { "key": i, "transform": `rotate(${i * pitch})`, children: [_jsx("path", { "d": "M77 -3H81L83 -5H90Q93 0 90 5H83L81 3H77Z", "fill": paper, "stroke": print, "strokeWidth": 1.15 }), _jsx("rect", { "x": 83, "y": -3.5, "width": 7, "height": 7, "rx": 2, "fill": ochre, "fillOpacity": .68 }), _jsx("path", { "d": "M84 0h5M86.5 -2.5v5", "stroke": paper, "strokeWidth": 1.2, "fill": "none" })] })), _jsx("circle", { "r": 77, "fill": paper, "stroke": print, "strokeWidth": 1.6 })] });
}
export function MagneticRotor({ angle, pairs, zh }: {
    angle: number;
    pairs: number;
    zh: boolean;
}) {
    const pitch = 180 / pairs;
    return _jsxs("g", { ...spot('poles', zh ? `${pairs} 对转子磁极` : `${pairs} rotor pole pairs`), children: [_jsx("circle", { "r": 54, "fill": paper, "stroke": print, "strokeWidth": 1.8 }), _jsx("circle", { "r": 30, "fill": print, "fillOpacity": .08, "stroke": print, "strokeWidth": 1.3 }), _jsx("circle", { "r": 27, "fill": "none", "stroke": print, "strokeOpacity": .5 }), seq(2 * pairs).map(i => {
                const a = angle + i * pitch, north = i % 2 === 0, c = north ? warm : teal;
                const from = a - pitch * .46, to = a + pitch * .46, [x, y] = polar(41, a);
                return _jsxs("g", { "key": i, children: [_jsx("path", { "d": band(31, 53, from, to), "fill": c, "fillOpacity": .24, "stroke": print, "strokeWidth": 1.15 }), _jsx("path", { "d": arc(50, from + 1, to - 1), "stroke": c, "strokeWidth": 5.6, "fill": "none" }), _jsx("path", { "d": arc(34, from + 2, to - 2), "stroke": paper, "strokeWidth": 1.3, "fill": "none" }), _jsx(Txt, { "x": x, "y": y + 5.3, "w": 18, "text": north ? 'N' : 'S', "c": ink, "bold": true, "size": 15 })] });
            }), _jsxs("g", { "transform": `rotate(${-angle})`, children: [_jsx("path", { "d": "M10 -3L30 -1V1L10 3Z", "fill": warm }), _jsx("path", { "d": "M52 0H59", "stroke": warm, "strokeWidth": 3 }), _jsx(Dot, { "x": 58, "y": 0, "r": 4.8, "c": warm })] }), _jsx(Shaft, { "r": 14, "angle": angle })] });
}
/** 指明多极场中跟踪的是哪一根轴，不把气隙里的合成磁链误标成了定子 N 极。 */
export function FieldAxis({ angle, pairs, zh }: {
    angle: number;
    pairs: number;
    zh: boolean;
}) {
    const pitch = 180 / pairs;
    return _jsx("g", { ...spot('field-wave', zh ? '跟踪的合成磁场轴' : 'Tracked magnetic field axis'), children: seq(pairs).map(i => _jsxs("g", { "key": i, "transform": `rotate(${-angle - i * 2 * pitch})`, children: [_jsx("path", { "d": arc(72, -pitch * .45, pitch * .45), "stroke": blue, "strokeWidth": 6, "opacity": i ? .12 : .3, "fill": "none" }), _jsx("path", { "d": "M76 -8L62 0L76 8Z", "fill": blue, "stroke": paper, "strokeWidth": 1.2, "opacity": i ? .5 : 1 }), i === 0 && _jsx("circle", { "transform": shift(71, 0), "r": 1.7, "fill": paper })] })) });
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */