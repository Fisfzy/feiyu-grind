// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/engineering-design.tsx.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {chartScale,fittsLaw} from "../../../core/model/lecture/labs/engineering-design.js";
import {digits} from "../../../core/model/lecture/physics/controls.js";
import {type PointerEvent,useContext,useState} from "../../runtime/index.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {Hand} from "../physics/drag.js";
import {blue,Drag,faint,Guide,ink,muted,paper,type SceneProps,seq,spot,Tag,teal,warm} from "./paper.js";
import {space} from "./plot-paper.js";
import {Label,Options,Tap} from "./step-paper.js";
type Trial = {
    start: number;
    source: string;
    misses: number;
    elapsed?: number;
    miss?: {
        x: number;
        y: number;
    };
};
// 只测两次按下间的时间。结果在移动时钟、更改条件、退出试验时销毁，不存入课件或讲稿。
function TimedTarget({ zh, x, y, target, width, w, h, enabled }: {
    zh: boolean;
    x: number;
    y: number;
    target: number;
    width: number;
    w: number;
    h: number;
    enabled: boolean;
}) {
    const hand = useContext(Hand);
    const [trial, set] = useState<Trial>();
    const active = trial && trial.elapsed === undefined;
    const changed = (where: string, stamp: number, source: string, miss?: {
        x: number;
        y: number;
    }) => {
        if (!enabled || !hand)
            return;
        if (where === 'start')
            return set({ start: stamp, misses: 0, source });
        if (!trial || !active || trial.source !== source)
            return;
        set(where === 'finish' ? { ...trial, elapsed: Math.max(0, Math.round(stamp - trial.start)) } : { ...trial, misses: trial.misses + 1, ...(miss ? { miss } : {}) });
    };
    const hit = (where: string) => (e: PointerEvent<SVGRectElement>) => {
        if (!e.isPrimary || e.button !== 0)
            return;
        e.preventDefault();
        e.stopPropagation();
        if (!enabled) {
            hand?.change('time', hand.t, 'keep', 'pick');
            return;
        }
        e.currentTarget.focus({ preventScroll: true });
        const m = e.currentTarget.getScreenCTM();
        const pt = m && where === 'miss' ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : undefined;
        changed(where, e.timeStamp, e.pointerType, pt);
    };
    const prompt = !trial ? (zh ? '先按起点，再点目标条' : 'Press start, then hit the strip') :
        (active ? (zh ? '点中目标条' : 'Hit the strip') : trial.source === 'key' ? (zh ? '键盘选择完成，不计时' : 'Keyboard selection, untimed') :
            (zh ? '这次 ' : 'Trial ') + trial.elapsed + ' ms') + (zh ? '\u3000·\u3000偏了 ' : '\u3000·\u3000misses ') + trial.misses;
    return _jsxs("g", { children: [_jsx("rect", { "x": x - 19, "width": 38, "y": y - 40, "height": 80, "rx": 6, "stroke": teal, "strokeWidth": 2, "fill": teal, "fillOpacity": active ? .05 : .24 }), _jsx("circle", { "cx": x, "cy": y, "r": 4, "fill": teal }), _jsx("rect", { "x": target - width / 2, "width": width, "y": y - 40, "height": 80, "fill": blue, "fillOpacity": active ? .65 : .32 }), _jsx(Guide, { "x": target, "y": y - 41, "u": target, "v": y + 41, "color": blue, "width": 1.2 }), trial?.miss && Math.abs(trial.miss.y - y) < 42 && trial.miss.x > 6 && trial.miss.x < w - 6 && _jsx("path", { "d": 'M' + (trial.miss.x - 5) + ' ' + (trial.miss.y - 5) + 'l10 10m-10 0l10 -10', "fill": "none", "stroke": warm, "strokeWidth": 2.4 }), hand && _jsxs("g", { children: [enabled && active && _jsx("rect", { "x": 0, "y": y - 72, "width": w, "height": 144, "fill": "transparent", "onPointerDown": hit('miss') }), ['start', 'finish'].map((where, i) => {
                        const size = i ? width : 38;
                        return _jsx("rect", { "key": where, "role": "button", "tabIndex": 0, "data-point": where, "className": "dt2-lab-drag", "style": { cursor: 'pointer' }, "x": (i ? target : x) - size / 2, "width": size, "height": 80, "y": y - 40, "fill": "transparent", "stroke": "transparent", "aria-label": zh ? i ? '目标条' : '起点' : i ? 'Target strip' : 'Start', "onPointerDown": hit(where), "onKeyDown": e => {
                                if (e.key !== 'Enter' && e.key !== ' ')
                                    return;
                                e.preventDefault();
                                e.stopPropagation();
                                if (!enabled)
                                    hand.change('time', hand.t, 'keep', 'pick');
                                else
                                    changed(where, e.timeStamp, 'key');
                            }, "onClick": e => { e.stopPropagation(); if (!e.detail)
                                changed(where, e.timeStamp, 'key'); } });
                    })] }), _jsx("g", { "role": "status", "aria-live": "polite", children: _jsx(Label, { "x": w / 2, "y": h - 13, "text": enabled ? prompt : (zh ? '暂停后点「自己试」计时' : 'Pause and try it to time a run'), "width": w - 18, "tone": trial ? teal : muted, "size": 17 }) })] });
}
export function Fitts({ p, t, zh, compact, counterpart: q, trying, still }: SceneProps) {
    const { w, h } = space(compact), a = fittsLaw(p), x = 41, y = compact ? 164 : 133;
    const scale = (w - 91) / Math.max(300, p.distance! + p.width! / 2, q ? q.distance! + q.width! / 2 : 0);
    const d = p.distance! * scale, s = p.width! * scale, u = x + d, fit = s >= 2 && d - s / 2 > 25;
    const presets = [{ distance: 120, width: 16 }, { distance: 240, width: 80 }];
    const ruler = y - (compact ? 67 : 55), idY = compact ? 269 : 232;
    const cap = Math.max(1, a.ms, q ? fittsLaw(q).ms : 0, ...presets.map(v => fittsLaw({ ...p, ...v }).ms));
    const span = w * (compact ? .40 : .51), val = (v: number) => span * v / cap;
    const time = compact ? 331 : 268, intercept = val(p.offset!), movement = val(a.ms - p.offset!);
    const delay = digits(p.offset!, 5), add = '+' + digits(a.ms - p.offset!, 5);
    return _jsxs("g", { children: [presets.map(({ distance, width }, i) => {
                const label = (zh ? i ? '远而宽' : '近而窄' : i ? 'Far, wide' : 'Near, narrow') + ' ' + distance + '/' + width;
                const on = distance === p.distance && width === p.width;
                return _jsxs("g", { "key": i, children: [_jsx(Label, { "x": w * (i + .5) / 2, "y": 24, "width": w * .48, "text": label, "tone": on ? blue : muted, "strong": on, "size": 17 }), _jsx(Tap, { "x": w * (i + .5) / 2, "y": 19, "w": w / 2, "h": 38, "label": label, "control": "distance", "value": distance, "second": { key: 'width', value: width } })] });
            }), _jsx(Label, { "x": w / 2, "y": compact ? 64 : 55, "text": 'D = ' + digits(p.distance!, 6) + ' px\u3000\u3000 W = ' + digits(p.width!, 6) + ' px', "width": w - 18, "size": 17, "id": "measure" }), _jsx(Guide, { "x": x, "y": ruler, "u": u, "v": ruler, "dash": false, "color": muted }), t >= 2 && s >= 5 && seq(Math.ceil(a.ratio)).map(i => {
                const length = Math.min(s, d - s * i), start = x + s * i, whole = i + 1 <= a.ratio;
                if (length <= 0)
                    return null;
                return _jsxs("g", { "key": i, children: [_jsx("rect", { "x": start, "y": ruler - 8, "width": length, "height": 16, "fill": whole ? blue : warm, "fillOpacity": whole ? (i % 2 ? .21 : .46) : .75, "stroke": paper, "strokeWidth": 1 }), s >= 30 && whole && _jsx(Tag, { "x": start + s / 2, "y": ruler + 5, "size": 17, "color": blue, children: i + 1 })] });
            }), [x, u].map(cx => _jsx(Guide, { "key": cx, "x": cx, "y": ruler - 10, "u": cx, "v": y - 41, "color": muted, "dash": false })), fit ? _jsxs("g", { children: [_jsx(Guide, { "x": x, "u": u, "y": y, "v": y, "color": faint }), _jsx(TimedTarget, { "key": [p.distance, p.width, p.offset, p.slope, t, w, !!trying, !!still, s].join(':'), "x": x, "y": y, "target": u, "width": s, "zh": zh, "w": w, "h": h, "enabled": !!trying && !!still }), _jsx("path", { "d": 'M' + (u - s / 2) + ' ' + (y + 43) + 'v5h' + s + 'v-5', "stroke": blue, "strokeWidth": 2, "fill": "none" }), _jsx(Tag, { "x": x, "y": y + 67, "color": teal, "size": 17, children: zh ? '起点' : 'Start' }), _jsx(Tag, { "x": u, "y": y + 67, "color": blue, "size": 17, children: d < 80 ? 'W' : zh ? '目标 W' : 'Target W' })] }) : _jsx(Label, { "x": w / 2, "y": y + 6, "width": w - 20, "tone": warm, "size": 17, "text": zh ? '起点太近或目标太细，暂停计时' : 'Too close or narrow to time a trial' }), t >= 2 && _jsxs("g", { children: [_jsx(Label, { "x": w * .291, "y": idY, "width": w * .56, "size": 17, "text": (zh ? '跨过 ' : 'D / W = ') + digits(a.ratio, 5) + (zh ? ' 个目标宽度' : ' widths'), "id": "ratio" }), _jsx(Label, { "x": w * .787, "y": idY, "width": w * .408, "text": 'ID ' + digits(a.id, 5) + ' bit', "size": 17, "id": "id", "tone": muted })] }), t >= 4 && _jsxs("g", { children: [a.ms >= 0 && p.offset! >= 0 && _jsxs("g", { ...spot('duration', (zh ? '截距 ' : 'Intercept ') + p.offset + ' + ' + digits(a.ms - p.offset!, 5) + ' ms'), children: [_jsx("rect", { "x": 20, "y": time - 13, "width": span, "height": 16, "fill": faint, "fillOpacity": .48 }), _jsx("rect", { "x": 20, "y": time - 13, "width": intercept, "height": 16, "fill": muted, "fillOpacity": .69 }), _jsx("rect", { "x": 20 + intercept, "y": time - 13, "width": movement, "height": 16, "fill": blue, "fillOpacity": .8 }), intercept > delay.length * 9 + 5 && _jsx(Tag, { "x": 20 + intercept / 2, "y": time + 1, "color": ink, "size": 17, children: delay }), movement > add.length * 9 + 5 && _jsx(Tag, { "x": 20 + intercept + movement / 2, "y": time + 1, "color": ink, "size": 17, children: add })] }), _jsx(Label, { "x": a.ms < 0 || p.offset! < 0 ? w / 2 : (w + span + 18) / 2, "y": time + 2, "width": w - span - 28, "text": a.ms >= 0 ? (zh ? '预计 ' : 'Estimate ') + digits(a.ms, 5) + ' ms' : (zh ? '超出拟合范围' : 'Outside fitted range'), "tone": blue, "strong": true, "id": "estimate", "size": 18 })] })] });
}
function Bars({ p, t, zh, compact, counterpart: q }: SceneProps) {
    const a = chartScale(p, t), { w, h } = space(compact), min = Math.min(...a.data);
    const floor = h - 93, top = compact ? 110 : 101, height = floor - top;
    const max = Math.max(a.top, q ? chartScale(q, t).top : 0), Y = (v: number) => floor - height * v / max;
    const cut = Y(a.base), unit = min / max, heightMin = height * unit, split = p.form === 1;
    const width = w * (split ? .105 : .155), left = w * .059, box = w * .51;
    const zoom = max / (a.top - a.base), base = digits(a.base, 9);
    // Normal drags follow the actual cut. A tiny smaller bar needs a separate percentage handle.
    const stretch = heightMin < 50, track = stretch ? height : heightMin;
    const handle = stretch ? floor - track * p.cut! / 100 : cut, canMove = split && min > 0;
    const X = (j: number) => w * (split ? .15 + j * .207 : .288 + j * .427);
    const lead = (zh ? '完整柱' : 'Whole bars');
    return _jsxs("g", { children: [_jsx(Label, { "x": split ? w * .239 : w / 2, "y": 62, "width": split ? w * .447 : w - 16, "tone": muted, "size": 16, "text": canMove ? (stretch ? (zh ? '拖动尺子 ' : 'Drag ') + p.cut + '%' : (zh ? '完整柱 · 拖橙线' : 'Whole · drag cut')) : lead }), split && _jsx(Label, { "x": w * .746, "y": 62, "width": w * .49, "tone": warm, "size": 16, "id": "zoom", "text": zoom === 1 ? (zh ? '剩余段 · 不放大' : 'No zoom') : (zh ? '剩余段放大 ' : 'Zoom × ') + digits(zoom, 5) + (zh ? ' 倍' : '') }), _jsx(Guide, { "x": left, "u": split ? w * .422 : w * .96, "y": floor, "v": floor, "dash": false, "color": ink }), split && _jsxs("g", { children: [_jsx("path", { "d": 'M' + w * .42 + ' ' + top + 'H' + box + 'V' + floor + 'H' + w * .96, "stroke": faint, "strokeWidth": 1.6, "fill": "none", "strokeDasharray": "4 4" }), _jsx("path", { "d": 'M' + w * .422 + ' ' + cut + 'L' + box + ' ' + floor + 'H' + w * .965, "stroke": warm, "fill": "none", "strokeWidth": 2 })] }), a.data.map((v, j) => {
                const x = X(j), u = w * (.626 + j * .24), color = j ? teal : blue, raw = 'AB'[j] + ' ' + digits(v, 6);
                const visible = digits(v - a.base, 7), topRight = floor - height * a.size[j]!;
                // Keep all six decimal places of a 99.9999% cut on three-digit bars.
                const exact = Math.abs(Number(digits(v, 6)) - Number(base) - Number(visible)) <= Number.EPSILON * 4 * v;
                return _jsxs("g", { "key": j, children: [_jsxs("g", { ...spot('mark' + j, raw), children: [_jsx(Label, { "x": x, "y": top - 9, "width": w * (split ? .181 : .3), "tone": color, "size": 17, "text": raw, "strong": true }), _jsx("rect", { "x": x - width / 2, "y": Y(v), "width": width, "height": floor - Y(v), "fill": faint, "fillOpacity": .55 }), _jsx("rect", { "x": x - width / 2, "y": Y(v), "width": width, "height": cut - Y(v), "fill": color, "fillOpacity": .78 }), _jsx("path", { "d": 'M' + (x - width / 2) + ' ' + floor + 'V' + Y(v) + 'h' + width + 'V' + floor, "stroke": color, "fill": "none", "strokeWidth": 1.3 })] }), split && _jsxs("g", { ...spot('part' + j, digits(v, 6) + ' − ' + base + (exact ? ' = ' : ' ≈ ') + visible), children: [_jsx(Label, { "x": u, "y": top - 9, "width": w * .228, "size": 17, "strong": true, "text": 'AB'[j] + (visible.length > 6 ? ' ' : '\u3000') + visible, "tone": color }), _jsx("rect", { "x": u - width * .705, "y": topRight, "width": width * 1.41, "height": floor - topRight, "fill": color, "fillOpacity": .78 })] })] });
            }), !split && _jsx(Guide, { "x": X(0) + width / 2, "u": X(1) + width / 2, "y": Y(a.data[0]!), "v": Y(a.data[0]!), "color": ink }), canMove && _jsxs("g", { children: [_jsx(Guide, { "x": left, "y": floor - track, "u": left, "v": floor, "color": faint, "width": 3, "dash": false }), _jsx(Guide, { "x": left + (stretch ? 12 : 0), "u": w * .422, "y": cut, "v": cut, "color": warm, "width": 2.4, "dash": false }), _jsx("circle", { "cx": left, "cy": handle, "r": 8, "fill": paper, "stroke": warm, "strokeWidth": 2.6 }), _jsx(Drag, { "cx": left, "cy": handle, "control": "cut", "value": (_, v) => 100 * (floor - v) / track, "at": "end" })] }), _jsx(Label, { "x": split ? w * .24 : w / 2, "y": floor + 24, "size": 16, "width": w * .46, "text": zh ? '从 0 量' : 'Start at 0', "tone": muted }), split && _jsx(Label, { "x": w * .74, "y": floor + 24, "size": 16, "width": w * .49, "id": "base", "tone": warm, "text": (zh ? '从 ' : 'Start at ') + base + (zh ? ' 量' : '') })] });
}
function Areas({ p, t, zh, compact, counterpart: q }: SceneProps) {
    const { w, h } = space(compact), a = chartScale(p, t), radial = p.form === 3;
    const top = Math.max(a.top, q ? chartScale(q, t).top : 0), span = Math.min(w * .199, (h - 158) / 2);
    const cy = (h + 10) / 2, ratio = a.top / top, R = span * (radial ? ratio : Math.sqrt(ratio));
    const showRing = radial && a.data.some((v, j) => Math.abs(span * Math.sqrt(v / top) - R * a.size[j]!) > .15);
    return _jsxs("g", { children: [a.data.map((v, j) => {
                const x = w * (.25 + j * .5), r = R * a.size[j]!, correct = span * Math.sqrt(v / top), color = j ? teal : blue;
                const label = 'AB'[j] + '\u3000' + digits(v, 6);
                return _jsxs("g", { "key": j, ...spot('mark' + j, label), children: [_jsx(Label, { "x": x, "y": 65, "width": w * .45, "size": 18, "text": label, "strong": true, "tone": color }), radial && Math.abs(correct - r) > .15 && _jsx("circle", { "cx": x, "cy": cy, "r": correct, "stroke": warm, "strokeWidth": 1.8, "strokeDasharray": "5 4", "fill": warm, "fillOpacity": .11 }), _jsx("circle", { "cx": x, "cy": cy, "r": r, "fill": paper }), _jsx("circle", { "cx": x, "cy": cy, "r": r, "stroke": color, "strokeWidth": 2, "fill": color, "fillOpacity": .13 }), t >= 2 && r > 0 && _jsxs("g", { children: [_jsx(Guide, { "x": x, "y": cy, "u": x + r, "v": cy, "color": color, "dash": false, "width": 2.2 }), _jsx(Guide, { "x": x, "y": cy, "u": x, "v": cy - r, "color": color, "dash": false, "width": 2.2 }), _jsx("path", { "d": 'M' + x + ' ' + (cy - r) + 'h' + r + 'v' + r, "fill": "none", "stroke": color, "strokeWidth": 1.2, "strokeDasharray": "3 4" }), _jsx("circle", { "cx": x, "cy": cy, "r": 3.5, "fill": color })] })] });
            }), _jsx(Label, { "x": w / 2, "y": h - 45, "width": w - 12, "size": 16, "tone": radial ? warm : muted, "text": showRing ? (zh ? '按半径画 · 虚线是按面积时的轮廓' : 'Radius by value · dashed ring for area') :
                    radial ? (zh ? '半径与原数成正比' : 'Radius by value') :
                        (zh ? '半径取平方根，面积按原数' : 'Square-root radii preserve the area ratio') })] });
}
export function Encoding(props: SceneProps) {
    const { p, t, zh, compact } = props, { w, h } = space(compact), a = chartScale(p, t);
    const ratio = (v: number | null) => v === null ? '—' : digits(v, 6);
    return _jsxs("g", { children: [_jsx(Options, { "x": 6, "y": 22, "w": w - 12, "control": "form", "selected": p.form!, "items": zh ? ['起点 0', '截断轴', '按面积', '按半径'] : ['From 0', 'Cut axis', 'By area', 'By radius'] }), a.area ? _jsx(Areas, { ...props }) : _jsx(Bars, { ...props }), _jsx(Label, { "x": w * .235, "y": h - 14, "width": w * .46, "size": 17, "text": (zh ? '原数 B/A\u3000' : 'Values B/A\u3000') + ratio(a.actual), "id": "values" }), t >= 2 && _jsx(Label, { "x": w * .737, "y": h - 14, "width": w * .515, "size": 17, "tone": a.base || p.form === 3 ? warm : blue, "text": (zh ? a.area ? '面积比' : '柱长比' : a.area ? 'Area' : 'Length') + ' B/A\u3000' + ratio(a.apparent), "id": "marks", "strong": true })] });
}

/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unused-vars -- End of generated scene lint override. */