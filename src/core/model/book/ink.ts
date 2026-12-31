/**
 * 在一页的图上量出字印在哪：一行一行的，每行分成几截。只看墨，不认字。纯函数。
 *
 * - 字写的是什么由模型照着图认；模型报的位置靠不住，所以位置在这里自己量，再由 `align.ts` 把两边对上。
 * - 纸有阴影、发灰都行：每一小块先看纸有多亮，比纸暗一截的才算墨。
 * - 图、表格的线、大块的黑不算字。
 */

/** 一页的明暗。0 是黑，255 是白，一行接一行。 */
export interface Gray { readonly w: number; readonly h: number; readonly light: Uint8Array }
/** 一截墨，按整页宽高的几分之几记。 */
export interface InkPart { readonly x: number; readonly w: number }
/** 一行字。`parts`：隔得开的几截，从左到右。`size`：这一行的字大约多高，按页宽的几分之几记。 */
export interface InkRow { readonly y: number; readonly h: number; readonly parts: readonly InkPart[]; readonly size: number }

const TILE = 24
/** 隔这么多个字宽，还算同一行：题号和题之间常空着一格。隔得比 `SEAM` 开的分成两截，字才放得准。 */
const GAP = 1.6
const SEAM = 0.85
interface Box { x0: number; y0: number; x1: number; y1: number; count: number }
/** 一行里接在一起的一截。`spans`：中间空得开一点的地方断开，各从哪到哪。 */
interface Piece extends Box { spans: [from: number, to: number][] }

/** 每一小块纸有多亮：取里面偏亮的那一档，再和四周的比，免得大字把自己那块当成了纸。 */
function paperOf({ w, h, light }: Gray): { readonly at: (x: number, y: number) => number } {
  const [cols, rows] = [Math.ceil(w / TILE), Math.ceil(h / TILE)]
  const own = new Uint8Array(cols * rows)
  const seen = new Uint32Array(256)
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
    seen.fill(0)
    let count = 0
    for (let y = row * TILE; y < Math.min(h, (row + 1) * TILE); y += 2) for (let x = col * TILE; x < Math.min(w, (col + 1) * TILE); x += 2) { seen[light[y * w + x]!]! += 1; count += 1 }
    let left = count * 0.15
    let value = 255
    while (value > 0 && (left -= seen[value]!) > 0) value -= 1
    own[row * cols + col] = value
  }
  const wide = new Uint8Array(cols * rows)
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
    const near: number[] = []
    for (let y = Math.max(0, row - 2); y <= Math.min(rows - 1, row + 2); y += 1) for (let x = Math.max(0, col - 2); x <= Math.min(cols - 1, col + 2); x += 1) near.push(own[y * cols + x]!)
    wide[row * cols + col] = near.sort((a, b) => b - a)[Math.floor(near.length * 0.3)]!
  }
  return { at: (x, y) => wide[Math.floor(y / TILE) * cols + Math.floor(x / TILE)]! }
}

/** 连在一起的墨，一团一个框。 */
function blobsOf(gray: Gray): Box[] {
  const { w, h, light } = gray
  const paper = paperOf(gray)
  const boxes: Box[] = []
  const parent: number[] = []
  const root = (at: number): number => { let one = at; while (parent[one] !== one) { parent[one] = parent[parent[one]!]!; one = parent[one]! } return one }
  let above: [from: number, to: number, id: number][] = []
  for (let y = 0; y < h; y += 1) {
    const now: [number, number, number][] = []
    let from = -1
    let edge = 0
    for (let x = 0; x <= w; x += 1) {
      if (x < w && x % TILE === 0) { const white = paper.at(x, y); edge = white - Math.max(28, white * 0.24) }
      const ink = x < w && light[y * w + x]! < edge
      if (ink && from < 0) from = x
      if (ink || from < 0) continue
      let id = -1
      for (const [a, b, other] of above) if (a <= x && b >= from - 1) { const top = root(other); if (id < 0) id = top; else if (top !== id) parent[top] = id }
      if (id < 0) { id = parent.length; parent.push(id); boxes.push({ x0: from, y0: y, x1: x, y1: y + 1, count: 0 }) }
      const box = boxes[id]!
      box.x0 = Math.min(box.x0, from); box.x1 = Math.max(box.x1, x); box.y1 = y + 1; box.count += x - from
      now.push([from, x, id])
      from = -1
    }
    above = now
  }
  const out = new Map<number, Box>()
  boxes.forEach((box, i) => {
    const id = root(i)
    const had = out.get(id)
    if (!had) out.set(id, { ...box })
    else { had.x0 = Math.min(had.x0, box.x0); had.y0 = Math.min(had.y0, box.y0); had.x1 = Math.max(had.x1, box.x1); had.y1 = Math.max(had.y1, box.y1); had.count += box.count }
  })
  return [...out.values()]
}

