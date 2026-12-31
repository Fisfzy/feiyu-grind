/* eslint-disable vitest/no-conditional-expect -- migrated reference pure tests keep their original loop/helper/message assertions */
/** 指定普通板书的离线回放。选取这些动作不需要任何模型调用。 */
import { describe, expect, it } from 'vitest'

import { checkSteps } from '../../../src/core/model/lecture/check.js'
import { checkTex } from '../../../src/core/model/lecture/check-tex.js'
import { compileExpr } from '../../../src/core/model/lecture/expr.js'
import { TeachArgsSchema } from '../../../src/core/model/lecture/schema.js'
import type { Action } from '../../../src/core/model/lecture/types.js'

function check(...actions: Action[]) {
  const { steps } = TeachArgsSchema.parse({ title: '检查量尺', kind: 'lesson', steps: actions.map(action => ({ say: '按给定方向核对。', do: action })) })
  expect(checkSteps({ kind: 'lesson', steps, checkTex, onBoard: new Map() })).toEqual([])
}

describe('U30 / U17 / U31 / U33 · 03-R01、R09、R06、R18 原动作', () => {
  it.each([
    ['PS-2-A', [0, 30], [0, 100]],
    ['PS-2-B', [0, -30], [0, -100]],
    ['PS-2-C', [30, 90, 150], [100, 200, 100]],
  ] as [string, number[], number[]][])('%s · 角度与功率的符号、基准和反解', (_, angles, mw) => {
    const fn = '2*sin(pi*x/180)'
    const inverse = angles.length > 2
    const overlay: Action[] = inverse ? [{ type: 'curve', target: 'plot', fn: '1', label: '给定功率' }] : []
    check({ type: 'plot', fn, id: 'plot', xMin: inverse ? 0 : -180, xMax: 180, xLabel: 'δ / °', yLabel: 'P / pu' },
      ...overlay, ...angles.map((x, i) => ({ type: 'point' as const, target: 'plot', x, name: 'P' + i })))
    const pu = compileExpr(fn)
    angles.forEach((x, i) => expect(pu(x) * 100).toBeCloseTo(mw[i]!, 10))
    if (inverse) {
      const root = Math.asin((100 / 100) * 0.5) * 180 / Math.PI
      expect(root).toBeCloseTo(angles[0]!)
      expect(180 - root).toBeCloseTo(angles[2]!)
    }
  })

  it.each([['MEC-1-A', 2, 8, 4], ['MEC-1-B', 3, 6, 6], ['MEC-1-C', 4, 4, 8]] as const)('%s · 两支座轮流取矩', (_, x, left, right) => {
    const L = 6, F = 12, at = 12 + 12 * x
    expect(left + right - F).toBe(0)
    expect(right * L - F * x).toBe(0)
    expect(left * L - F * (L - x)).toBe(0)
    check({ type: 'scene', id: 'beam', parts: [
      { id: 'beam', is: 'line', x: 12, y: 42, x2: 84, y2: 42, arrow: false },
      { id: 'load', is: 'line', x: at, y: 6, x2: at, y2: 42, arrow: true },
      { id: 'RA', is: 'line', x: 12, y: 42 + 3 * left, x2: 12, y2: 42, arrow: true },
      { id: 'RB', is: 'line', x: 84, y: 42 + 3 * right, x2: 84, y2: 42, arrow: true },
    ] }, { type: 'table', id: 'arms', rows: [['力', '有向竖力 kN', '距 A / m', '距 B / m'], ['A', String(left), '0', '6'],
      ['荷载', '-12', String(x), String(L - x)], ['B', String(right), '6', '0']] })
  })

  it.each([['NET-3-A', 4, 8, 3, 1, 1], ['NET-3-B', 10, 8, 3, 5, 2], ['NET-3-C', 0, 8, 0, 0, 1]] as const)(
    '%s · 统一为 MSS，再扣未确认的段', (_, rwnd, cwnd, flight, fresh, col) => {
      const cap = Math.min(rwnd, cwnd)
      expect(Math.max(0, cap - flight)).toBe(fresh)
      expect([rwnd, cwnd][col - 1]).toBe(cap)
      check({ type: 'table', id: 'window', rows: [['rwnd', 'cwnd', '上限', '在途', '可新发 MSS'], [rwnd, cwnd, cap, flight, fresh].map(String)] },
        { type: 'light', target: 'window', row: 1, col })
    })

  it.each([['EMB-3-A', 0, 0, 5], ['EMB-3-B', 0, 3, 5], ['EMB-3-C', 8, 0, 9]] as const)(
    '%s · 保持挂起、首个可响应边界、下一拍和返回', (_, unmask, n, start) => {
      const boundary = [4, 8].find(t => t >= 2 && t >= unmask)!
      expect(boundary + 1).toBe(start)
      const states: [number, string, string][] = [[2, '末', '请求挂起'], [4, '末', unmask ? '仍屏蔽，保留请求' : '边界响应']]
      if (unmask) states.push([unmask, '末', '解除屏蔽并响应'])
      states.push([start, '起', '处理开始'])
      if (n) {
        expect(start + n).toBe(8)
        states.push([start + n - 1, '末', '返回'], [start + n, '起', '原程序下一条'])
      }
      check({ type: 'timeline', id: 'schedule', events: states.map(([t, side, what]) => ({ when: `第 ${t} 拍${side}`, what })) },
        { type: 'table', id: 'irqSteps', rows: [['拍号或边界', '状态'], ...states.map(([t, side, what]) => [`${t} ${side}`, what])] })
    })
})
