// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m82-cube.tsx.
import {corners,cubeEvents,edges3,type Point3,section} from "../../../core/model/lecture/labs/discrete-geometry.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
import {faceOn,labels,project,vertexId,type XY} from "./m82-section.js";
import {amber,blue,Drag,Guide,muted,paper,Pin,type SceneProps,spot,Tag,useMark,waitingForMark,warm} from "./paper.js";
import {clean,space} from "./plot-paper.js";
import {Label,Scale} from "./step-paper.js";
const print = 'var(--lab-print)', ochre = 'var(--lab-ochre)';
const coords = (ps: XY[]) => ps.map(p => p.x + ',' + p.y).join(' ');
const faces = [[4, 5, 7, 6], [2, 3, 7, 6], [1, 3, 7, 5]];
const corner = (q: Point3) => q.every(v => Math.abs(v) === .5);
const middle = (q: Point3) => q.some(v => Math.abs(v) < 1e-12);
const close = (points: XY[], i: number) => points.some((v, j) => i !== j && Math.hypot(v.x - points[i]!.x, v.y - points[i]!.y) < 12);
function headline(ps: Point3[], left: XY[], right: XY[], zh: boolean) {
    const count = ps.length;
    if (count === 1)
        return zh ? '切面只碰到一个角' : 'The plane touches one corner';
    if (count === 2)
        return zh ? '切面只碰到一条棱' : 'The plane touches one edge';
    if (right.some((_, i) => close(right, i)))
        return zh ? '靠得近的点也要分开数' : 'Count close dots separately';
    if (left.some((_, i) => close(left, i)))
        return zh ? '左图的点挤在一起，看看右图' : 'Use the right view to separate dots';
    if (count === 6 && ps.every(middle))
        return zh ? '六个棱中点连成正六边形' : 'Six midpoints form a regular hexagon';
    if (count === 4 && ps.every(corner) && [0, 1, 2].some(i => ps.every(q => q[i] === ps[0]![i])))
        return zh ? '切面和一个面重合' : 'The plane coincides with a face';
    if (ps.some(corner))
        return zh ? '切过顶点，重合的点只数一次' : 'Count each shared corner once';
    return zh ? '沿着蓝边，数一圈交点' : 'Count the dots along the blue outline';
}
function Plate({ points, id, name, face }: {
    points: XY[];
    id: string;
    name: string;
    face: boolean;
}) {
    const loc = spot(face ? 'section' : 'cut', name);
    if (points.length === 1)
        return _jsx("circle", { "cx": points[0]!.x, "cy": points[0]!.y, "r": 9, "fill": amber, ...loc });
    const path = coords(points);
    return _jsxs("g", { children: [_jsx("polygon", { "points": path, "fill": paper, "stroke": paper, "strokeWidth": 5 }), _jsx("polygon", { "points": path, "fill": amber, ...loc }), _jsx("polygon", { "points": path, "fill": points.length > 2 ? 'url(#' + id + '-hatch)' : 'none', "stroke": blue, "strokeWidth": points.length > 2 ? 2.8 : 4 })] });
}
function Pins({ points, positions, ids, words, face }: {
    points: XY[];
    positions: XY[];
    ids: number[];
    words: string[];
    face: boolean;
}) {
    return _jsx(_Fragment, { children: [points.map(({ x, y }, i) => {
                const q = positions[i]!, n = ids[i]!, id = (face ? 'face' : 'corner') + (n - 1), word = words[i]!;
                return _jsxs("g", { "key": n, "role": "group", "aria-label": word, "data-m82": n, children: [(close(points, i) || Math.hypot(q.x - x, q.y - y) > 20) && _jsx(Guide, { "x": x, "y": y, "u": q.x, "v": q.y, "color": blue, "dash": false, "width": 1.2 }), _jsx(Pin, { "x": x, "y": y, "r": 4.8, "id": id, "word": word }), _jsx(Tag, { "x": q.x, "y": q.y + 5.6, "size": 17, "color": blue, "strong": true, "id": id, "word": word, children: n })] });
            })] });
}
export function Cube({ p, t, zh, compact, uid, counterpart }: SceneProps) {
    const { w, h } = space(compact), mark = useMark(), hide = waitingForMark(mark);
    const a = section(p, t), ps = a.out.map(q => q.p), id = uid + '-m82';
    const base = mark ? h - 60 : h - 6;
    const x = hide ? w / 2 : compact ? 132 : 175, b = compact ? 306 : 484;
    const y = hide ? (base - 6) / 2 : compact ? base / 2 - 3 : base / 2 + 3;
    // A/B 使用同一长度标尺。同组内推切面时不按多边形的大小重新缩放。
    const scale = p.side! / Math.max(p.side!, counterpart?.side ?? 0);
    // 中心截面的跨度最大。极斜的切面可能沿竖直方向横跨整条体对角线。
    const middleCut = t === 3 ? a : section(p, 3);
    const halfHeight = Math.max(...faceOn(middleCut.out.map(q => q.p), a.n, 0, 0, 1).map(q => Math.abs(q.y)));
    const wide = Math.min(mark ? 124 : 151, (y - 38) / halfHeight);
    const k = hide ? (compact ? 153 : 119) : (compact ? 101 : wide) * scale;
    const at = project(x, y, k), cube = corners.map(at);
    const frame = edges3.map(([i, j]) => [cube[i]!, cube[j]!] as [
        XY,
        XY
    ]);
    const edges = (front: boolean) => edges3.map(([i, j], m) => {
        if ((j === 7) !== front)
            return null;
        const [l, r] = frame[m]!;
        return _jsx(Guide, { "key": m, "x": l.x, "y": l.y, "u": r.x, "v": r.y, "color": i === 0 ? muted : print, "dash": i === 0, "width": i === 0 ? 1.35 : front ? 1.8 : 2 });
    });
    const solid = _jsxs("g", { children: [_jsxs("defs", { children: [_jsx("pattern", { "id": id + '-dots', "width": 4, "height": 4, "patternUnits": "userSpaceOnUse", "patternTransform": "rotate(30)", children: _jsx("circle", { "cx": 2, "cy": 2, "r": .75, "fill": print, "opacity": .22 }) }), _jsx("pattern", { "id": id + '-hatch', "width": 6.5, "height": 6.5, "patternUnits": "userSpaceOnUse", "patternTransform": "rotate(33)", children: _jsx("path", { "d": "M3 0V6.5", "stroke": ochre, "strokeWidth": 1.1, "opacity": .46 }) })] }), faces.map((face, i) => _jsx("polygon", { "key": i, "points": coords(face.map(j => cube[j]!)), "fill": "var(--lab-sky)", "opacity": [.2, .33, .55][i] })), _jsx("polygon", { "points": coords(faces[2]!.map(j => cube[j]!)), "fill": 'url(#' + id + '-dots)' }), edges(false)] });
    const axis = mark && _jsx(Scale, { "w": w, "y": h - 39, "n": 4, "start": 3, "answer": mark.phase === 'done' ? middleCut.edges : -1 });
    if (hide) {
        const u = .5 / Math.max(...a.n.map(Math.abs)), end = at([a.n[0] * u, a.n[1] * u, u]);
        const along = Math.hypot(end.x - x, end.y - y) < 3;
        return _jsxs("g", { children: [_jsx(Label, { "x": x, "y": 23, "width": w - 20, "size": 20, "text": zh ? '过中心切一刀' : 'Cut through the center', "strong": true }), solid, edges(true), _jsx(Guide, { "x": 2 * x - end.x, "y": 2 * y - end.y, "u": end.x, "v": end.y, "color": warm, "dash": false, "width": 3 }), _jsx(Pin, { "x": x, "y": y, "id": "center", "word": zh ? '中心' : 'Center', "r": 5, "color": warm }), _jsx(Label, { "x": x, "y": base - 12, "width": w - 16, "size": 17, "text": along ? (zh ? '正对着切面' : 'Face-on cut') :
                        (zh ? '切面过中心，垂直于橙线' : 'Through the center, perpendicular to the orange line') }), axis] });
    }
    const left = ps.map(at), right = faceOn(ps, a.n, b, y, k), ids = ps.map(q => vertexId(q, a.n));
    const words = ps.map((q, i) => 'P' + ids[i] + ' (' + q.map(v => clean(v * p.side!, 4)).join(', ') + ')');
    const area = clean(a.area, 6), measurement = (zh ? '面积' : 'Area') + (Number(area) === a.area ? ' ' : ' ≈ ') + area;
    const count = a.edges ? (zh ? a.edges + ' 条边' : a.edges + ' sides') : (zh ? '多边形边数 0' : '0 polygon sides');
    const result = count + '   ·   ' + measurement;
    const constant = (zh ? '方程右端 d = ' : 'Right-hand side d = ') + clean(a.d, 5);
    const info = (zh ? '棱长 ' : 'Side ') + clean(p.side!, 5) + '   ·   ' + constant;
    const bottom = compact ? base - 47 : base - 5;
    const vertical = { top: compact ? 70 : 41, bottom: bottom - 26 };
    // 左侧把手中心 22、半径 22，给焦点轮廓和数字描边另外留 9。
    const l = labels(left, ids, { ...vertical, left: 53, right: compact ? 213 : 308 }, frame);
    const r = labels(right, ids, { ...vertical, left: compact ? 229 : 359, right: w - 10 }, []);
    const shift = compact ? 86 : mark ? 84 : 105, rail = (v: number) => y + shift * (1 - v / 3);
    const center = at(a.center), sy = rail(t);
    const caption = zh ? '立体图 · 同号是同一点' : 'Cube · Match the numbers';
    return _jsxs("g", { children: [_jsx(Label, { "x": compact ? w / 2 : x, "y": 24, "width": compact ? w - 14 : 315, "text": headline(ps, left, right, zh), "size": compact ? 21 : 20, "strong": true }), _jsx(Label, { "x": compact ? w / 2 : b, "y": compact ? 51 : 23, "width": compact ? w - 16 : 272, "tone": muted, "text": info, "size": 17 }), solid, _jsx(Plate, { "points": left, "id": id, "name": result, "face": false }), edges(true), _jsx(Plate, { "points": right, "id": id, "name": result, "face": true }), _jsx(Pins, { "points": left, "positions": l, "ids": ids, "words": words, "face": false }), _jsx(Pins, { "points": right, "positions": r, "ids": ids, "words": words, "face": true }), !compact && _jsx("path", { "d": `M316 ${y}h33m-7 -5l7 5-7 5`, "stroke": muted, "strokeWidth": 2.25, "fill": "none" }), _jsx(Guide, { "x": 22, "y": rail(6), "u": 22, "v": rail(0), "color": "var(--lab-line)", "dash": false, "width": 4 }), cubeEvents(p).map(v => _jsx(Guide, { "key": v, "x": 18, "u": 26, "y": rail(v), "v": rail(v), "dash": false, "color": muted })), _jsx(Pin, { "x": 22, "y": sy, "id": "plane", "word": constant, "r": 8, "outline": true }), _jsx(Drag, { "cx": 22, "cy": sy, "control": "time", "value": (_, v) => 3 + 3 * (y - v) / shift, "r": 22, "label": zh ? '切面位置' : 'Plane position' }), _jsx(Drag, { "cx": center.x, "cy": center.y, "control": "time", "value": (_, v) => t + 3 * (center.y - v) / shift, "fixed": true, "r": Math.min(k * .38, Math.max(8, Math.hypot(center.x - 22, center.y - sy) - 22)), "label": zh ? '上下拖动截面' : 'Slide the cut vertically' }), compact && _jsx("path", { "d": `M190 ${bottom - 6}h42m-6 -4l6 4-6 4`, "stroke": muted, "strokeWidth": 2, "fill": "none" }), _jsx(Label, { "x": x, "y": bottom, "width": compact ? 193 : 292, "tone": muted, "size": 16, "text": compact ? (zh ? '立体图' : 'Cube') : caption }), _jsx(Label, { "x": b, "y": bottom, "width": compact ? 173 : 300, "size": compact ? 16 : 17, "strong": !compact, "tone": compact ? muted : print, "text": (zh ? '正视图' : 'Face-on') + (compact ? '' : '   ' + result) }), compact && _jsx(Label, { "x": w / 2, "y": base - 10, "width": w - 12, "strong": true, "tone": print, "size": 21, "text": result }), axis] });
}
