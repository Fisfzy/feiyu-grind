// @ts-nocheck
// Native port of dsh-grind src/client/lecture/labs/m82-section.ts.
/* eslint-disable @typescript-eslint/no-unused-vars -- Precompiled typed SVG scene port from dsh-grind; behavior and labels preserved. */
import {cross3,dot3,type Point3,unit3} from "../../../core/model/lecture/labs/discrete-geometry.js";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "../../runtime/jsx-runtime.js";
/**
 * 从先碰到的角走到最后的角，按 x、y、z 的六种排列依次走三条棱。
 * 每条路径正好和截面交一次。比如沿 z → x → y 走时，总有 z ≥ x ≥ y。
 * 两条路径共用一条棱（或经过同一个角）时只标一个号，优先保留奇数。
 * 不依赖上一帧或极角排序，所以倒放、跳到过角时刻时仍能认出同一个点。
 */
export function vertexId(p: Point3, n: Point3) {
    // section 在两端各留 1e-13 × span 的过角容差。短于两倍容差的分量
    // 不可能单独产生棱内交点，沿该轴按整棱接触编号，避免两端重号。
    const tolerance = 2e-13 * (1 + Math.abs(n[0]) + Math.abs(n[1]));
    const hasX = Math.abs(n[0]) >= tolerance, hasY = Math.abs(n[1]) >= tolerance;
    const x = p[0] * Math.sign(n[0]), y = p[1] * Math.sign(n[1]), z = p[2];
    if (!hasX || !hasY) {
        // 扫描平行于棱时，在它的两端分别走二维路径。平行于面时直接用四角。
        const left = hasX ? p[1] < 0 : p[0] < 0;
        const top = !hasX && !hasY ? p[1] < 0 : z >= (hasX ? x : y);
        return top ? (left ? 1 : 2) : (left ? 4 : 3);
    }
    if (z >= x && x >= y)
        return 1;
    if (y >= z && z >= x)
        return 3;
    if (x >= y && y >= z)
        return 5;
    if (z >= y && y >= x)
        return 2;
    if (y >= x && x >= z)
        return 4;
    return 6;
}
export type XY = {
    x: number;
    y: number;
};
const eye = unit3([2.6, 1.55, 1.37]), right = unit3(cross3([0, 0, 1], eye)), up = cross3(eye, right);
export function project(x: number, y: number, k: number) {
    return (q: Point3) => ({ x: x + k * dot3(q, right), y: y - k * dot3(q, up) });
}
// 面内正交基。让立体图上方的两个中点在正视图中也朝上。
// 用外接矩形居中，避免一个交点分成两个时重心突然变动、整幅正视图跳动。
export function faceOn(points: Point3[], n: Point3, x: number, y: number, k: number) {
    const v = unit3(cross3(n, [-1, 1, 0])), u = unit3(cross3(v, n));
    const center = (axis: Point3) => {
        const values = points.map(q => dot3(q, axis));
        return (Math.min(...values) + Math.max(...values)) / 2;
    };
    const a = center(u), b = center(v);
    return points.map(q => ({ x: x + k * (dot3(q, u) - a), y: y - k * (dot3(q, v) - b) }));
}
type Box = {
    left: number;
    right: number;
    top: number;
    bottom: number;
};
const distance = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
function toSegment(q: XY, a: XY, b: XY) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(q.x - a.x - t * dx, q.y - a.y - t * dy);
}
// 编号尽量在外侧。刚分开的两个点或从侧面看重合的点，向不同方向错开。
// 先放小号，保证极角跨过 ±π 不会改变避让顺序。
export function labels(points: XY[], ids: number[], box: Box, frame: [
    XY,
    XY
][]) {
    const center = points.reduce((c, p) => ({ x: c.x + p.x / points.length, y: c.y + p.y / points.length }), { x: 0, y: 0 });
    const placed: XY[] = [];
    const sides = points.map((p, i) => [p, points[(i + 1) % points.length]!] as const);
    for (const i of points.map((_, i) => i).sort((i, j) => ids[i]! - ids[j]!)) {
        const p = points[i]!, length = distance(p, center) || 1;
        let dx = (p.x - center.x) / length, dy = (p.y - center.y) / length;
        for (const other of points) {
            const d = distance(other, p);
            if (!d || d >= 26)
                continue;
            const push = 1.25 * (1 - d / 26) / d;
            dx += (p.x - other.x) * push;
            dy += (p.y - other.y) * push;
        }
        const angle = Math.atan2(dy, dx);
        let best = Infinity;
        for (const r of [17, 23, 31, 40]) {
            for (let j = -12; j < 12; j++) {
                const cost = Math.abs(j) * 1.4 + (r - 17) * .7;
                if (cost >= best)
                    continue;
                const a = angle + j * Math.PI / 12, q = { x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) };
                if (q.x < box.left || q.x > box.right || q.y < box.top || q.y > box.bottom)
                    continue;
                const overlap = placed.some((l, m) => m !== i && Math.abs(l.x - q.x) < 15 && Math.abs(l.y - q.y) < 20);
                const score = cost + (overlap ? 1000 : 0) + (points.some(v => distance(q, v) < 14) ? 200 : 0) +
                    (sides.some(([a, b]) => toSegment(q, a, b) < 10) ? 60 : 0) + (frame.some(([a, b]) => toSegment(q, a, b) < 7) ? 5 : 0);
                if (score < best) {
                    best = score;
                    placed[i] = q;
                }
            }
        }
    }
    return placed;
}

/* eslint-enable @typescript-eslint/no-unused-vars -- End of generated scene lint override. */