const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0
const overlap = (a: Box, b: Box): number => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)

/** 一行里挨着的接成一截，隔得开的分成几截。先不管分栏。 */
function piecesOf(blobs: readonly Box[], size: number): Piece[] {
  const out: Piece[] = []
  /* `near`：这一截最近几个字的高低。只拿它来比，歪一点的行也接得上 */
  const near: Box[] = []
  for (const blob of [...blobs].sort((a, b) => a.x0 - b.x0)) {
    const high = blob.y1 - blob.y0
    let best = -1
    let most = 0
    near.forEach((one, i) => {
      if (blob.x0 - one.x1 > size * GAP) return
      const share = overlap(blob, one) / Math.min(high, one.y1 - one.y0, size)
      if (share > most || (share === most && share > 0 && out[i]!.count > out[best]!.count)) { best = i; most = share }
    })
    if (most < 0.35) { near.push({ ...blob }); out.push({ ...blob, spans: [[blob.x0, blob.x1]] }); continue }
    const [last, whole] = [near[best]!, out[best]!]
    last.x1 = Math.max(last.x1, blob.x1)
    // 「一」这样扁的开头，等来了一个高的字才知道这一行有多高
    if (last.y1 - last.y0 < size * 0.6) { last.y0 = Math.min(last.y0, blob.y0); last.y1 = Math.max(last.y1, blob.y1) }
    else if (high > size * 0.6) { last.y0 += (blob.y0 - last.y0) * 0.25; last.y1 += (blob.y1 - last.y1) * 0.25 }
    const span = whole.spans.at(-1)!
    if (blob.x0 - span[1] > size * SEAM) whole.spans.push([blob.x0, blob.x1]); else span[1] = Math.max(span[1], blob.x1)
    whole.x1 = Math.max(whole.x1, blob.x1); whole.y0 = Math.min(whole.y0, blob.y0); whole.y1 = Math.max(whole.y1, blob.y1); whole.count += blob.count
  }
  // 字的一半落在另一截里面的，本来就是那一截的
  const inside = (a: Box, b: Box): boolean => overlap(a, b) > (a.y1 - a.y0) * 0.6 && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > (a.x1 - a.x0) * 0.6
  const kept: Piece[] = []
  for (const piece of out.sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))) {
    const home = kept.find((one) => inside(piece, one))
    if (home) { home.spans[0]![0] = home.x0 = Math.min(home.x0, piece.x0); home.spans.at(-1)![1] = home.x1 = Math.max(home.x1, piece.x1); home.y0 = Math.min(home.y0, piece.y0); home.y1 = Math.max(home.y1, piece.y1); home.count += piece.count } else kept.push(piece)
  }
  return kept
}

