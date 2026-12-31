/**
 * 手机拍的照片：找出纸的四个角，拉正，再把阴影提亮。纯函数，在界面里跑，哪种电脑都一样。
 *
 * - 只认「比四周亮的一张纸」。纸占满了画面、和桌子一样白、有一角没拍进来，都说找不到，照片原样留着，不乱裁。
 * - 四个角先在缩小的图上找，沿着每条边量一遍，准到一个点以内。
 */

/** 一张图，每个点四个数：红、绿、蓝、透明。 */
export interface Picture { readonly w: number; readonly h: number; readonly data: Uint8ClampedArray }
/** 占整张图宽、高的几分之几。 */
export type Corner = readonly [x: number, y: number]
/** 左上、右上、右下、左下。 */
export type Corners = readonly [Corner, Corner, Corner, Corner]

/** 找角的时候，长的那边缩到这么多点就够了。 */
export const SMALL = 360

/** 每个点最暗的那种颜色有多亮：白纸三种都亮，木头桌子的蓝很暗，一比就分开了。 */
function palest({ w, h, data }: Picture): Uint8Array {
  const out = new Uint8Array(w * h)
  for (let i = 0; i < out.length; i += 1) out[i] = Math.min(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!)
  return out
}
/** 每个点换成四周 `far` 以内最亮（或最暗）的。先亮后暗走一遍，纸上的字就填平了。 */
function spread(from: Uint8Array, w: number, h: number, far: number, most: boolean): Uint8Array {
  const pick = most ? Math.max : Math.min
  const along = (own: Uint8Array, count: number, long: number, step: number, next: number): Uint8Array => {
    const out = new Uint8Array(own.length)
    for (let row = 0; row < count; row += 1) for (let i = 0; i < long; i += 1) {
      let best = own[row * next + i * step]!
      for (let k = Math.max(0, i - far); k <= Math.min(long - 1, i + far); k += 1) best = pick(best, own[row * next + k * step]!)
      out[row * next + i * step] = best
    }
    return out
  }
  return along(along(from, h, w, 1, w), w, h, w, 1)
}
/** 亮的和暗的从哪里分开最清楚。分不清就没有。 */
function edgeOf(light: Uint8Array): number | undefined {
  const seen = new Array<number>(256).fill(0)
  for (const one of light) seen[one]! += 1
  const all = seen.reduce((sum, count, value) => sum + count * value, 0)
  let [dark, sum, best, at, gap] = [0, 0, 0, 0, 0]
  for (let value = 0; value < 255; value += 1) {
    dark += seen[value]!
    sum += seen[value]! * value
    if (dark === 0 || dark === light.length) continue
    const apart = (all - sum) / (light.length - dark) - sum / dark
    const score = dark * (light.length - dark) * apart * apart
    if (score > best) [best, at, gap] = [score, value, apart]
  }
  return gap > 38 ? at : undefined
}
/** 最大的一片亮的，从中间那一带长出来。返回每一行从哪到哪。 */
function largest(light: Uint8Array, w: number, h: number, edge: number): { readonly area: number; readonly points: [number, number][]; readonly rim: number } | undefined {
  const own = new Int32Array(w * h).fill(-1)
  let best: number[] = []
  for (let from = 0; from < own.length; from += 1) {
    if (own[from] !== -1 || light[from]! <= edge) continue
    const list = [from]
    own[from] = from
    for (let i = 0; i < list.length; i += 1) {
      const at = list[i]!
      const x = at % w
      for (const next of [x > 0 ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w]) if (next >= 0 && next < own.length && own[next] === -1 && light[next]! > edge) { own[next] = from; list.push(next) }
    }
    if (list.length > best.length) best = list
  }
  if (best.length < w * h * 0.15) return undefined
  const mine = new Uint8Array(w * h)
  for (const at of best) mine[at] = 1
  const points: [number, number][] = []
  let rim = 0
  for (const at of best) {
    const [x, y] = [at % w, Math.floor(at / w)]
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { rim += 1; points.push([x, y]) } else if (!mine[at - 1] || !mine[at + 1] || !mine[at - w] || !mine[at + w]) points.push([x, y])
  }
  return { area: best.length, points, rim: rim / (2 * (w + h)) }
}

