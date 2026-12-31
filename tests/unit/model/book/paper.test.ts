/** 手机拍的照片：找纸的四个角、拉正、去阴影。照片是现画的：深色的桌子上斜着一张白纸，纸上有几行字，一边亮一边暗。 */
import { describe, expect, it } from 'vitest'

import type { Corners, Picture } from '../../../../src/core/model/book/paper.js'
import { flattened, paperIn, whitened } from '../../../../src/core/model/book/paper.js'

type Color = readonly [number, number, number]
const WOOD: Color = [138, 90, 51]
/** 照四个角画一张纸。纸上每隔一段有一行黑的，左上角另有一块红的，好看出正没正。 */
function photo(corners: Corners, { w = 270, h = 360, desk = WOOD, white = 235, shade = 0.35 } = {}): Picture {
  const data = new Uint8ClampedArray(w * h * 4)
  const [a, b, c, d] = corners
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const [px, py] = [(x + 0.5) / w, (y + 0.5) / h]
    // 反过来找这个点在纸上的哪里
    let [u, v] = [0.5, 0.5]
    for (let i = 0; i < 12; i += 1) {
      const at = (k: 0 | 1): number => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v
      const [ex, ey] = [at(0) - px, at(1) - py]
      const [xu, xv, yu, yv] = [(b[0] - a[0]) * (1 - v) + (c[0] - d[0]) * v, (d[0] - a[0]) * (1 - u) + (c[0] - b[0]) * u, (b[1] - a[1]) * (1 - v) + (c[1] - d[1]) * v, (d[1] - a[1]) * (1 - u) + (c[1] - b[1]) * u]
      const by = xu * yv - xv * yu
      u -= (ex * yv - ey * xv) / by
      v -= (ey * xu - ex * yu) / by
    }
    const on = u >= 0 && u <= 1 && v >= 0 && v <= 1
    const ink = on && u > 0.12 && u < 0.8 && v > 0.1 && v < 0.7 && Math.floor(v * 60) % 4 === 0 && Math.floor(u * 80) % 3 !== 0
    const red = on && u > 0.03 && u < 0.09 && v > 0.03 && v < 0.07
    const own = on ? (red ? [200, 40, 40] : ink ? [40, 40, 40] : [white, white, white]).map((one) => one * (1 - shade * (1 - u))) : desk
    data.set([...own, 255], (y * w + x) * 4)
  }
  return { w, h, data }
}
const TILTED: Corners = [[0.16, 0.12], [0.86, 0.17], [0.92, 0.9], [0.09, 0.84]]
const at = ({ w, h, data }: Picture, x: number, y: number): number[] => [...data.subarray((Math.floor(y * h) * w + Math.floor(x * w)) * 4, (Math.floor(y * h) * w + Math.floor(x * w)) * 4 + 3)]

describe('照片上的纸', () => {
  it('斜着放、一边有阴影，四个角都找得准', () => {
    const found = paperIn(photo(TILTED))!
    found.forEach(([x, y], i) => { expect(Math.hypot(x - TILTED[i]![0], y - TILTED[i]![1])).toBeLessThan(0.008) })
  })

  it('拉正以后是一整张纸：左上角的红块还在左上角，四边不带桌子，两边一样白', () => {
    const flat = whitened(flattened(photo(TILTED, { w: 810, h: 1080 }), TILTED))
    expect(flat.h / flat.w).toBeCloseTo(1.17, 1)
    const [r, g] = at(flat, 0.06, 0.05)
    expect(r! - g!).toBeGreaterThan(80)
    for (const [x, y] of [[0.01, 0.3], [0.99, 0.3], [0.5, 0.01], [0.5, 0.99], [0.04, 0.9], [0.95, 0.9]] as const) expect(Math.min(...at(flat, x, y)), `${x},${y}`).toBeGreaterThan(228)
  })

  it('纸占满画面、桌子一样白、有一边没拍进来、只有桌子：都说找不到，不乱裁', () => {
    expect(paperIn(photo([[-0.1, -0.1], [1.1, -0.1], [1.1, 1.1], [-0.1, 1.1]]))).toBeUndefined()
    expect(paperIn(photo(TILTED, { desk: [226, 226, 222], shade: 0 }))).toBeUndefined()
    expect(paperIn(photo([[0.2, -0.4], [1.3, -0.2], [1.2, 0.8], [0.1, 0.7]]))).toBeUndefined()
    expect(paperIn(photo([[2, 2], [3, 2], [3, 3], [2, 3]]))).toBeUndefined()
  })

  it('黑板那样深色的底不提亮', () => {
    const board: Picture = { w: 200, h: 100, data: new Uint8ClampedArray(200 * 100 * 4).fill(60) }
    expect(at(whitened(board), 0.5, 0.5)).toEqual([60, 60, 60])
  })
})
