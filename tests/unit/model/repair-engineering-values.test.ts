/* eslint-disable vitest/no-conditional-expect, vitest/valid-title -- migrated reference pure tests keep their original loop/helper/message assertions */
/** U05、U06 · 03-R14 原 5 组 × 点、表 × 真值、小错、大错，经动作入口复验。 */
import { describe, expect, it } from 'vitest'

import { checkSteps } from '../../../src/core/model/lecture/check.js'
import { checkTex } from '../../../src/core/model/lecture/check-tex.js'
import { layoutPlot, plotRange } from '../../../src/core/model/lecture/layout.js'
import { TeachArgsSchema } from '../../../src/core/model/lecture/schema.js'
import type { Action, PlotAction } from '../../../src/core/model/lecture/types.js'

const hz = (fn: string): PlotAction => ({ type: 'plot', fn, xMin: 0, xMax: 0.1, xLabel: 't / s', yLabel: '初始切线 / Hz', id: 'plot' })
const power: PlotAction = { type: 'plot', fn: '2*sin(pi*x/180)', xMin: -180, xMax: 180, xLabel: 'δ / °', yLabel: 'P / pu', id: 'plot' }
const beam: PlotAction = { type: 'plot', fn: '5.7*x-12*relu(x-3.15)', xMin: 0, xMax: 6, xLabel: 'x / m', yLabel: 'M / kN·m', id: 'plot' }

function check(...actions: Action[]) {
  const { steps } = TeachArgsSchema.parse({ kind: 'lesson', title: '按图核对标值', steps: actions.map(action => ({ say: '看标出的数。', do: action })) })
  return checkSteps({ kind: 'lesson', steps, checkTex, onBoard: new Map() })
}

const sets = [
  ['PS-3-A', hz('50-0.1*x'), 0.1, 50, 49.995, 49.99, 50.01, 52],
  ['PS-3-B', hz('50+0.1*x'), 0.1, 50, 50.005, 50.01, 49.99, 48],
  ['PS-3-C', hz('50-0.2*x'), 0.1, 50, 49.99, 49.98, 50.02, 55],
  ['PS-2-A', power, 30, 0, 0.517638, 1, 1.02, 2],
  ['MEC-3-B', beam, 3.15, 0, 8.9775, 17.955, 18, 22],
] as const

for (const [id, plot, x, first, middle, exact, near, far] of sets) {
  describe(id, () => {
    for (const [name, y] of [['correct', exact], ['nearWrong', near], ['grossWrong', far]] as const) {
      const point: Action = { type: 'point', target: 'plot', x, name: 'probe', label: `(${x}, ${y})` }
      const table: Action = { type: 'table', id: 'values', rows: [[plot.xLabel!, plot.yLabel!], ['0', String(first)],
        [String(x / 2), String(middle)], [String(x), String(y)]] }
      for (const action of [point, table]) it(`${action.type} · ${name} · ${y}`, () => {
        const issues = check(plot, action)
        if (name === 'correct') expect(issues).toEqual([])
        else {
          expect(issues).toHaveLength(1)
          expect(issues[0]!.message).toContain(String(exact))
        }
      })
    }
  })
}

describe('折线转折点与采样、范围、舍入', () => {
  it('跨过等距格之间的窄峰，范围和线都保留精确节点', () => {
    const thin = { ...beam, fn: '10000*relu(x-3.146)-20000*relu(x-3.15)+10000*relu(x-3.154)' }
    expect(plotRange(thin).max).toBeGreaterThanOrEqual(40 - 1e-8)
    const view = layoutPlot(thin, 390)
    expect(view.points.some(p => p && Math.abs(p.x - view.toX(3.15)) < 1e-7 && Math.abs(p.y - view.toY(40)) < 1e-7)).toBe(true)
  })
  it('内层还有括号和比例因子的转折仍能落在精确位置', () => {
    for (const fn of ['10 - abs((x - 3.15) * 2)', '5.7*x - 6*relu(2*(x-3.15))']) {
      const view = layoutPlot({ ...beam, fn }, 390)
      expect(view.points.some(p => p && Math.abs(p.x - view.toX(3.15)) < 1e-8)).toBe(true)
    }
  })
  it('合理保留小数、明确的约量和常规光滑函数上的取整仍可用', () => {
    const point = (label: string): Action => ({ type: 'point', target: 'plot', x: 3.15, label })
    for (const label of ['(3.15, 17.955)', '(3.15, 17.96)', '(3.15, ≈18)']) expect(check(beam, point(label))).toEqual([])
    const smooth = { ...beam, fn: '4.9*x^2' }
    expect(check(smooth, { type: 'point', target: 'plot', x: 3, label: '(3, 44)' })).toEqual([])
  })
})
