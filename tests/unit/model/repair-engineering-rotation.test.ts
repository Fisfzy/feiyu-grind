import { describe, expect, it } from 'vitest'

import { checkSteps } from '../../../src/core/model/lecture/check.js'
import { checkTex } from '../../../src/core/model/lecture/check-tex.js'
import type { Mat, Vec } from '../../../src/core/model/lecture/plane.js'
import { apply, det, layoutPlane, partway, startOf, step, tipOf } from '../../../src/core/model/lecture/plane.js'
import type { Action, PlaneAction, VectorAction } from '../../../src/core/model/lecture/types.js'

const plane: PlaneAction = { type: 'plane', id: 'field', vectors: [{ name: 'R', x: 1.5, y: 0 }] }
const turn = (x: number, y: number): VectorAction => ({ type: 'vector', target: 'field', name: 'R', x, y })
const degrees = (v: Vec) => Math.atan2(v.y, v.x) * 180 / Math.PI
const angle = (ms: number, sense: number) => 2 * Math.PI * 50 * ms / 1000 * sense
function check(...actions: Action[]) {
  expect(checkSteps({ kind: 'lesson', steps: actions.map(action => ({ say: '看合量。', do: action })), checkTex, onBoard: new Map() })).toEqual([])
}

describe('U23 · 03-R04 · 分量快照与转角', () => {
  it.each([['EE-3-A', 1, 1, 3000], ['EE-3-B', -1, 1, 3000], ['EE-3-C', -1, 2, 1500]] as const)(
    '%s · 三帧、换序、极对数、四分之一圈连续模长', (_, sense, pairs, rpm) => {
      const axes = [{ name: 'A', x: 1, y: 0 }, { name: 'B', x: -0.5, y: Math.sqrt(3) / 2 }, { name: 'C', x: -0.5, y: -Math.sqrt(3) / 2 }]
      const frames: PlaneAction[] = [0, 2.5, 5].map((ms, j) => {
        const combo = axes.map(({ name }, i) => ({ of: name, by: Math.cos(2 * Math.PI * 50 * ms / 1000 - sense * i * 2 * Math.PI / 3) }))
        return { type: 'plane', id: 'field' + j, vectors: [...axes, { name: 'sum', combo }] }
      })
      const rows = [['ms', '电角 °', '机械角 °']]
      for (const [j, frame] of frames.entries()) {
        const sum = startOf(frame).arrows.at(-1)!
        expect(Math.hypot(sum.x, sum.y)).toBeCloseTo(1.5, 12)
        expect(degrees(sum)).toBeCloseTo(sense * 45 * j, 10)
        rows.push([2.5 * j, sense * 45 * j, sense * 45 * j / pairs].map(String))
      }
      check(...frames, { type: 'table', id: 'ang', rows })
      const change = turn(0, sense * 1.5)
      check(plane, change)
      const start = startOf(plane)
      for (let j = 0; j <= 100; j++) {
        const t = j / 100, theta = angle(5 * t, sense)
        const v = step(start, change, t).arrows[0]!
        expect(Math.hypot(v.x, v.y)).toBeCloseTo(1.5, 12)
        expect(v.x).toBeCloseTo(1.5 * Math.cos(theta), 12)
        expect(v.y).toBeCloseTo(1.5 * Math.sin(theta), 12)
        expect(degrees(v) / pairs).toBeCloseTo(sense * t * 90 / pairs, 10)
      }
      expect(60 * 50 / pairs).toBe(rpm)
    })
  it('正交转动矩阵半途不缩网格，剪切、反射、伸缩仍沿原线性路径', () => {
    for (const a of [0, 0.31, -2.71, Math.PI / 2, Math.PI]) {
      const matrix: Mat = [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a)]
      expect(partway(matrix, 1)).toEqual(matrix)
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const grid = partway(matrix, t), v = apply(grid, { x: 1, y: 0 })
        expect(det(grid)).toBeCloseTo(1, 12)
        expect(v.x).toBeCloseTo(Math.cos(a * t), 12)
        expect(v.y).toBeCloseTo(Math.sin(a * t), 12)
      }
    }
    expect(partway([-1, 0, 0, 1], 0.5)).toEqual([0, 0, 0, 1])
    expect(partway([3, 2, 0, 1], 0.5)).toEqual([2, 1, 0, 1])
    expect(partway([0, -2, 2, 0], 0.5)).toEqual([0.5, -1, 1, 0.5])
  })
  it('只改方向时下游组合与首尾相接仍然成立', () => {
    const start = startOf({ vectors: [...plane.vectors, { name: 'b', x: 3, y: 1, from: 'R' },
      { name: 'sum', combo: [{ of: 'R', by: 2 }, { of: 'b', by: -1 }] }, { name: 'copy', combo: [{ of: 'sum', by: -3 }] }] })
    const { arrows } = step(start, turn(0, 1.5), 0.5)
    const q = 1.5 / Math.SQRT2
    expect(arrows[0]!.x).toBeCloseTo(q)
    expect(tipOf(arrows, arrows[1]!).y).toBeCloseTo(q + 1)
    expect(arrows[2]!.x).toBeCloseTo(2 * q - 3)
    expect(arrows[3]!.y).toBeCloseTo(-3 * (2 * q - 1))
  })
  it('平移点、变长、负倍数和方向未定的对向端点保持原移动方式', () => {
    const point = startOf({ vectors: [{ ...plane.vectors[0]!, as: 'point' }] })
    expect(step(point, turn(0, 1.5), 0.5).arrows[0]).toMatchObject({ x: 0.75, y: 0.75 })
    const s = startOf(plane)
    expect(step(s, turn(0, 2), 0.5).arrows[0]).toMatchObject({ x: 0.75, y: 1 })
    expect(step(s, turn(-1.5, 0), 0.5).arrows[0]).toMatchObject({ x: 0, y: 0 })
    expect(step(s, { type: 'vector', target: 'field', name: 'b', combo: [{ of: 'R', by: -1 }] }, 0.5).arrows[1]).toMatchObject({ x: 0, y: 0 })
  })
  it('转角跨过 ±180° 走短弧，布局包住中间极值、移位后的组合与单位方格', () => {
    const wide: PlaneAction = { ...plane, square: true, vectors: [{ name: 'R', x: -20, y: 20 }, { name: 'c', x: 20, y: 0 },
      { name: 'sum', combo: [{ of: 'R', by: 4 }, { of: 'c', by: 1 }] }] }
    const move = turn(-20, -20)
    const start = startOf(wide)
    expect(step(start, move, 0.5).arrows[0]!.x).toBeCloseTo(-Math.hypot(20, 20), 10)
    for (const action of [move, { type: 'transform' as const, target: 'field', matrix: [-1, 0, 0, -1] }]) {
      const layout = layoutPlane(wide, [action], 280)
      for (let n = 0; n <= 128; n++) {
        const { arrows } = step(start, action, n / 128)
        for (const arrow of arrows) {
          const { x, y } = tipOf(arrows, arrow)
          expect(x).toBeGreaterThanOrEqual(layout.left)
          expect(x).toBeLessThanOrEqual(layout.right)
          expect(y).toBeGreaterThanOrEqual(layout.bottom)
          expect(y).toBeLessThanOrEqual(layout.top)
        }
      }
    }
  })
})