type Point = readonly [number, number]
const cross = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
/** 外面绕一圈的那几个点，顺着一个方向。 */
function hullOf(points: readonly Point[]): Point[] {
  const all = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: readonly Point[]): Point[] => { const out: Point[] = []; for (const one of list) { while (out.length > 1 && cross(out.at(-2)!, out.at(-1)!, one) <= 0) out.pop(); out.push(one) } return out.slice(0, -1) }
  return [...half(all), ...half(all.reverse())]
}
/** 一圈点里挑四个，围得最大的。 */
function widest(hull: readonly Point[]): Point[] | undefined {
  const n = hull.length
  if (n < 4) return undefined
  let best = 0
  let out: Point[] | undefined
  for (let i = 0; i < n; i += 1) for (let k = i + 2; k < n; k += 1) {
    let [near, nearAt, far, farAt] = [0, -1, 0, -1]
    for (let j = i + 1; j < k; j += 1) { const own = Math.abs(cross(hull[i]!, hull[k]!, hull[j]!)); if (own > near) [near, nearAt] = [own, j] }
    for (let j = k + 1; j < n + i; j += 1) { const own = Math.abs(cross(hull[i]!, hull[k]!, hull[j % n]!)); if (own > far) [far, farAt] = [own, j % n] }
    if (nearAt >= 0 && farAt >= 0 && near + far > best) { best = near + far; out = [hull[i]!, hull[nearAt]!, hull[k]!, hull[farAt]!] }
  }
  return out
}
/** 一条边：挨着它的点拟成一条直线，记一个点和一个方向。 */
function sideOf(a: Point, b: Point, points: readonly Point[]): readonly [Point, Point] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const near = points.filter((one) => { const along = ((one[0] - a[0]) * (b[0] - a[0]) + (one[1] - a[1]) * (b[1] - a[1])) / (long * long); return along > 0.08 && along < 0.92 && Math.abs(cross(a, b, one)) / long < 2.5 })
  if (near.length < 12) return [a, [b[0] - a[0], b[1] - a[1]]]
  const [mx, my] = [near.reduce((sum, [x]) => sum + x, 0) / near.length, near.reduce((sum, [, y]) => sum + y, 0) / near.length]
  let [xx, xy, yy] = [0, 0, 0]
  for (const [x, y] of near) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2 }
  const turn = Math.atan2(2 * xy, xx - yy) / 2
  return [[mx, my], [Math.cos(turn), Math.sin(turn)]]
}
const meet = ([a, u]: readonly [Point, Point], [b, v]: readonly [Point, Point]): Point | undefined => {
  const by = u[0] * v[1] - u[1] * v[0]
  if (Math.abs(by) < 1e-6 * Math.hypot(...u) * Math.hypot(...v)) return undefined
  const t = ((b[0] - a[0]) * v[1] - (b[1] - a[1]) * v[0]) / by
  return [a[0] + u[0] * t, a[1] + u[1] * t]
}

/** 纸的四个角。`picture` 是缩小了的（长的那边 `SMALL` 个点）。 */
export function paperIn(picture: Picture): Corners | undefined {
  const { w, h } = picture
  const light = spread(spread(palest(picture), w, h, 4, true), w, h, 4, false)
  const edge = edgeOf(light)
  const found = edge === undefined ? undefined : largest(light, w, h, edge)
  // 贴着画面的边太多：纸占满了，或者有几个角没拍进来
  if (!found || found.rim > 0.3) return undefined
  const rough = widest(hullOf(found.points))
  if (!rough) return undefined
  const sides = rough.map((one, i) => sideOf(one, rough[(i + 1) % 4]!, found.points))
  const fine = sides.map((side, i) => { const at = meet(sides[(i + 3) % 4]!, side); const own = rough[i]!; return at && Math.hypot(at[0] - own[0], at[1] - own[1]) < 8 ? at : own })
  const area = Math.abs(fine.reduce((sum, [x, y], i) => { const [a, b] = fine[(i + 1) % 4]!; return sum + x * b - a * y }, 0)) / 2
  if (found.area < area * 0.88 || found.area > area * 1.06) return undefined
  const square = fine.every((own, i) => {
    const [a, b] = [fine[(i + 3) % 4]!, fine[(i + 1) % 4]!]
    const [u, v] = [[a[0] - own[0], a[1] - own[1]] as const, [b[0] - own[0], b[1] - own[1]] as const]
    return Math.abs((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) < 0.5
  })
  if (!square) return undefined
  // 从最靠左上的那个角起，顺时针排
  const turned = fine.reduce((sum, [x, y], i) => { const [a, b] = fine[(i + 1) % 4]!; return sum + x * b - a * y }, 0) > 0 ? fine : [...fine].reverse()
  const start = turned.reduce((best, [x, y], i) => (x + y < turned[best]![0] + turned[best]![1] ? i : best), 0)
  return turned.map((_, i): Corner => { const [x, y] = turned[(start + i) % 4]!; return [(x + 0.5) / w, (y + 0.5) / h] }) as unknown as Corners
}

/** 照四个角把纸拉成方的。 */
export function flattened({ w, h, data }: Picture, corners: Corners): Picture {
  // 往里收一点点，边上不留桌子
  const [cx, cy] = [corners.reduce((sum, [x]) => sum + x, 0) / 4, corners.reduce((sum, [, y]) => sum + y, 0) / 4]
  const [a, b, c, d] = corners.map(([x, y]): Point => [(cx + (x - cx) * 0.99) * w, (cy + (y - cy) * 0.99) * h]) as [Point, Point, Point, Point]
  const far = (p: Point, q: Point): number => Math.hypot(p[0] - q[0], p[1] - q[1])
  const [wide, high] = [Math.max(1, Math.round(Math.max(far(a, b), far(d, c)))), Math.max(1, Math.round(Math.max(far(a, d), far(b, c))))]
  // 方块里的每个点，对着照片上的哪里
  const [sx, sy] = [a[0] - b[0] + c[0] - d[0], a[1] - b[1] + c[1] - d[1]]
  const [ux, uy, vx, vy] = [b[0] - c[0], b[1] - c[1], d[0] - c[0], d[1] - c[1]]
  const by = ux * vy - uy * vx
  const [g, k] = [(sx * vy - sy * vx) / by, (ux * sy - uy * sx) / by]
  const [m0, m1, m3, m4] = [b[0] - a[0] + g * b[0], d[0] - a[0] + k * d[0], b[1] - a[1] + g * b[1], d[1] - a[1] + k * d[1]]
  const out = new Uint8ClampedArray(wide * high * 4)
  for (let row = 0, to = 0; row < high; row += 1) {
    const v = (row + 0.5) / high
    for (let col = 0; col < wide; col += 1, to += 4) {
      const u = (col + 0.5) / wide
      const z = g * u + k * v + 1
      const x = Math.min(w - 1.001, Math.max(0, (m0 * u + m1 * v + a[0]) / z - 0.5))
      const y = Math.min(h - 1.001, Math.max(0, (m3 * u + m4 * v + a[1]) / z - 0.5))
      const [left, top] = [Math.floor(x), Math.floor(y)]
      const [p, q] = [x - left, y - top]
      const at = (top * w + left) * 4
      const low = Math.min(h - 1, top + 1) * w * 4 + left * 4
      for (let i = 0; i < 3; i += 1) out[to + i] = (data[at + i]! * (1 - p) + data[at + 4 + i]! * p) * (1 - q) + (data[low + i]! * (1 - p) + data[low + 4 + i]! * p) * q
      out[to + 3] = 255
    }
  }
  return { w: wide, h: high, data: out }
}

const CELLS = 30
/** 一边亮一边暗的纸，提到一样白。深色的底（黑板、投影）不动。直接改在 `picture` 上。 */
export function whitened(picture: Picture): Picture {
  const { w, h, data } = picture
  const cell = Math.max(8, Math.round(Math.max(w, h) / CELLS))
  const [cols, rows] = [Math.ceil(w / cell), Math.ceil(h / cell)]
  const own = new Float32Array(cols * rows)
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
    const seen: number[] = []
    for (let y = row * cell; y < Math.min(h, (row + 1) * cell); y += 4) for (let x = col * cell; x < Math.min(w, (col + 1) * cell); x += 4) { const at = (y * w + x) * 4; seen.push(data[at]! * 0.3 + data[at + 1]! * 0.59 + data[at + 2]! * 0.11) }
    own[row * cols + col] = seen.sort((a, b) => a - b)[Math.floor(seen.length * 0.85)]!
  }
  if ([...own].sort((a, b) => a - b)[own.length >> 1]! < 105) return picture
  // 大块的黑、图，照四周的纸来算
  const paper = own.map((_, i) => {
    const near: number[] = []
    for (let y = Math.max(0, Math.floor(i / cols) - 2); y <= Math.min(rows - 1, Math.floor(i / cols) + 2); y += 1) for (let x = Math.max(0, (i % cols) - 2); x <= Math.min(cols - 1, (i % cols) + 2); x += 1) near.push(own[y * cols + x]!)
    return near.sort((a, b) => b - a)[Math.floor(near.length * 0.35)]!
  })
  for (let y = 0; y < h; y += 1) {
    const fy = Math.min(rows - 1, Math.max(0, (y + 0.5) / cell - 0.5))
    const [r0, q] = [Math.floor(fy), fy - Math.floor(fy)]
    const r1 = Math.min(rows - 1, r0 + 1)
    for (let x = 0; x < w; x += 1) {
      const fx = Math.min(cols - 1, Math.max(0, (x + 0.5) / cell - 0.5))
      const c0 = Math.floor(fx)
      const [c1, p] = [Math.min(cols - 1, c0 + 1), fx - c0]
      const white = (paper[r0 * cols + c0]! * (1 - p) + paper[r0 * cols + c1]! * p) * (1 - q) + (paper[r1 * cols + c0]! * (1 - p) + paper[r1 * cols + c1]! * p) * q
      const gain = Math.min(2.4, Math.max(1, 250 / white))
      const at = (y * w + x) * 4
      for (let i = 0; i < 3; i += 1) data[at + i] = data[at + i]! * gain
    }
  }
  return picture
}