/** 分栏：中间有一条从上到下都没有字的缝，两边都有好几行，而且多半写得满。选项排成几列的不算。 */
function columnsOf(pieces: readonly Box[], w: number): [from: number, to: number][] {
  const whole: [number, number][] = [[0, w]]
  if (pieces.length < 10) return whole
  const gaps: [number, number][] = []
  for (let bin = 25; bin <= 75; bin += 1) {
    const at = (bin / 100) * w
    if (pieces.filter(({ x0, x1 }) => x0 < at && x1 > at).length > Math.max(1, pieces.length * 0.04)) continue
    const last = gaps.at(-1)
    if (last && at - last[1] < w * 0.015) last[1] = at
    else gaps.push([at, at])
  }
  const full = ([from, to]: [number, number]): boolean => {
    const own = pieces.filter(({ x0, x1 }) => (x0 + x1) / 2 >= from && (x0 + x1) / 2 < to)
    const used = Math.max(...own.map(({ x1 }) => x1)) - Math.min(...own.map(({ x0 }) => x0))
    return own.length >= 5 && own.filter(({ x0, x1 }) => x1 - x0 > used * 0.5).length >= Math.max(3, own.length * 0.15)
  }
  // 缝不止一条时，选项之间的也混在里面。几条一起试，再一条一条试
  const splits = [gaps, ...gaps.map((gap) => [gap])].map((some) => { const edges = [0, ...some.map(([from, to]) => (from + to) / 2), w]; return edges.slice(0, -1).map((from, i): [number, number] => [from, edges[i + 1]!]) })
  return (gaps.length > 0 && splits.find((columns) => columns.every(full))) || whole
}

/** 这一页的字印在哪几行，按读的顺序。 */
export function inkRows(gray: Gray): InkRow[] {
  const { w, h } = gray
  const all = blobsOf(gray).filter(({ x0, x1, y0, y1, count }) => count >= 3 && x1 - x0 < w * 0.5 && y1 - y0 < h * 0.12 && x1 > w * 0.012 && x0 < w * 0.988)
  // 字有多高：汉字大多是一整团或者几团，取偏高的那一档；点和线不算
  const tall = all.filter(({ x0, x1, y0, y1 }) => y1 - y0 >= w * 0.006 && y1 - y0 < w * 0.05 && x1 - x0 < (y1 - y0) * 3).map(({ y0, y1 }) => y1 - y0).sort((a, b) => a - b)
  if (tall.length < 3) return []
  const size = tall[Math.floor(tall.length * 0.7)]!
  // 太大的是图，又扁又长的是线
  const blobs = all.filter(({ x0, x1, y0, y1, count }) => { const [wide, high] = [x1 - x0, y1 - y0]; return high < size * 3.2 && wide < size * 7 && !(wide > size * 2.2 && high < size * 0.25) && !(high > size * 1.8 && wide < size * 0.2) && count >= size * 0.25 })
  const pieces = piecesOf(blobs, size).filter(({ x0, x1, y0, y1, count }) => y1 - y0 >= size * 0.4 && x1 - x0 >= size * 0.25 && count >= size * 1.2)
  return columnsOf(pieces, w).flatMap(([from, to]) => {
    const own = pieces.filter(({ x0, x1 }) => (x0 + x1) / 2 >= from && (x0 + x1) / 2 < to).sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1)
    const rows: Piece[][] = []
    for (const piece of own) {
      const row = rows.findLast((one) => one.some((other) => overlap(piece, other) > Math.min(piece.y1 - piece.y0, other.y1 - other.y0) * 0.5) && one.every((other) => piece.x0 >= other.x1 - size * 0.3 || piece.x1 <= other.x0 + size * 0.3))
      if (row) row.push(piece); else rows.push([piece])
    }
    return rows.map((row): InkRow => {
      const parts = row.sort((a, b) => a.x0 - b.x0)
      const [top, low] = [Math.min(...parts.map(({ y0 }) => y0)), Math.max(...parts.map(({ y1 }) => y1))]
      return { y: top / h, h: (low - top) / h, parts: parts.flatMap(({ spans }) => spans.map(([x0, x1]) => ({ x: x0 / w, w: (x1 - x0) / w }))), size: middle(parts.map(({ y0, y1 }) => y1 - y0)) / w }
    }).sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2)
  })
}
