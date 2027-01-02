/** 圈的形状：一笔围住了哪块地方，和认出来以后重新描的那个圈。只算坐标，不碰页面。 */
export interface Dot { readonly x: number; readonly y: number }
export interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
/** `tap`：只点了一下；`line`：横着划了一道，算作圈住线上面那一行。 */
export interface Region { readonly kind: 'loop' | 'line' | 'tap'; readonly box: Box; readonly has: (at: Dot) => boolean }

export function boundsOf(dots: readonly Dot[]): Box {
  const [xs, ys] = [dots.map(({ x }) => x), dots.map(({ y }) => y)]
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
export const union = (boxes: readonly Box[]): Box => boundsOf(boxes.flatMap(({ x, y, w, h }) => [{ x, y }, { x: x + w, y: y + h }]))
export const inBox = (box: Box, { x, y }: Dot, room = 0): boolean => x >= box.x - room && x <= box.x + box.w + room && y >= box.y - room && y <= box.y + box.h + room
export const middle = ({ x, y, w, h }: Box): Dot => ({ x: x + w / 2, y: y + h / 2 })

/** 手没画到头也算：首尾自己连上。多绕了一点、绕了两圈，叠着的地方一样算在圈里。 */
function inLoop(dots: readonly Dot[], { x, y }: Dot): boolean {
  let turns = 0
  for (let i = 0, j = dots.length - 1; i < dots.length; j = i, i += 1) {
    const [a, b] = [dots[i]!, dots[j]!]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) turns += a.y > y ? 1 : -1
  }
  return turns !== 0
}

const TAP = 9
/** 划线时手会抖，也常常斜一点。 */
const FLAT = 14
const LINE_ABOVE = 26
export function regionOf(dots: readonly Dot[]): Region {
  const box = boundsOf(dots)
  if (Math.max(box.w, box.h) < TAP) return { kind: 'tap', box, has: (at) => inBox(box, at, 1) }
  if (box.h < FLAT && box.w > box.h * 3) {
    const band = { x: box.x, y: box.y - LINE_ABOVE, w: box.w, h: box.h + LINE_ABOVE + 2 }
    return { kind: 'line', box: band, has: (at) => inBox(band, at) }
  }
  return { kind: 'loop', box, has: (at) => inBox(box, at) && inLoop(dots, at) }
}

/** 同一行里挨着的字合成一个框，换行就另起一个。 */
export function byLine(boxes: readonly Box[]): Box[] {
  const lines: Box[] = []
  for (const box of [...boxes].sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2)) {
    const last = lines.at(-1)
    if (last && middle(box).y < last.y + last.h && middle(last).y < box.y + box.h) lines[lines.length - 1] = union([last, box])
    else lines.push(box)
  }
  return lines
}
/** 几个框要画几个圈：上下两行错开得多，合起来会圈进别的字，就一行一个圈。 */
export function loopsAround(boxes: readonly Box[]): Box[] {
  const lines = byLine(boxes)
  if (lines.length !== 2) return lines.length === 0 ? [] : [union(lines)]
  const [a, b] = [lines[0]!, lines[1]!]
  const shared = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  return shared > Math.min(a.w, b.w) * 0.5 ? [union(lines)] : lines
}

export const STEPS = 64
/** 描圈：比椭圆方一点，四个角的字也圈得住，圈得越大越方；绕一圈多一点，首尾不完全接上。 */
export function loopAround({ x, y, w, h }: Box): Dot[] {
  const [cx, cy] = [x + w / 2, y + h / 2]
  // 小字挨得紧，圈要贴着；大的东西留宽一点
  const [rx, ry] = [w / 2 + 2 + Math.min(14, h * 0.08), h / 2 + 3 + Math.min(11, w * 0.03)]
  const square = 0.72 - 0.34 * Math.min(1, Math.min(w, h) / 260)
  const soft = (value: number): number => Math.sign(value) * Math.abs(value) ** square
  return Array.from({ length: STEPS }, (_, i) => {
    const angle = -2.2 + (i / (STEPS - 1)) * Math.PI * 2.09
    const drift = 1 + 0.018 * Math.sin(i * 0.41 + w) + (i / STEPS) * 0.03
    return { x: cx + soft(Math.cos(angle)) * rx * drift, y: cy + soft(Math.sin(angle)) * ry * drift }
  })
}

const n1 = (value: number): string => String(Math.round(value * 10) / 10)
/** 点和点之间走中点，线条是圆的。 */
export function inkPath(dots: readonly Dot[]): string {
  const [first, ...rest] = dots
  if (!first) return ''
  if (rest.length === 0) return `M${n1(first.x)} ${n1(first.y)}h0.1`
  const curves = rest.slice(0, -1).map((dot, i) => `Q${n1(dot.x)} ${n1(dot.y)} ${n1((dot.x + rest[i + 1]!.x) / 2)} ${n1((dot.y + rest[i + 1]!.y) / 2)}`)
  const last = rest.at(-1)!
  return `M${n1(first.x)} ${n1(first.y)}${curves.join('')}L${n1(last.x)} ${n1(last.y)}`
}
