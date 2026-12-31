// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/learning.tsx.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {fmt} from "../../../core/model/lecture/labs/lab-kit.js";
import {polynomial} from "../../../core/model/lecture/labs/learning-fit.js";
import {niceTop} from "../../../core/model/lecture/physics/controls.js";
import {type ComponentType,useMemo} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Centers} from "./m17-centers.js";
import {Decision} from "./m17-classify.js";
import {RealTime} from "./m17-realtime.js";
import {Tokens} from "./m17-tokens.js";
import {blue,faint,Guide,ink,muted,paper,poly,type SceneProps,seq,spot,Tag,warm} from "./paper.js";
import {Axes,plane,space} from "./plot-paper.js";
import {Label,Tap} from "./step-paper.js";
type FitRow = ReturnType<typeof polynomial>;
const diamond = (x: number, y: number, r: number) => 'M' + x + ' ' + (y - r) + 'l' + r + ' ' + r + ' -' + r + ' ' + r + ' -' + r + ' -' + r + 'z';
// 一套条件把 0 至 6 次都算完。回拨时只挪次数标记，两个图的尺子不跟着当前次数变。
function fittingScale(noise: number, other?: number) {
    const rows = seq(7).map(t => polynomial({ noise }, t));
    const both = other === undefined || other === noise ? rows : rows.concat(seq(7).map(t => polynomial({ noise: other }, t)));
    let lo = 0, hi = 0, top = 0;
    for (const a of both) {
        const values = [...a.training, ...a.validation].map(v => v.y).concat(seq(241).map(i => a.predict(i / 40 - 3)));
        lo = Math.min(lo, ...values);
        hi = Math.max(hi, ...values);
        top = Math.max(top, a.train, a.valid);
    }
    return { rows, lo: Math.floor(lo - .05 * (hi - lo)), hi: Math.ceil(hi + .05 * (hi - lo)), top: niceTop(top) };
}
function Profile({ rows, deg, top, compact, zh }: {
    rows: FitRow[];
    deg: number;
    top: number;
    compact: SceneProps['compact'];
    zh: boolean;
}) {
    const { w, h } = space(compact), left = compact ? 54 : 417, right = w - 25, y = compact ? 284 : 88, base = compact ? 350 : 250;
    const step = (right - left) / 6, X = (i: number) => left + step * i, Y = (e: number) => base - (base - y) * e / top;
    const title = (zh ? '均方误差 · 次数 ' : 'MSE by degree · ') + deg;
    return _jsxs("g", { children: [_jsx(Label, { "x": compact ? w / 2 : 501, "y": y - 16, "text": title, "width": compact ? w - 12 : 252, "size": 17, "strong": true, "id": "degree" }), [0, top].map(v => _jsxs("g", { "key": v, children: [_jsx(Guide, { "x": left, "y": Y(v), "u": right, "v": Y(v), "color": v ? faint : muted, "dash": !!v }), _jsx(Label, { "x": left - 29, "y": Y(v) + 5, "text": String(v), "width": 50, "size": 15, "tone": muted })] })), _jsx(Guide, { "x": X(deg), "y": y - 3, "u": X(deg), "v": base + 11, "color": ink }), (['train', 'valid'] as const).map((key, j) => {
                const tone = j ? warm : blue;
                return _jsxs("g", { "key": key, children: [_jsx("polyline", { "points": rows.map((row, i) => X(i) + ',' + Y(row[key])).join(' '), "fill": "none", "stroke": tone, "strokeDasharray": j ? '6 4' : undefined, "strokeWidth": 2.1 }), rows.map((row, i) => {
                            const x = X(i), v = Y(row[key]), on = i === deg;
                            return _jsx("g", { "key": i, ...spot(key + 'Mse' + i, (j ? (zh ? '验证 ' : 'Check ') : (zh ? '训练 ' : 'Train ')) + i + ' · ' + fmt(row[key], 4)), children: j ? _jsx("path", { "d": diamond(x, v, on ? 8 : 6), "stroke": tone, "fill": "none", "strokeWidth": on ? 2.7 : 1.9 }) : _jsx("circle", { "cx": x, "cy": v, "r": on ? 4.6 : 3.5, "stroke": paper, "strokeWidth": 1, "fill": tone }) });
                        })] });
            }), rows.map((_, i) => _jsxs("g", { "key": i, children: [i === deg && _jsx("circle", { "cx": X(i), "cy": base + 27, "r": 14, "fill": blue, "fillOpacity": .11, "stroke": blue, "strokeWidth": 2 }), _jsx(Tag, { "x": X(i), "y": base + 33, "size": 17, "color": i === deg ? blue : ink, "strong": i === deg, children: i }), _jsx(Tap, { "x": X(i), "y": (y + base + 42) / 2, "w": i === 0 ? Math.min(32, step - 1) : step - 1, "h": base + 42 - y, "control": "time", "value": i, "label": (zh ? '次数 ' : 'Degree ') + i })] })), !compact && _jsx(Label, { "x": 504, "y": h - 9, "text": zh ? '点一列换次数' : 'Tap a column to change degree', "tone": muted, "width": 260, "size": 15 })] });
}
function Fit({ p, t, compact, zh, counterpart }: SceneProps) {
    const { w, h } = space(compact), noise = p.noise!, other = counterpart?.noise;
    const { rows, lo, hi, top } = useMemo(() => fittingScale(noise, other), [noise, other]);
    const a = rows[Math.floor(t)]!, first = a.validation[0]!;
    const g = plane(w, h, -3, 3, lo, hi, { left: 43, right: compact ? 18 : 289, top: 49, bottom: compact ? 213 : 69 });
    const { X, Y } = g;
    const predicted = a.predict(first.x), delta = a.valid === 0 ? 0 : predicted - first.y;
    const probe = 'x = ' + first.x + ' · ' + (zh ? '实测 ' : 'Actual ') + first.y + ' · ' + (zh ? '拟合 ' : 'Fit ') + fmt(predicted, 4);
    const gap = (zh ? '相差 ' : 'Gap ') + fmt(Math.abs(delta), 4);
    return _jsxs("g", { children: [_jsx(Label, { "x": w * .24, "y": 23, "width": w * .47, "size": 17, "strong": true, "tone": blue, "id": "train", "text": (zh ? '● 训练误差  ' : '● Train MSE  ') + fmt(a.train, 4) }), _jsx(Label, { "x": w * .742, "y": 23, "width": w * .5, "size": 17, "strong": true, "tone": warm, "id": "valid", "text": (zh ? '◇ 验证误差  ' : '◇ Check MSE  ') + fmt(a.valid, 4) }), _jsx(Axes, { "g": g, "xs": a.training.map(v => v.x), "ys": [lo, 0, hi], "x": "", "y": "" }), _jsx("rect", { "x": X(first.x) - 11, "y": g.t - 6, "width": 22, "height": g.b - g.t + 12, "fill": warm, "fillOpacity": .09, "rx": 5 }), _jsx("polyline", { "fill": "none", "strokeWidth": 2.5, "stroke": ink, "points": poly(240, u => [X(6 * u - 3), Y(a.predict(6 * u - 3))]) }), a.training.map(({ x, y }, i) => _jsxs("g", { "key": i, children: [_jsx(Guide, { "x": X(x), "y": Y(y), "u": X(x), "v": Y(a.predict(x)), "color": blue, "width": 2.3, "dash": false }), _jsx("circle", { "cx": X(x), "cy": Y(y), "fill": blue, "r": 5.7, "stroke": paper, "strokeWidth": 1.3, ...spot('train' + i, (zh ? '训练点 ' : 'Train ') + '(' + x + ', ' + fmt(y) + ')') })] })), a.validation.map(({ x, y }, i) => {
                const fit = a.predict(x), name = (zh ? '验证点 ' : 'Check ') + '(' + x + ', ' + y + ') · ' + fmt(fit, 4);
                return _jsxs("g", { "key": i, ...spot('check' + i, name), children: [_jsx(Guide, { "x": X(x), "y": Y(y), "u": X(x), "v": Y(fit), "color": warm, "width": i ? 2.2 : 3 }), _jsx(Guide, { "x": X(x) - 5, "u": X(x) + 5, "y": Y(fit), "v": Y(fit), "color": warm, "width": 2.5, "dash": false }), _jsx("path", { "d": diamond(X(x), Y(y), 6.3), "fill": paper, "strokeWidth": 2.1, "stroke": warm })] });
            }), _jsx(Label, { "x": compact ? 143 : 133, "y": g.b + (compact ? 49 : 53), "width": compact ? 280 : 260, "size": 16, "text": probe, "id": "probe", "tone": ink }), _jsx(Label, { "x": compact ? 340 : 321, "y": g.b + (compact ? 49 : 53), "width": compact ? 115 : 106, "size": 16, "text": gap, "id": "gap", "tone": warm, "strong": true }), _jsx(Profile, { "rows": rows, "deg": a.deg, "top": top, "compact": compact, "zh": zh })] });
}
export const views: Record<string, ComponentType<SceneProps>> = {
    fitting: Fit, kmeans: Centers, decision: Decision, tokenizer: Tokens, realtime: RealTime,
};

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */